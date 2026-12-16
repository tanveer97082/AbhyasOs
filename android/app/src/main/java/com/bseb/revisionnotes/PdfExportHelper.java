package com.bseb.revisionnotes;

import android.app.Activity;
import android.content.ContentValues;
import android.content.Context;
import android.content.Intent;
import android.database.Cursor;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.pdf.PdfDocument;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.os.Handler;
import android.os.Looper;
import android.print.PrintAttributes;
import android.print.PrintDocumentAdapter;
import android.print.PrintJob;
import android.print.PrintManager;
import android.provider.MediaStore;
import android.util.Log;
import android.webkit.WebView;
import android.widget.Toast;

import androidx.core.content.FileProvider;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.OutputStream;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.WeakHashMap;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.function.Consumer;
import java.util.function.IntConsumer;

/**
 * Handles three A4 PDF pipelines for AbhyasOS:
 * 1. Silent direct A4 PDF download into Downloads/AbhyasOS/ (NO system print dialog)
 * 2. Silent A4 PDF generation + direct FileProvider share sheet (application/pdf)
 * 3. Optional Android System Print dialog via PrintManager
 */
public final class PdfExportHelper {

    private static final String TAG = "PdfExportHelper";
    private static final String DOWNLOADS_SUBFOLDER = "AbhyasOS";
    private static final long PRINT_JOB_POLL_INTERVAL_MS = 1000L;
    private static final int A4_PORTRAIT_W_PT = 595;
    private static final int A4_PORTRAIT_H_PT = 842;
    private static final int MAX_PDF_PAGES = 120;
    private static final Map<WebView, PrintRequest> ACTIVE_PRINTS = new WeakHashMap<>();
    private static final Handler MAIN_HANDLER = new Handler(Looper.getMainLooper());
    private static final ExecutorService IO_EXECUTOR = Executors.newSingleThreadExecutor();

    public static void shutdownIoExecutor() {
        IO_EXECUTOR.shutdown();
    }

    private PdfExportHelper() {
    }

    public static void downloadWebViewPdfSilently(
            Activity activity,
            WebView webView,
            String fileName,
            boolean isLandscape,
            Consumer<String> onSuccess,
            Consumer<String> onError
    ) {
        String safeFile = sanitizePdfFileName(fileName);
        renderWebViewToA4PdfBytes(activity, webView, isLandscape, pdfBytes -> {
            IO_EXECUTOR.execute(() -> {
                try {
                    String savedDisplayPath = savePdfBytesToDownloads(activity, safeFile, pdfBytes);
                    MAIN_HANDLER.post(() -> {
                        if (!activity.isFinishing() && !activity.isDestroyed() && onSuccess != null) {
                            onSuccess.accept(savedDisplayPath);
                        }
                    });
                } catch (OutOfMemoryError oom) {
                Log.e(TAG, "Out of memory rendering silent A4 PDF", oom);
                if (onError != null) {
                    onError.accept("PDF export exceeded available memory. Try exporting fewer chapters at once.");
                }
            } catch (Exception ex) {
                    Log.e(TAG, "Failed saving silent A4 PDF to Downloads", ex);
                    MAIN_HANDLER.post(() -> {
                        if (onError != null) {
                            onError.accept(ex.getLocalizedMessage() != null ? ex.getLocalizedMessage() : "Could not save PDF to Downloads.");
                        }
                    });
                }
            });
        }, onError);
    }

    public static void shareWebViewPdf(
            Activity activity,
            WebView webView,
            String fileName,
            boolean isLandscape,
            Consumer<String> onError
    ) {
        String safeFile = sanitizePdfFileName(fileName);
        renderWebViewToA4PdfBytes(activity, webView, isLandscape, pdfBytes -> {
            IO_EXECUTOR.execute(() -> {
                try {
                    File sharedDir = new File(activity.getCacheDir(), "shared_pdfs");
                    if (!sharedDir.exists() && !sharedDir.mkdirs()) {
                        throw new IOException("Unable to create shared PDF folder.");
                    }
                    // Keep cache clean
                    File[] existing = sharedDir.listFiles();
                    if (existing != null) {
                        for (File old : existing) {
                            if (old.isFile() && old.getName().endsWith(".pdf")) {
                                //noinspection ResultOfMethodCallIgnored
                                old.delete();
                            }
                        }
                    }
                    File canonicalShared = sharedDir.getCanonicalFile();
                    File outFile = new File(canonicalShared, safeFile).getCanonicalFile();
                    if (!outFile.getPath().startsWith(canonicalShared.getPath() + File.separator)) {
                        throw new IOException("Blocked unsafe PDF export filename.");
                    }
                    try (FileOutputStream fos = new FileOutputStream(outFile)) {
                        fos.write(pdfBytes);
                        fos.flush();
                    }
                    MAIN_HANDLER.post(() -> {
                        if (activity.isFinishing() || activity.isDestroyed()) return;
                        try {
                            Uri uri = FileProvider.getUriForFile(
                                    activity,
                                    activity.getPackageName() + ".fileprovider",
                                    outFile
                            );
                            Intent shareIntent = new Intent(Intent.ACTION_SEND);
                            shareIntent.setType("application/pdf");
                            shareIntent.putExtra(Intent.EXTRA_STREAM, uri);
                            shareIntent.putExtra(Intent.EXTRA_SUBJECT, safeFile.replace(".pdf", "") + " — AbhyasOS");
                            shareIntent.putExtra(Intent.EXTRA_TEXT, "Science & Entrance A4 Study Notes PDF — generated with AbhyasOS.");
                            shareIntent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                            activity.startActivity(Intent.createChooser(shareIntent, "Share Notes PDF"));
                        } catch (OutOfMemoryError oom) {
                Log.e(TAG, "Out of memory rendering silent A4 PDF", oom);
                if (onError != null) {
                    onError.accept("PDF export exceeded available memory. Try exporting fewer chapters at once.");
                }
            } catch (Exception ex) {
                            Log.e(TAG, "Failed launching PDF share sheet", ex);
                            if (onError != null) {
                                onError.accept("Could not open share sheet for PDF.");
                            }
                        }
                    });
                } catch (OutOfMemoryError oom) {
                Log.e(TAG, "Out of memory rendering silent A4 PDF", oom);
                if (onError != null) {
                    onError.accept("PDF export exceeded available memory. Try exporting fewer chapters at once.");
                }
            } catch (Exception ex) {
                    Log.e(TAG, "Failed preparing PDF for share", ex);
                    MAIN_HANDLER.post(() -> {
                        if (onError != null) {
                            onError.accept(ex.getLocalizedMessage() != null ? ex.getLocalizedMessage() : "Could not prepare PDF for sharing.");
                        }
                    });
                }
            });
        }, onError);
    }

    private static void renderWebViewToA4PdfBytes(
            Activity activity,
            WebView webView,
            boolean isLandscape,
            Consumer<byte[]> onPdfReady,
            Consumer<String> onError
    ) {
        if (activity == null || webView == null || activity.isFinishing() || activity.isDestroyed()) {
            if (onError != null) onError.accept("Notes view is unavailable. Please reopen the chapter and try again.");
            return;
        }

        if (!webView.getSettings().getJavaScriptEnabled()) {
            ensureWebViewMeasuredForPdf(activity, webView, isLandscape);
            renderPagesFromSlices(activity, webView, isLandscape, null, onPdfReady, onError);
            return;
        }

        waitForPaginationReady(webView, 45, expectedPageCount -> {
            if (activity.isFinishing() || activity.isDestroyed()) return;
            collectPageRectsAndRender(activity, webView, isLandscape, onPdfReady, onError);
        }, () -> {
            // Even if pagination marker isn't present, fall back to measuring DOM height
            if (activity.isFinishing() || activity.isDestroyed()) return;
            collectPageRectsAndRender(activity, webView, isLandscape, onPdfReady, onError);
        });
    }

    private static void ensureWebViewMeasuredForPdf(Activity activity, WebView webView, boolean isLandscape) {
        if (webView.getWidth() > 0 && webView.getHeight() > 0) return;
        float density = activity.getResources().getDisplayMetrics().density;
        if (density <= 0f) density = 1f;
        int targetW = Math.round((isLandscape ? 1123f : 794f) * density);
        int targetH = Math.round((isLandscape ? 794f : 1123f) * density);
        int wSpec = android.view.View.MeasureSpec.makeMeasureSpec(targetW, android.view.View.MeasureSpec.EXACTLY);
        int hSpec = android.view.View.MeasureSpec.makeMeasureSpec(targetH, android.view.View.MeasureSpec.EXACTLY);
        webView.measure(wSpec, hSpec);
        webView.layout(0, 0, targetW, targetH);
    }

    private static void collectPageRectsAndRender(
            Activity activity,
            WebView webView,
            boolean isLandscape,
            Consumer<byte[]> onPdfReady,
            Consumer<String> onError
    ) {
        ensureWebViewMeasuredForPdf(activity, webView, isLandscape);
        String measureJs =
                "(function(){"
                        + "var pages = Array.from(document.querySelectorAll('.preview-page'));"
                        + "var docW = Math.max(document.documentElement.scrollWidth || 0, document.body ? document.body.scrollWidth : 0, window.innerWidth || 1);"
                        + "var docH = Math.max(document.documentElement.scrollHeight || 0, document.body ? document.body.scrollHeight : 0, window.innerHeight || 1);"
                        + "var rects = [];"
                        + "if (pages.length > 0) {"
                        + "  var sy = window.scrollY || document.documentElement.scrollTop || 0;"
                        + "  var sx = window.scrollX || document.documentElement.scrollLeft || 0;"
                        + "  for (var i = 0; i < pages.length; i++) {"
                        + "    var r = pages[i].getBoundingClientRect();"
                        + "    if (r.width > 10 && r.height > 10) {"
                        + "      rects.push({left: Math.max(0, r.left + sx), top: Math.max(0, r.top + sy), width: r.width, height: r.height});"
                        + "    }"
                        + "  }"
                        + "}"
                        + "return JSON.stringify({docW: docW, docH: docH, rects: rects});"
                        + "})()";

        webView.evaluateJavascript(measureJs, rawResult -> {
            if (activity.isFinishing() || activity.isDestroyed()) return;
            renderPagesFromSlices(activity, webView, isLandscape, rawResult, onPdfReady, onError);
        });
    }

    private static void renderPagesFromSlices(
            Activity activity,
            WebView webView,
            boolean isLandscape,
            String rawResult,
            Consumer<byte[]> onPdfReady,
            Consumer<String> onError
    ) {
            try {
                ensureWebViewMeasuredForPdf(activity, webView, isLandscape);
                int viewW = Math.max(1, webView.getWidth());
                int viewH = Math.max(1, webView.getHeight());
                @SuppressWarnings("deprecation")
                float webScale = webView.getScale();
                if (webScale <= 0f) {
                    webScale = activity.getResources().getDisplayMetrics().density;
                }

                double fallbackDocW = Math.max(1.0, viewW / Math.max(0.5f, webScale));
                double fallbackDocH = Math.max(viewH / Math.max(0.5f, webScale), webView.getContentHeight());
                JSONObject meta = new JSONObject();
                if (rawResult != null && !"null".equals(rawResult.trim())) {
                    meta = new JSONObject(unquoteJsString(rawResult));
                }
                double docW = Math.max(1.0, meta.optDouble("docW", fallbackDocW));
                double docH = Math.max(1.0, meta.optDouble("docH", fallbackDocH));
                JSONArray rectsJson = meta.optJSONArray("rects");

                int pageW = isLandscape ? A4_PORTRAIT_H_PT : A4_PORTRAIT_W_PT;
                int pageH = isLandscape ? A4_PORTRAIT_W_PT : A4_PORTRAIT_H_PT;

                List<PageSlice> slices = new ArrayList<>();
                if (rectsJson != null && rectsJson.length() > 0) {
                    for (int i = 0; i < rectsJson.length(); i++) {
                        JSONObject r = rectsJson.optJSONObject(i);
                        if (r == null) continue;
                        int leftPx = Math.max(0, Math.round((float) r.optDouble("left", 0) * webScale));
                        int topPx = Math.max(0, Math.round((float) r.optDouble("top", 0) * webScale));
                        int widthPx = Math.max(1, Math.round((float) r.optDouble("width", docW) * webScale));
                        int heightPx = Math.max(1, Math.round((float) r.optDouble("height", docH) * webScale));
                        slices.add(new PageSlice(leftPx, topPx, widthPx, heightPx));
                    }
                } else {
                    int totalW = Math.max(1, Math.round((float) docW * webScale));
                    int totalH = Math.max(1, Math.round((float) docH * webScale));
                    int sliceH = Math.max(1, Math.round(totalW * ((float) pageH / (float) pageW)));
                    for (int y = 0; y < totalH && slices.size() < MAX_PDF_PAGES; y += sliceH) {
                        int h = Math.min(sliceH, totalH - y);
                        slices.add(new PageSlice(0, y, totalW, h));
                    }
                }
                if (slices.size() > MAX_PDF_PAGES) {
                    slices = slices.subList(0, MAX_PDF_PAGES);
                }

                if (slices.isEmpty()) {
                    if (onError != null) onError.accept("No A4 pages found to export.");
                    return;
                }

                int origScrollX = webView.getScrollX();
                int origScrollY = webView.getScrollY();

                PdfDocument pdfDocument = new PdfDocument();
                ByteArrayOutputStream baos = new ByteArrayOutputStream();
                try {
                    for (int i = 0; i < slices.size(); i++) {
                        PageSlice slice = slices.get(i);
                        PdfDocument.PageInfo pageInfo = new PdfDocument.PageInfo.Builder(pageW, pageH, i + 1).create();
                        PdfDocument.Page page = pdfDocument.startPage(pageInfo);
                        Canvas canvas = page.getCanvas();
                        // Strictly Pure White #FFFFFF page background regardless of AMOLED app theme
                        canvas.drawColor(Color.WHITE);

                        float fitScale = Math.min(
                                (float) pageW / (float) Math.max(1, slice.widthPx),
                                (float) pageH / (float) Math.max(1, slice.heightPx)
                        );
                        float offsetX = Math.max(0f, (pageW - slice.widthPx * fitScale) * 0.5f);

                        // Render vertical viewport bands so tall A4 pages never clip against screen height
                        for (int stripY = 0; stripY < slice.heightPx; stripY += viewH) {
                            int stripH = Math.min(viewH, slice.heightPx - stripY);
                            for (int stripX = 0; stripX < slice.widthPx; stripX += viewW) {
                                int stripW = Math.min(viewW, slice.widthPx - stripX);
                                webView.scrollTo(slice.leftPx + stripX, slice.topPx + stripY);

                                int saveCount = canvas.save();
                                float dstLeft = offsetX + stripX * fitScale;
                                float dstTop = stripY * fitScale;
                                float dstRight = offsetX + (stripX + stripW) * fitScale;
                                float dstBottom = (stripY + stripH) * fitScale;
                                canvas.clipRect(dstLeft, dstTop, dstRight, dstBottom);
                                canvas.translate(dstLeft, dstTop);
                                canvas.scale(fitScale, fitScale);
                                webView.draw(canvas);
                                canvas.restoreToCount(saveCount);
                            }
                        }

                        pdfDocument.finishPage(page);
                    }
                    pdfDocument.writeTo(baos);
                    onPdfReady.accept(baos.toByteArray());
                } finally {
                    // PdfDocument holds a native ParcelFileDescriptor — always release it,
                    // including when rendering throws mid-document (otherwise the FD leaks).
                    try {
                        pdfDocument.close();
                    } catch (Exception ignored) {
                        // Best-effort close; a second close on a broken document is harmless.
                    }
                    try {
                        baos.close();
                    } catch (Exception ignored) {
                        // ByteArrayOutputStream close is a no-op, but keep symmetry.
                    }
                    webView.scrollTo(origScrollX, origScrollY);
                }
            } catch (OutOfMemoryError oom) {
                Log.e(TAG, "Out of memory rendering silent A4 PDF", oom);
                if (onError != null) {
                    onError.accept("PDF export exceeded available memory. Try exporting fewer chapters at once.");
                }
            } catch (Exception ex) {
                Log.e(TAG, "Error rendering silent A4 PDF", ex);
                if (onError != null) {
                    onError.accept("Could not render A4 PDF: " + (ex.getLocalizedMessage() != null ? ex.getLocalizedMessage() : "Unknown error"));
                }
            }
    }

    private static String savePdfBytesToDownloads(Context context, String safeFileName, byte[] pdfBytes) throws IOException {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            ContentValues values = new ContentValues();
            values.put(MediaStore.Downloads.DISPLAY_NAME, safeFileName);
            values.put(MediaStore.Downloads.MIME_TYPE, "application/pdf");
            values.put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS + File.separator + DOWNLOADS_SUBFOLDER);
            values.put(MediaStore.Downloads.IS_PENDING, 1);

            Uri uri = context.getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values);
            if (uri == null) {
                throw new IOException("Unable to create PDF file in Downloads.");
            }
            try {
                try (OutputStream os = context.getContentResolver().openOutputStream(uri)) {
                    if (os == null) {
                        throw new IOException("Unable to open output stream for PDF.");
                    }
                    os.write(pdfBytes);
                    os.flush();
                }
                ContentValues publish = new ContentValues();
                publish.put(MediaStore.Downloads.IS_PENDING, 0);
                context.getContentResolver().update(uri, publish, null, null);
                // MediaStore may auto-rename on a name collision ("name (2).pdf"),
                // so report the name actually stored rather than the requested one.
                return "Downloads/" + DOWNLOADS_SUBFOLDER + "/" + queryDisplayName(context, uri, safeFileName);
            } catch (OutOfMemoryError oom) {
                // Caller (downloadWebViewPdfSilently) reports OOM via onError; clean
                // the pending MediaStore row here and rethrow so memory pressure is
                // never swallowed into a fake success.
                Log.e(TAG, "Out of memory writing silent A4 PDF", oom);
                context.getContentResolver().delete(uri, null, null);
                throw oom;
            } catch (Exception ex) {
                context.getContentResolver().delete(uri, null, null);
                throw (ex instanceof IOException) ? (IOException) ex : new IOException(ex);
            }
        } else {
            File baseDir = Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS);
            File targetDir = new File(baseDir, DOWNLOADS_SUBFOLDER);
            if (!targetDir.exists() && !targetDir.mkdirs()) {
                // Fallback to app-specific Downloads folder on legacy devices without storage permission
                File appDownloads = context.getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS);
                targetDir = new File(appDownloads != null ? appDownloads : context.getFilesDir(), DOWNLOADS_SUBFOLDER);
                if (!targetDir.exists() && !targetDir.mkdirs()) {
                    throw new IOException("Unable to create Downloads folder.");
                }
            }
            File canonicalTarget = targetDir.getCanonicalFile();
            File outFile = new File(canonicalTarget, safeFileName).getCanonicalFile();
            if (!outFile.getPath().startsWith(canonicalTarget.getPath() + File.separator)) {
                throw new IOException("Blocked unsafe PDF download filename.");
            }
            // Legacy FileOutputStream truncates in place — never silently overwrite a
            // previously exported PDF with the same name (MediaStore auto-renames on Q+).
            int collisionIndex = 1;
            while (outFile.exists() && collisionIndex < 1000) {
                String base = safeFileName.substring(0, safeFileName.length() - 4);
                String candidate = base + "_" + collisionIndex + ".pdf";
                File next = new File(canonicalTarget, candidate).getCanonicalFile();
                if (!next.getPath().startsWith(canonicalTarget.getPath() + File.separator)) {
                    throw new IOException("Blocked unsafe PDF download filename.");
                }
                outFile = next;
                collisionIndex++;
            }
            try (FileOutputStream fos = new FileOutputStream(outFile)) {
                fos.write(pdfBytes);
                fos.flush();
            }
            return "Downloads/" + DOWNLOADS_SUBFOLDER + "/" + outFile.getName();
        }
    }

    private static String queryDisplayName(Context context, Uri uri, String fallbackName) {
        try (Cursor cursor = context.getContentResolver().query(
                uri, new String[]{MediaStore.Downloads.DISPLAY_NAME}, null, null, null)) {
            if (cursor != null && cursor.moveToFirst()) {
                int idx = cursor.getColumnIndex(MediaStore.Downloads.DISPLAY_NAME);
                if (idx >= 0) {
                    String stored = cursor.getString(idx);
                    if (stored != null && !stored.trim().isEmpty()) {
                        return stored.trim();
                    }
                }
            }
        } catch (Exception ignored) {
            // Fall back to the requested name if the provider will not report it.
        }
        return fallbackName;
    }

    private static String sanitizePdfFileName(String raw) {
        String name = (raw == null || raw.trim().isEmpty()) ? "AbhyasOS_Notes_A4.pdf" : raw.trim();
        name = name.replace("\u0000", "").replaceAll("[/\\\\]+", "_");
        // Keep Unicode letters/digits (Devanagari + Urdu-Arabic chapter titles survive),
        // only strip path separators, control chars and shell-hostile punctuation.
        name = java.util.regex.Pattern.compile("[^\\p{L}\\p{N}._-]").matcher(name).replaceAll("_")
                .replaceAll("\\.{2,}", "_");
        while (name.startsWith(".")) {
            name = name.substring(1);
        }
        if (name.length() > 96) {
            name = name.substring(0, 96);
        }
        if (name.isEmpty() || name.equalsIgnoreCase(".pdf")) {
            name = "AbhyasOS_Notes_A4";
        }
        if (!name.toLowerCase(java.util.Locale.US).endsWith(".pdf")) {
            name = name + ".pdf";
        }
        return name;
    }

    private static String unquoteJsString(String raw) {
        if (raw == null) return "{}";
        String trimmed = raw.trim();
        if (trimmed.length() >= 2 && trimmed.startsWith("\"") && trimmed.endsWith("\"")) {
            try {
                return new JSONArray("[" + trimmed + "]").getString(0);
            } catch (Exception ignored) {
                return trimmed.substring(1, trimmed.length() - 1).replace("\\\"", "\"");
            }
        }
        return trimmed;
    }

    private static final class PageSlice {
        final int leftPx;
        final int topPx;
        final int widthPx;
        final int heightPx;

        PageSlice(int leftPx, int topPx, int widthPx, int heightPx) {
            this.leftPx = leftPx;
            this.topPx = topPx;
            this.widthPx = widthPx;
            this.heightPx = heightPx;
        }
    }

    public static void printWebView(
            Activity activity,
            WebView webView,
            String jobName,
            boolean isLandscape
    ) {
        if (activity == null || webView == null || activity.isFinishing() || activity.isDestroyed()) {
            Log.e(TAG, "Print request ignored because the Activity or WebView is unavailable");
            if (activity != null && !activity.isFinishing()) {
                Toast.makeText(activity, "The print preview is unavailable. Reopen Notes and try again.", Toast.LENGTH_LONG).show();
            }
            return;
        }

        PrintRequest request = new PrintRequest();
        synchronized (ACTIVE_PRINTS) {
            if (ACTIVE_PRINTS.containsKey(webView)) {
                Log.w(TAG, "Ignoring duplicate print request while this WebView has an active print job");
                Toast.makeText(activity, "A print job is already open. Finish or cancel it before starting another.", Toast.LENGTH_LONG).show();
                return;
            }
            ACTIVE_PRINTS.put(webView, request);
        }

        String safeJob = jobName == null || jobName.trim().isEmpty() ? "AbhyasOS_A4" : jobName;
        if (!webView.getSettings().getJavaScriptEnabled()) {
            launchAndroidPrintJob(activity, webView, safeJob, isLandscape, request, 1);
            return;
        }
        waitForPaginationReady(webView, 60, expectedPageCount -> {
            launchAndroidPrintJob(activity, webView, safeJob, isLandscape, request, expectedPageCount);
        }, () -> {
            releasePrint(webView, request);
            if (!activity.isFinishing() && !activity.isDestroyed()) {
                Toast.makeText(
                        activity,
                        "A4 pages are still being prepared. Please try printing again.",
                        Toast.LENGTH_LONG
                ).show();
            }
        });
    }

    private static void launchAndroidPrintJob(
            Activity activity,
            WebView webView,
            String safeJob,
            boolean isLandscape,
            PrintRequest request,
            int expectedPageCount
    ) {
        if (activity.isFinishing() || activity.isDestroyed()) {
            releasePrint(webView, request);
            return;
        }

        try {
            PrintManager printManager = (PrintManager) activity.getSystemService(Context.PRINT_SERVICE);
            if (printManager == null) {
                Log.e(TAG, "Print service is unavailable");
                Toast.makeText(activity, "Android's print service is unavailable.", Toast.LENGTH_LONG).show();
                releasePrint(webView, request);
                return;
            }

            Log.i(TAG, "Printing paginated A4 document with " + expectedPageCount + " pages");
            PrintDocumentAdapter adapter = webView.createPrintDocumentAdapter(safeJob);
            request.job = printManager.print(safeJob, adapter, createA4PrintAttributes(isLandscape));
            if (request.job == null) {
                Log.e(TAG, "Android's print service did not create a print job");
                Toast.makeText(activity, "Could not start the print job. Please try again.", Toast.LENGTH_LONG).show();
                releasePrint(webView, request);
                return;
            }
            monitorPrintJob(webView, request, activity);
        } catch (RuntimeException ex) {
            Log.e(TAG, "Could not start the A4 print job", ex);
            Toast.makeText(activity, "Could not start printing. Close any open print dialog and try again.", Toast.LENGTH_LONG).show();
            releasePrint(webView, request);
        }
    }

    private static void monitorPrintJob(WebView webView, PrintRequest request, Activity activity) {
        MAIN_HANDLER.postDelayed(() -> {
            if (!isCurrentRequest(webView, request)) return;
            PrintJob job = request.job;
            if (job == null || job.isCompleted() || job.isFailed() || job.isCancelled()) {
                releasePrint(webView, request);
                return;
            }
            if (activity.isFinishing() || activity.isDestroyed()) {
                releasePrint(webView, request);
                return;
            }
            monitorPrintJob(webView, request, activity);
        }, PRINT_JOB_POLL_INTERVAL_MS);
    }

    private static boolean isCurrentRequest(WebView webView, PrintRequest request) {
        synchronized (ACTIVE_PRINTS) {
            return ACTIVE_PRINTS.get(webView) == request;
        }
    }

    private static void releasePrint(WebView webView, PrintRequest request) {
        synchronized (ACTIVE_PRINTS) {
            if (ACTIVE_PRINTS.get(webView) == request) {
                ACTIVE_PRINTS.remove(webView);
            }
        }
    }

    private static final class PrintRequest {
        private PrintJob job;
    }

    private static PrintAttributes createA4PrintAttributes(boolean isLandscape) {
        PrintAttributes.MediaSize mediaSize = isLandscape
                ? PrintAttributes.MediaSize.ISO_A4.asLandscape()
                : PrintAttributes.MediaSize.ISO_A4;
        return new PrintAttributes.Builder()
                .setMediaSize(mediaSize)
                .setResolution(new PrintAttributes.Resolution("bseb_pdf", "A4_PDF", 300, 300))
                .setMinMargins(PrintAttributes.Margins.NO_MARGINS)
                .build();
    }

    private static void waitForPaginationReady(
            WebView webView,
            int attemptsRemaining,
            IntConsumer onReady,
            Runnable onTimeout
    ) {
        try {
            webView.evaluateJavascript(
                    "(function(){if(!window.prepareNotesForPrint||window.prepareNotesForPrint()!==true)return 0;"
                            + "var pages=Array.from(document.querySelectorAll('.preview-page'));"
                            + "var count=window.notesPaginationPageCount;"
                            + "return window.notesPaginationReady===true&&Number.isInteger(count)"
                            + "&&count>0&&pages.length===count?count:0;})()",
                    result -> {
                        int pageCount = 0;
                        if (result != null) {
                            try {
                                pageCount = Integer.parseInt(result);
                            } catch (NumberFormatException ex) {
                                Log.w(TAG, "Pagination returned an invalid page count: " + result, ex);
                            }
                        }
                        if (pageCount > 0) {
                            onReady.accept(pageCount);
                        } else if (attemptsRemaining <= 0 || !webView.postDelayed(
                                () -> waitForPaginationReady(
                                        webView,
                                        attemptsRemaining - 1,
                                        onReady,
                                        onTimeout
                                ),
                                50L
                        )) {
                            onTimeout.run();
                        }
                    }
            );
        } catch (RuntimeException ex) {
            Log.e(TAG, "Could not check A4 page readiness", ex);
            onTimeout.run();
        }
    }
}

import { esc, sanitizeHttpUrl } from '../utils/mathSanitizer';

export interface AndroidAppDownloadCardRelease {
  releaseName: string;
  tagName: string;
  publishedAt?: string;
  apkName: string;
  apkSizeBytes: number;
}

export interface AndroidAppDownloadCardDeps {
  latestRelease: AndroidAppDownloadCardRelease | null;
  checking: boolean;
  releasesWebUrl: string;
  formatFileBytes: (_bytes: number) => string;
  ui: (_en: string, _hi: string) => string;
}

export function renderAndroidAppDownloadCardHtml(deps: AndroidAppDownloadCardDeps): string {
  const { latestRelease: rel, checking, releasesWebUrl, formatFileBytes, ui } = deps;
  const safeReleasesUrl = sanitizeHttpUrl(releasesWebUrl, releasesWebUrl);
  return `
    <section class="settings-card" aria-label="${ui('Download the AbhyasOS Android App', 'AbhyasOS Android ऐप डाउनलोड करें')}" style="border:1px solid var(--brand);">
      <h3 style="margin:0 0 5px;">📲 ${ui('Get the AbhyasOS Android App', 'AbhyasOS Android ऐप पाएं')}</h3>
      <div style="font-size:12px;color:var(--muted);line-height:1.5;">
        ${ui(
          'Offline notes, timed CBT exams, AI/OCR tutor and the print studio — without needing the website every time. One signed universal APK for Android phones.',
          'ऑफ़लाइन नोट्स, टाइम्ड CBT परीक्षा, AI/OCR ट्यूटर और प्रिंट स्टूडियो — हर बार वेबसाइट खोले बिना। Android फ़ोन के लिए एक साइन किया हुआ यूनिवर्सल APK।',
        )}
      </div>
      ${
        rel
          ? `<div style="margin-top:8px;font-size:12px;font-weight:800;color:var(--ink);">${esc(rel.releaseName)} (${esc(rel.tagName)})${rel.publishedAt ? ` · ${esc(rel.publishedAt)}` : ''}</div>
             <div style="font-size:11.6px;color:var(--brand);font-weight:700;margin-top:2px;">${esc(rel.apkName)} · ${formatFileBytes(rel.apkSizeBytes)} · Android 7.0+</div>`
          : `<div style="margin-top:8px;font-size:11.6px;color:var(--muted);font-weight:700;">${checking ? ui('⏳ Checking latest release on GitHub…', '⏳ GitHub पर नवीनतम रिलीज़ जांची जा रही है…') : ''}</div>`
      }
      <div style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap;">
        <button type="button" class="btn btn-primary btn-sm" style="flex:1;min-width:180px;" id="btnWebDownloadApk" ${checking && !rel ? 'disabled' : ''}>
          ${checking && !rel ? `⏳ ${ui('Checking…', 'जांच हो रही…')}` : `⬇ ${ui('Download Android App (.apk)', 'Android ऐप डाउनलोड करें (.apk)')}${rel && rel.apkSizeBytes > 0 ? ` · ${formatFileBytes(rel.apkSizeBytes)}` : ''}`}
        </button>
        <a href="${esc(safeReleasesUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-sm" style="text-decoration:none;">${ui('All releases ↗', 'सभी रिलीज़ ↗')}</a>
      </div>
      <div style="font-size:11px;color:var(--muted);margin-top:6px;line-height:1.45;">${ui('After downloading, allow “Install via browser” if Android asks, then open the APK to install. Updates arrive later via in-app OTA + GitHub Releases.', 'डाउनलोड के बाद अगर Android पूछे तो “ब्राउज़र से इंस्टॉल” की अनुमति दें, फिर APK खोलकर इंस्टॉल करें।')}</div>
    </section>
  `;
}

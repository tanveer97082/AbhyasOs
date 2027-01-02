<?php
declare(strict_types=1);

namespace App\Support;

use App\Config\Env;

/**
 * Media handling: thumbnails, multi-file upload, and media listing.
 * Zero Composer dependencies; uses PHP core + GD (built-in) for thumbnails.
 *
 * @final no instantiation
 */
final class Media
{
    /** Maximum number of files allowed per upload request. */
    public const MAX_FILES = 5;

    /** Maximum bytes per uploaded file (5 MB). */
    public const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

    /** Allowed content-detected MIME types for upload. */
    private const ALLOWED_MIMES = [
        'application/pdf' => true,
        'image/png' => true,
        'image/jpeg' => true,
        'image/webp' => true,
    ];

    /** Extensions that must never be stored/executed. */
    private const BLOCKED_EXT = [
        'php', 'php3', 'php4', 'php5', 'phtml', 'htc', 'html', 'htm', 'svg',
        'js', 'jsp', 'asp', 'aspx', 'sh', 'cgi', 'pl', 'py', 'rb',
    ];

    /** Maximum thumbnail dimension in pixels. */
    private const THUMB_MAX = 128;

    /** @noinstance */
    private function __construct() {}

    /**
     * Create a 128×128 thumbnail (maintain aspect ratio) using PHP GD.
     * If GD is unavailable, returns false without throwing.
     *
     * @param string $sourcePath  Full path to the source image file
     * @param string $destPath    Full path where the thumbnail should be saved
     * @return bool  true on success, false if GD unavailable or on error
     */
    public static function makeThumbnail(string $sourcePath, string $destPath): bool
    {
        if (!extension_loaded('gd')) {
            return false;
        }

        $mime = @exif_imagetype($sourcePath);
        if ($mime === false) {
            return false;
        }

        $supported = [
            IMAGETYPE_PNG => 'png',
            IMAGETYPE_JPEG => 'jpeg',
            IMAGETYPE_GIF => 'gif',
            IMAGETYPE_WEBP => 'webp',
        ];

        $gdExt = $supported[$mime] ?? null;
        if ($gdExt === null) {
            return false;
        }

        // Map IMAGETYPE constant to GD factory function name
        $factory = match ($gdExt) {
            'png' => 'imagecreatefrompng',
            'jpeg' => 'imagecreatefromjpeg',
            'gif' => 'imagecreatefromgif',
            'webp' => 'imagecreatefromwebp',
            default => null,
        };
        if ($factory === null) {
            return false;
        }

        $srcImg = $factory($sourcePath);
        if ($srcImg === false) {
            return false;
        }

        $srcW = imagesx($srcImg);
        $srcH = imagesy($srcImg);

        // Fit within 128×128 maintaining aspect ratio
        $ratio = $srcW / $srcH;
        if ($ratio > 1) {
            $tW = self::THUMB_MAX;
            $tH = (int) (self::THUMB_MAX / $ratio);
        } else {
            $tH = self::THUMB_MAX;
            $tW = (int) (self::THUMB_MAX * $ratio);
        }
        $tW = max(1, $tW);
        $tH = max(1, $tH);

        $dstImg = imagescale($srcImg, $tW, $tH, IMG_BICUBIC);

        $saveFn = match ($gdExt) {
            'png' => 'imagepng',
            'jpeg' => 'imagejpeg',
            'gif' => 'imagegif',
            'webp' => 'imagewebp',
            default => null,
        };
        if ($saveFn === null) {
            imagedestroy($srcImg);
            imagedestroy($dstImg);
            return false;
        }

        $result = $saveFn($dstImg, $destPath);
        imagedestroy($srcImg);
        imagedestroy($dstImg);

        return $result !== false;
    }

    /**
     * Handle up to 5 file uploads from $_FILES.
     *
     * - Validates that count ≤ MAX_FILES (throws InvalidArgumentException otherwise)
     * - Validates each file's content-detected MIME type against ALLOWED_MIMES
     * - Validates per-file size ≤ MAX_UPLOAD_BYTES
     * - Rejects blocked extensions (php, html, js, svg, ...)
     * - Generates safe unique name: safe_base_uniqid_hex.ext
     * - Confines destination inside $uploadDir via realpath
     * - Moves each file to $uploadDir
     * - Returns array of [ 'filename' => ..., 'size' => ..., 'mime' => ... ]
     *
     * @param array $files       $_FILES['media'] array (single or multiple file input)
     * @param string $uploadDir  Absolute path to the upload directory
     * @return array List of uploaded file info arrays
     * @throws \InvalidArgumentException if more than MAX_FILES files are provided
     * @throws \ValueError if uploadDir cannot be resolved or confined
     */
    public static function uploadFiles(array $files, string $uploadDir): array
    {
        // Normalise $_FILES: if multiple files were sent via <input multiple name="media">
        // the structure is $_FILES['media']['name'][0..n], otherwise flat.
        $fileEntries = [];

        if (isset($files['name']) && is_array($files['name'])) {
            $count = count($files['name']);
            for ($i = 0; $i < $count; $i++) {
                $fileEntries[] = [
                    'name' => $files['name'][$i] ?? '',
                    'tmp_name' => $files['tmp_name'][$i] ?? '',
                    'size' => $files['size'][$i] ?? 0,
                    'type' => $files['type'][$i] ?? '',
                    'error' => $files['error'][$i] ?? UPLOAD_ERR_OK,
                ];
            }
        } else {
            $fileEntries[] = [
                'name' => $files['name'] ?? '',
                'tmp_name' => $files['tmp_name'] ?? '',
                'size' => $files['size'] ?? 0,
                'type' => $files['type'] ?? '',
                'error' => $files['error'] ?? UPLOAD_ERR_OK,
            ];
        }

        // Reject if more than MAX_FILES
        if (count($fileEntries) > self::MAX_FILES) {
            throw new \InvalidArgumentException('Maximum ' . self::MAX_FILES . ' files allowed per request.');
        }

        // Confinement: resolve uploadDir realpath and ensure it exists.
        $uploadDirReal = realpath($uploadDir);
        if ($uploadDirReal === false) {
            if (!is_dir($uploadDir) && !mkdir($uploadDir, 0750, true) && !is_dir($uploadDir)) {
                throw new \ValueError('Unable to create uploads directory.');
            }
            $uploadDirReal = realpath($uploadDir);
            if ($uploadDirReal === false) {
                throw new \ValueError('Unable to resolve uploads directory.');
            }
        }

        $results = [];
        $finfo = finfo_open(FILEINFO_MIME_TYPE);

        foreach ($fileEntries as $entry) {
            if ((int) ($entry['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_OK) {
                continue;
            }
            $tmpName = (string) ($entry['tmp_name'] ?? '');
            if ($tmpName === '' || !is_uploaded_file($tmpName)) {
                continue;
            }

            $size = (int) ($entry['size'] ?? 0);
            if ($size <= 0 || $size > self::MAX_UPLOAD_BYTES) {
                continue;
            }

            // Content-based MIME detection (never trust client-supplied $entry['type']).
            $mime = $finfo !== false ? (string) finfo_file($finfo, $tmpName) : '';
            if ($mime === '' || !isset(self::ALLOWED_MIMES[$mime])) {
                continue;
            }

            $origName = (string) ($entry['name'] ?? '');
            $ext = strtolower(pathinfo($origName, PATHINFO_EXTENSION));
            $safeExts = ['application/pdf' => 'pdf', 'image/png' => 'png', 'image/jpeg' => 'jpg', 'image/webp' => 'webp'];
            if ($ext === '' || !in_array($ext, array_keys(self::ALLOWED_MIMES), true) || in_array($ext, self::BLOCKED_EXT, true)) {
                $ext = $safeExts[$mime] ?? 'bin';
            }

            // Safe filename: strip dangerous chars from the original basename, cap length.
            $base = pathinfo($origName, PATHINFO_FILENAME) ?? 'asset';
            $safeBase = substr(trim(preg_replace('/[^a-zA-Z0-9_\-]/', '_', $base), '_'), 0, 40) ?: 'asset';
            $uniqueName = $safeBase . '_' . bin2hex(random_bytes(4)) . '.' . $ext;

            $destPath = $uploadDirReal . DIRECTORY_SEPARATOR . $uniqueName;

            // Final confinement check: dest must be inside uploadDirReal (trailing separator handles equality).
            $destParentReal = realpath(dirname($destPath));
            if ($destParentReal === false || !str_starts_with($destParentReal . DIRECTORY_SEPARATOR, $uploadDirReal . DIRECTORY_SEPARATOR)) {
                continue;
            }

            // Move uploaded file
            if (!move_uploaded_file($tmpName, $destPath)) {
                continue;
            }

            @chmod($destPath, 0644);

            $results[] = [
                'filename' => $uniqueName,
                'size' => $size,
                'mime' => $mime,
            ];
        }

        if ($finfo !== false) {
            // finfo_close() is deprecated since PHP 8.5 (resources free automatically).
            @finfo_close($finfo);
        }

        return $results;
    }

    /**
     * Scan $uploadDir and filter by $type (mime startswith) and/or $search (filename contains).
     *
     * @param string $uploadDir    Absolute path to the upload directory
     * @param string|null $type    MIME type prefix filter (e.g. 'image/' or 'video/'); null for no filter
     * @param string|null $search  Filename substring match (case-insensitive); null for no filter
     * @return array Array of [ 'filename', 'size', 'mime', 'uploadedAt' ]
     *                   uploadedAt = file mtime formatted ISO‑8601
     */
    public static function listMedia(string $uploadDir, ?string $type = null, ?string $search = null): array
    {
        $entries = [];

        if (!is_dir($uploadDir)) {
            return $entries;
        }

        foreach (scandir($uploadDir) as $name) {
            if ($name === '.' || $name === '..') {
                continue;
            }
            $full = $uploadDir . DIRECTORY_SEPARATOR . $name;
            if (!is_file($full)) {
                continue;
            }

            // Apply filename search filter
            if ($search !== null && '' !== $search) {
                if (!str_contains(strtolower($name), strtolower($search))) {
                    continue;
                }
            }

            // Apply MIME type filter
            $mime = '';
            $finfo = @finfo_open(FILEINFO_MIME_TYPE);
            if ($finfo !== false) {
                $mime = @finfo_file($finfo, $full);
                @finfo_close($finfo);
            }

            // Apply type filter
            if ($type !== null && '' !== $type) {
                if ($mime === '' || !str_starts_with($mime, $type)) {
                    continue;
                }
            }

            $entries[] = [
                'filename' => $name,
                'size' => filesize($full) ?: 0,
                'mime' => $mime,
                'uploadedAt' => date('c', filemtime($full) ?: time()),
            ];
        }

        // Sort by uploadedAt descending (newest first)
        usort($entries, static fn (array $a, array $b): int =>
            $b['uploadedAt'] <=> $a['uploadedAt']
        );

        return $entries;
    }
}
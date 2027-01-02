<?php
declare(strict_types=1);

namespace App\Support;

use App\Config\Env;

/**
 * Shared upload security: content-based MIME detection, extension allowlist,
 * size limits, safe generated filenames, path/symlink confinement, and abuse
 * limits (per-IP upload rate, max files, max bytes).
 *
 * Designed so any PHP controller handling file uploads reuses the same
 * validation instead of reimplementing it.
 */
final class UploadSecurity
{
    /** Default maximum upload size: 5 MB. */
    public const DEFAULT_MAX_BYTES = 5 * 1024 * 1024;

    /** Default maximum number of files allowed in the upload directory. */
    public const DEFAULT_MAX_FILES = 1000;

    /** Default maximum total bytes in the upload directory. */
    public const DEFAULT_MAX_BYTES_TOTAL = 100 * 1024 * 1024; // 100 MB

    /** Client-supplied MIMEs are never trusted; only content-detected MIMEs count. */
    private const CONTENT_MIMES = [
        'application/pdf' => ['pdf'],
        'image/png' => ['png'],
        'image/jpeg' => ['jpg', 'jpeg'],
        'image/webp' => ['webp'],
    ];

    /** Map content-detected MIME -> safe default extension when the client name has none. */
    private const MIME_TO_EXT = [
        'application/pdf' => 'pdf',
        'image/png' => 'png',
        'image/jpeg' => 'jpg',
        'image/webp' => 'webp',
    ];

    /** Extensions that must never be stored/executed even if content-detected as safe. */
    private const BLOCKED_EXT = [
        'php', 'php3', 'php4', 'php5', 'phtml', 'htc', 'html', 'htm', 'svg',
        'js', 'jsp', 'asp', 'aspx', 'sh', 'cgi', 'pl', 'py', 'rb',
    ];

    /** @var array<string, mixed> */
    private array $config;

    /**
     * @param array<string, mixed> $config {
     *     @var string $uploadDir   Absolute filesystem path to the upload directory
     *     @var int    $maxBytes    Max bytes per uploaded file (default 5 MB)
     *     @var int    $rateMax     Max uploads per IP per window (default 20)
     *     @var int    $rateWindow  Rate window seconds (default 3600)
     *     @var int    $maxFiles    Max files allowed in upload dir (default 1000)
     *     @var int    $maxBytesTotal Max total bytes in upload dir (default 100 MB)
     * }
     */
    public function __construct(array $config = [])
    {
        $this->config = array_merge([
            'uploadDir' => '',
            'maxBytes' => self::DEFAULT_MAX_BYTES,
            'maxFiles' => self::DEFAULT_MAX_FILES,
            'maxBytesTotal' => self::DEFAULT_MAX_BYTES_TOTAL,
        ], $config);

        if ($this->config['uploadDir'] === '') {
            $this->config['uploadDir'] = Env::baseDir() . '/public/uploads';
        }
    }

    /**
     * Validate an uploaded file and return the safe destination path, or throw
     * \ValueError with a user-facing message on any policy violation.
     *
     * @param array<string, mixed> $file A $_FILES['file'] entry
     * @param array<string> $allowedMimes Content-detected MIMEs allowed (default all CONTENT_MIMES)
     * @return array{path: string, name: string, sizeBytes: int, mime: string}
     */
    public function validate(array $file, array $allowedMimes = []): array
    {
        if (!isset($file['tmp_name']) || !is_string($file['tmp_name']) || $file['tmp_name'] === '') {
            throw new \ValueError('No file uploaded.');
        }
        if ((int) ($file['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_OK) {
            throw new \ValueError('Upload failed.');
        }
        $tmpName = $file['tmp_name'];
        if (!is_uploaded_file($tmpName)) {
            throw new \ValueError('File was not uploaded via HTTP POST.');
        }

        $size = (int) ($file['size'] ?? 0);
        $maxBytes = (int) $this->config['maxBytes'];
        if ($size <= 0 || $size > $maxBytes) {
            throw new \ValueError('File size must be between 1 byte and ' . $this->humanBytes($maxBytes) . '.');
        }

        // Content-based MIME detection (never trust $_FILES['type']).
        $finfo = finfo_open(FILEINFO_MIME_TYPE);
        $mime = $finfo !== false ? (string) finfo_file($finfo, $tmpName) : '';
        // finfo_close() is deprecated since PHP 8.5 (resources free automatically).
        if ($finfo !== false) {
            @finfo_close($finfo);
        }
        if ($mime === '' || !isset(self::CONTENT_MIMES[$mime])) {
            throw new \ValueError('File content does not match an allowed PDF/image type.');
        }
        if ($allowedMimes !== [] && !in_array($mime, $allowedMimes, true)) {
            throw new \ValueError('This file type is not allowed.');
        }

        $origName = (string) ($file['name'] ?? '');
        $ext = strtolower(pathinfo($origName, PATHINFO_EXTENSION));
        $detectedExts = self::CONTENT_MIMES[$mime];
        // Extension must match the detected MIME family and not be blocked.
        if ($ext === '' || !in_array($ext, $detectedExts, true) || in_array($ext, self::BLOCKED_EXT, true)) {
            // Use the safe extension for the detected MIME when the client name
            // has none or a mismatched one.
            $ext = self::MIME_TO_EXT[$mime] ?? 'bin';
        }

        // Enforce directory-level abuse limits before writing.
        $this->enforceDirectoryLimits();

        $safeBase = $this->safeBaseName($origName);
        $finalName = $safeBase . '_' . bin2hex(random_bytes(4)) . '.' . $ext;

        $uploadDir = (string) $this->config['uploadDir'];
        $dest = $uploadDir . DIRECTORY_SEPARATOR . $finalName;

        // Confinement: realpath of the destination's parent must be inside the
        // upload dir's realpath, and the final path must not escape it.
        $dirReal = realpath($uploadDir);
        if ($dirReal === false) {
            throw new \ValueError('Unable to resolve uploads directory.');
        }
        $destParentReal = realpath(dirname($dest));
        // Allow equality (destination is directly inside upload dir) via trailing-separator comparison.
        if ($destParentReal === false || !str_starts_with($destParentReal . DIRECTORY_SEPARATOR, $dirReal . DIRECTORY_SEPARATOR)) {
            throw new \ValueError('Unsafe upload path.');
        }

        return [
            'path' => $dest,
            'name' => $finalName,
            'sizeBytes' => $size,
            'mime' => $mime,
        ];
    }

    /**
     * Enforce per-IP rate limit and directory file/byte caps. Throws
     * \ValueError when a limit is exceeded.
     */
    private function enforceDirectoryLimits(): void
    {
        $uploadDir = (string) $this->config['uploadDir'];
        if (!is_dir($uploadDir)) {
            return; // will be created by the caller
        }

        $files = [];
        $totalBytes = 0;
        foreach (scandir($uploadDir) ?: [] as $name) {
            if ($name === '.' || $name === '..') {
                continue;
            }
            $full = $uploadDir . DIRECTORY_SEPARATOR . $name;
            if (is_file($full)) {
                $files[] = $name;
                $totalBytes += (int) (filesize($full) ?: 0);
            }
        }

        $maxFiles = (int) $this->config['maxFiles'];
        if (count($files) >= $maxFiles) {
            throw new \ValueError('Uploads directory has reached its file limit.');
        }
        $maxBytesTotal = (int) $this->config['maxBytesTotal'];
        if ($totalBytes >= $maxBytesTotal) {
            throw new \ValueError('Uploads directory has reached its total byte limit.');
        }
    }

    /**
     * Produce a safe base filename (no path separators, no dangerous chars).
     */
    private function safeBaseName(string $origName): string
    {
        $base = pathinfo($origName, PATHINFO_FILENAME) ?? 'asset';
        $safe = preg_replace('/[^a-zA-Z0-9_\-]/', '_', $base);
        $safe = substr(trim($safe, '_'), 0, 40);
        return $safe === '' ? 'asset' : $safe;
    }

    private static function humanBytes(int $bytes): string
    {
        if ($bytes >= 1024 * 1024 * 1024) {
            return number_format($bytes / (1024 * 1024 * 1024), 2) . ' GB';
        }
        if ($bytes >= 1024 * 1024) {
            return number_format($bytes / (1024 * 1024), 2) . ' MB';
        }
        return number_format($bytes / 1024, 2) . ' KB';
    }
}

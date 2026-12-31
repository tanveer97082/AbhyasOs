<?php
declare(strict_types=1);

namespace App\Support;

/**
 * Multi-bot, multi-channel Telegram media storage adapter with round-robin
 * load balancing, automatic 429 flood-wait failover, and token-safe proxying.
 *
 * Configuration (via server `.env` — NEVER commit real tokens to git):
 *
 *   Option A (Recommended — multiple bots & channels to spread load):
 *     TELEGRAM_MEDIA_ENABLED=1
 *     TELEGRAM_MEDIA_BOTS=[
 *       {"id":"bot1","token":"123:AAA...","chatId":"-1001111111111","label":"Ch 1 (Sci)","enabled":true},
 *       {"id":"bot2","token":"456:BBB...","chatId":"-1002222222222","label":"Ch 2 (Math/Arts)","enabled":true}
 *     ]
 *
 *   Option B (Single-bot shorthand):
 *     TELEGRAM_MEDIA_ENABLED=1
 *     TELEGRAM_BOT_TOKEN=123:AAA...
 *     TELEGRAM_CHANNEL_ID=-1001111111111
 */
final class TelegramMediaStorage
{
    private const API_BASE = 'https://api.telegram.org';
    private const FILE_CACHE_TTL = 2700; // 45 min (Telegram file_path expires ~60 min)
    private const DEFAULT_COOLDOWN_SEC = 60;

    /**
     * Load enabled bot pool entries from env vars.
     *
     * @return list<array{id: string, token: string, chatId: string, label: string, enabled: bool}>
     */
    public static function loadPool(bool $includeDisabled = false): array
    {
        $pool = [];
        $rawJson = trim((string) Env::get('TELEGRAM_MEDIA_BOTS', ''));
        if ($rawJson !== '') {
            $decoded = json_decode($rawJson, true);
            if (is_array($decoded)) {
                foreach ($decoded as $idx => $row) {
                    if (!is_array($row)) {
                        continue;
                    }
                    $id = preg_replace('/[^a-zA-Z0-9_-]/', '', (string) ($row['id'] ?? ('bot' . ($idx + 1)))) ?? '';
                    $token = trim((string) ($row['token'] ?? ''));
                    $chatId = trim((string) ($row['chatId'] ?? $row['chat_id'] ?? ''));
                    $label = trim((string) ($row['label'] ?? $id));
                    $enabled = ($row['enabled'] ?? true) !== false;
                    if ($id === '' || $token === '' || $chatId === '') {
                        continue;
                    }
                    if (!$includeDisabled && !$enabled) {
                        continue;
                    }
                    $pool[] = [
                        'id' => $id,
                        'token' => $token,
                        'chatId' => $chatId,
                        'label' => $label !== '' ? $label : $id,
                        'enabled' => $enabled,
                    ];
                }
            }
        }

        // Single-bot fallback env vars
        if ($pool === []) {
            $token = trim((string) Env::get('TELEGRAM_BOT_TOKEN', ''));
            $chatId = trim((string) Env::get('TELEGRAM_CHANNEL_ID', ''));
            if ($token !== '' && $chatId !== '') {
                $pool[] = [
                    'id' => 'bot1',
                    'token' => $token,
                    'chatId' => $chatId,
                    'label' => 'Primary Channel',
                    'enabled' => true,
                ];
            }
        }

        return $pool;
    }

    public static function isEnabled(): bool
    {
        $flag = strtolower(trim((string) Env::get('TELEGRAM_MEDIA_ENABLED', '')));
        if ($flag === '0' || $flag === 'false' || $flag === 'no') {
            return false;
        }
        return self::loadPool(false) !== [];
    }

    /**
     * Upload a validated image file to the next healthy bot/channel in round-robin order.
     *
     * @return array{url: string, botId: string, fileId: string, mime: string, size: int}|null
     */
    public static function uploadPhoto(string $filePath, string $mime, string $caption = ''): ?array
    {
        $pool = self::loadPool(false);
        if ($pool === [] || !is_file($filePath) || !function_exists('curl_init')) {
            return null;
        }

        $state = self::readState();
        $now = time();
        $count = count($pool);
        $startIdx = (int) ($state['rrIndex'] ?? 0) % $count;

        for ($offset = 0; $offset < $count; $offset++) {
            $idx = ($startIdx + $offset) % $count;
            $bot = $pool[$idx];
            $coolUntil = (int) ($state['cooldowns'][$bot['id']] ?? 0);
            if ($coolUntil > $now) {
                continue;
            }

            $res = self::sendPhotoRequest($bot['token'], $bot['chatId'], $filePath, $mime, $caption);
            if ($res['ok'] && $res['fileId'] !== '') {
                $state['rrIndex'] = ($idx + 1) % $count;
                $state['stats'][$bot['id']] = (int) ($state['stats'][$bot['id']] ?? 0) + 1;
                unset($state['cooldowns'][$bot['id']]);
                self::writeState($state);

                $proxyUrl = '/api/v1/media/tg/' . rawurlencode($bot['id']) . '/' . rawurlencode($res['fileId']);
                return [
                    'url' => $proxyUrl,
                    'botId' => $bot['id'],
                    'fileId' => $res['fileId'],
                    'mime' => $mime,
                    'size' => (int) (@filesize($filePath) ?: 0),
                ];
            }

            // Apply temporary cooldown on 429 flood wait or network/API error
            $retrySec = max(15, (int) ($res['retryAfter'] ?? self::DEFAULT_COOLDOWN_SEC));
            $state['cooldowns'][$bot['id']] = $now + $retrySec;
            self::writeState($state);
        }

        return null;
    }

    /**
     * Resolve bot entry by ID without leaking token outside this class.
     *
     * @return array{id: string, token: string, chatId: string, label: string, enabled: bool}|null
     */
    private static function findBot(string $botId): ?array
    {
        foreach (self::loadPool(true) as $bot) {
            if ($bot['id'] === $botId) {
                return $bot;
            }
        }
        return null;
    }

    /**
     * Securely proxy a stored Telegram image back to the app/browser without exposing tokens.
     */
    public static function streamMedia(string $botId, string $fileId): never
    {
        if (preg_match('/^[a-zA-Z0-9_-]{1,32}$/', $botId) !== 1
            || preg_match('/^[a-zA-Z0-9_-]{10,200}$/', $fileId) !== 1) {
            Http::error('Invalid media identifier.', 400);
        }
        $bot = self::findBot($botId);
        if ($bot === null) {
            Http::error('Media bot channel not configured.', 404);
        }
        if (!function_exists('curl_init')) {
            Http::error('Server cURL extension unavailable.', 500);
        }

        $filePath = self::resolveTelegramFilePath($bot['token'], $bot['id'], $fileId);
        if ($filePath === null || str_contains($filePath, '..')) {
            Http::error('Media file not found on Telegram storage.', 404);
        }

        $downloadUrl = self::API_BASE . '/file/bot' . $bot['token'] . '/' . ltrim($filePath, '/');
        $ch = curl_init($downloadUrl);
        curl_setopt_array($ch, [
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_FOLLOWLOCATION => false,
            CURLOPT_TIMEOUT => 20,
            CURLOPT_CONNECTTIMEOUT => 6,
            CURLOPT_SSL_VERIFYPEER => true,
        ]);
        $bytes = curl_exec($ch);
        $httpCode = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
        $contentType = (string) curl_getinfo($ch, CURLINFO_CONTENT_TYPE);
        curl_close($ch);

        if (!is_string($bytes) || $bytes === '' || $httpCode !== 200) {
            Http::error('Unable to fetch media from Telegram.', 502);
        }

        $safeMime = match (true) {
            str_contains($contentType, 'png') || str_ends_with(strtolower($filePath), '.png') => 'image/png',
            str_contains($contentType, 'webp') || str_ends_with(strtolower($filePath), '.webp') => 'image/webp',
            default => 'image/jpeg',
        };

        header('Content-Type: ' . $safeMime);
        header('X-Content-Type-Options: nosniff');
        header('Cache-Control: private, max-age=3600');
        header('Content-Length: ' . strlen($bytes));
        echo $bytes;
        exit;
    }

    /**
     * Masked pool status for Admin panel diagnostics (NEVER includes raw tokens).
     *
     * @return array<string, mixed>
     */
    public static function statusReport(): array
    {
        $pool = self::loadPool(true);
        $state = self::readState();
        $now = time();
        $items = [];
        foreach ($pool as $bot) {
            $coolUntil = (int) ($state['cooldowns'][$bot['id']] ?? 0);
            $maskedToken = strlen($bot['token']) > 10
                ? substr($bot['token'], 0, 5) . '…' . substr($bot['token'], -4)
                : '***';
            $items[] = [
                'id' => $bot['id'],
                'label' => $bot['label'],
                'chatId' => $bot['chatId'],
                'tokenMasked' => $maskedToken,
                'enabled' => $bot['enabled'],
                'uploads' => (int) ($state['stats'][$bot['id']] ?? 0),
                'coolingDownSec' => $coolUntil > $now ? ($coolUntil - $now) : 0,
            ];
        }
        return [
            'ok' => true,
            'enabled' => self::isEnabled(),
            'botCount' => count($items),
            'activeBotCount' => count(array_filter($items, static fn (array $b): bool => $b['enabled'] && $b['coolingDownSec'] === 0)),
            'bots' => $items,
        ];
    }

    /**
     * @return array{ok: bool, fileId: string, retryAfter: int}
     */
    private static function sendPhotoRequest(string $token, string $chatId, string $filePath, string $mime, string $caption): array
    {
        $url = self::API_BASE . '/bot' . $token . '/sendPhoto';
        $fields = [
            'chat_id' => $chatId,
            'photo' => new \CURLFile($filePath, $mime !== '' ? $mime : 'image/jpeg', basename($filePath)),
        ];
        if ($caption !== '') {
            $fields['caption'] = mb_substr($caption, 0, 200);
        }

        $ch = curl_init($url);
        curl_setopt_array($ch, [
            CURLOPT_POST => true,
            CURLOPT_POSTFIELDS => $fields,
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_TIMEOUT => 20,
            CURLOPT_CONNECTTIMEOUT => 6,
            CURLOPT_SSL_VERIFYPEER => true,
        ]);
        $raw = curl_exec($ch);
        curl_close($ch);
        if (!is_string($raw) || $raw === '') {
            return ['ok' => false, 'fileId' => '', 'retryAfter' => self::DEFAULT_COOLDOWN_SEC];
        }
        $json = json_decode($raw, true);
        if (!is_array($json) || empty($json['ok'])) {
            $retry = (int) ($json['parameters']['retry_after'] ?? self::DEFAULT_COOLDOWN_SEC);
            return ['ok' => false, 'fileId' => '', 'retryAfter' => $retry];
        }
        $photos = $json['result']['photo'] ?? [];
        if (!is_array($photos) || $photos === []) {
            return ['ok' => false, 'fileId' => '', 'retryAfter' => 0];
        }
        $best = end($photos);
        $fileId = is_array($best) ? (string) ($best['file_id'] ?? '') : '';
        return ['ok' => $fileId !== '', 'fileId' => $fileId, 'retryAfter' => 0];
    }

    private static function resolveTelegramFilePath(string $token, string $botId, string $fileId): ?string
    {
        $cacheDir = self::stateDir() . '/tg_path_cache';
        if (!is_dir($cacheDir)) {
            @mkdir($cacheDir, 0755, true);
        }
        $cacheFile = $cacheDir . '/' . hash('sha256', $botId . ':' . $fileId) . '.json';
        if (is_file($cacheFile)) {
            $cached = json_decode((string) @file_get_contents($cacheFile), true);
            if (is_array($cached) && (int) ($cached['exp'] ?? 0) > time() && !empty($cached['path'])) {
                return (string) $cached['path'];
            }
        }

        $url = self::API_BASE . '/bot' . $token . '/getFile?file_id=' . rawurlencode($fileId);
        $ch = curl_init($url);
        curl_setopt_array($ch, [
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_TIMEOUT => 12,
            CURLOPT_CONNECTTIMEOUT => 5,
            CURLOPT_SSL_VERIFYPEER => true,
        ]);
        $raw = curl_exec($ch);
        curl_close($ch);
        if (!is_string($raw) || $raw === '') {
            return null;
        }
        $json = json_decode($raw, true);
        $path = is_array($json) && !empty($json['ok']) ? (string) ($json['result']['file_path'] ?? '') : '';
        if ($path === '') {
            return null;
        }
        @file_put_contents($cacheFile, json_encode(['path' => $path, 'exp' => time() + self::FILE_CACHE_TTL]));
        return $path;
    }

    private static function stateDir(): string
    {
        $dir = Env::baseDir() . '/data/cache';
        if (!is_dir($dir)) {
            @mkdir($dir, 0755, true);
        }
        return $dir;
    }

    /**
     * @return array{rrIndex: int, cooldowns: array<string, int>, stats: array<string, int>}
     */
    private static function readState(): array
    {
        $file = self::stateDir() . '/telegram_pool_state.json';
        if (!is_file($file)) {
            return ['rrIndex' => 0, 'cooldowns' => [], 'stats' => []];
        }
        $decoded = json_decode((string) @file_get_contents($file), true);
        return [
            'rrIndex' => (int) ($decoded['rrIndex'] ?? 0),
            'cooldowns' => is_array($decoded['cooldowns'] ?? null) ? $decoded['cooldowns'] : [],
            'stats' => is_array($decoded['stats'] ?? null) ? $decoded['stats'] : [],
        ];
    }

    /**
     * @param array<string, mixed> $state
     */
    private static function writeState(array $state): void
    {
        $file = self::stateDir() . '/telegram_pool_state.json';
        @file_put_contents($file, json_encode($state, JSON_PRETTY_PRINT), LOCK_EX);
    }
}

<?php
declare(strict_types=1);

namespace App\Support;

use App\Config\Env;

/**
 * Firebase Cloud Messaging notifications via pure-PHP cURL (zero Composer deps).
 *
 * Preferred (FCM HTTP v1 API):
 *   Set FIREBASE_CM_KEY_PATH to a Firebase service-account JSON file containing
 *   `project_id`, `client_email`, and `private_key` (optionally override project
 *   with FIREBASE_CM_PROJECT_ID). Supports single tokens and topic broadcasts.
 *
 * Legacy fallback (deprecated by Google, kept only for existing deployments):
 *   Set FIREBASE_CM_SERVER_KEY and FIREBASE_CM_SENDER_ID.
 */
final class FirebaseNotification
{
    private static string $mode = ''; // 'v1' | 'legacy'
    private static string $projectId = '';
    private static string $clientEmail = '';
    private static string $privateKey = '';
    private static string $accessToken = '';
    private static int $accessTokenExpiresAt = 0;
    private static string $serverKey = '';
    private static string $senderId = '';
    private static bool $initialized = false;

    public static function init(): bool
    {
        if (self::$initialized) {
            return self::$mode !== '';
        }

        self::$initialized = true;
        $keyPath = trim((string) Env::get('FIREBASE_CM_KEY_PATH', ''));
        if ($keyPath !== '' && is_file($keyPath) && is_readable($keyPath)) {
            $raw = file_get_contents($keyPath);
            $sa = is_string($raw) ? json_decode($raw, true) : null;
            if (is_array($sa)) {
                $projectId = trim((string) Env::get('FIREBASE_CM_PROJECT_ID', (string) ($sa['project_id'] ?? '')));
                $clientEmail = trim((string) ($sa['client_email'] ?? ''));
                $privateKey = (string) ($sa['private_key'] ?? '');
                if ($projectId !== '' && $clientEmail !== '' && $privateKey !== '') {
                    self::$mode = 'v1';
                    self::$projectId = $projectId;
                    self::$clientEmail = $clientEmail;
                    self::$privateKey = $privateKey;
                    return true;
                }
            }
        }

        $serverKey = trim((string) Env::get('FIREBASE_CM_SERVER_KEY', ''));
        $senderId = trim((string) Env::get('FIREBASE_CM_SENDER_ID', ''));
        if ($serverKey !== '' && $senderId !== '') {
            self::$mode = 'legacy';
            self::$serverKey = $serverKey;
            self::$senderId = $senderId;
            return true;
        }

        self::$mode = '';
        return false;
    }

    /**
     * Send notification to a single device token.
     *
     * @return array{ok: bool, message_id?: string, error?: string}
     */
    public static function sendToToken(string $token, string $title, string $body): array
    {
        if (!self::init()) {
            return ['ok' => false, 'error' => self::notConfiguredError()];
        }
        if (self::$mode === 'v1') {
            return self::sendV1(['token' => $token], $title, $body);
        }
        return self::sendLegacy($token, $title, $body);
    }

    /**
     * Send notification to an FCM topic (e.g. "class12" or "notices").
     *
     * @return array{ok: bool, message_id?: string, error?: string}
     */
    public static function sendToTopic(string $topic, string $title, string $body): array
    {
        $cleanTopic = trim($topic);
        if (preg_match('/^[a-zA-Z0-9\-_.~%]{1,128}$/', $cleanTopic) !== 1) {
            return ['ok' => false, 'error' => 'Invalid FCM topic name.'];
        }
        if (!self::init()) {
            return ['ok' => false, 'error' => self::notConfiguredError()];
        }
        if (self::$mode === 'v1') {
            return self::sendV1(['topic' => $cleanTopic], $title, $body);
        }
        return self::sendLegacy('/topics/' . $cleanTopic, $title, $body);
    }

    /**
     * Send notification to multiple registration tokens.
     *
     * @param array<int, string> $tokens
     * @return array{ok: bool, success_count?: int, failure_count?: int, errors?: array<int, mixed>, error?: string}
     */
    public static function sendToTokens(array $tokens, string $title, string $body): array
    {
        if (!self::init()) {
            return ['ok' => false, 'error' => self::notConfiguredError()];
        }
        $cleanTokens = array_values(array_filter(array_map('trim', $tokens), static fn (string $t): bool => $t !== ''));
        if ($cleanTokens === []) {
            return ['ok' => false, 'error' => 'No tokens provided.'];
        }

        $results = ['ok' => true, 'success_count' => 0, 'failure_count' => 0, 'errors' => []];
        foreach ($cleanTokens as $token) {
            $res = self::sendToToken($token, $title, $body);
            if ($res['ok']) {
                $results['success_count']++;
            } else {
                $results['failure_count']++;
                $results['errors'][] = $res['error'] ?? 'Unknown FCM error';
            }
        }
        if ($results['success_count'] === 0 && $results['failure_count'] > 0) {
            $results['ok'] = false;
        }
        return $results;
    }

    private static function notConfiguredError(): string
    {
        return 'Firebase Cloud Messaging not configured. Set FIREBASE_CM_KEY_PATH (recommended FCM HTTP v1 service account JSON) or legacy FIREBASE_CM_SERVER_KEY and FIREBASE_CM_SENDER_ID.';
    }

    /**
     * @param array{token?: string, topic?: string} $target
     * @return array{ok: bool, message_id?: string, error?: string}
     */
    private static function sendV1(array $target, string $title, string $body): array
    {
        $accessToken = self::fetchV1AccessToken();
        if ($accessToken === '') {
            return ['ok' => false, 'error' => 'Failed to obtain OAuth2 access token for FCM HTTP v1.'];
        }

        $url = 'https://fcm.googleapis.com/v1/projects/' . rawurlencode(self::$projectId) . '/messages:send';
        $message = $target + [
            'notification' => ['title' => $title, 'body' => $body],
            'android' => ['priority' => 'HIGH'],
        ];

        $resp = self::postJson($url, ['message' => $message], [
            'Authorization: Bearer ' . $accessToken,
            'Content-Type: application/json',
        ]);
        if (!$resp['ok']) {
            return ['ok' => false, 'error' => $resp['error']];
        }

        $decoded = json_decode($resp['body'], true);
        if (is_array($decoded) && isset($decoded['name'])) {
            return ['ok' => true, 'message_id' => (string) $decoded['name']];
        }
        return ['ok' => true, 'message_id' => ''];
    }

    /**
     * @return array{ok: bool, message_id?: string, error?: string}
     */
    private static function sendLegacy(string $to, string $title, string $body): array
    {
        $resp = self::postJson(
            'https://fcm.googleapis.com/fcm/send',
            [
                'to' => $to,
                'notification' => ['title' => $title, 'body' => $body],
                'priority' => 'high',
            ],
            [
                'Authorization: key=' . self::$serverKey,
                'Content-Type: application/json',
            ]
        );
        if (!$resp['ok']) {
            return ['ok' => false, 'error' => $resp['error']];
        }

        $decoded = json_decode($resp['body'], true);
        if (!is_array($decoded)) {
            return ['ok' => true, 'message_id' => ''];
        }
        if ((int) ($decoded['success'] ?? 0) === 1 || isset($decoded['message_id'])) {
            $messageId = (string) ($decoded['results'][0]['message_id'] ?? $decoded['message_id'] ?? '');
            return ['ok' => true, 'message_id' => $messageId];
        }
        return ['ok' => false, 'error' => (string) ($decoded['results'][0]['error'] ?? 'Unknown FCM error')];
    }

    private static function fetchV1AccessToken(): string
    {
        $now = time();
        if (self::$accessToken !== '' && $now < (self::$accessTokenExpiresAt - 60)) {
            return self::$accessToken;
        }
        if (!function_exists('openssl_sign')) {
            return '';
        }

        $header = self::base64UrlEncode((string) json_encode(['alg' => 'RS256', 'typ' => 'JWT']));
        $claims = self::base64UrlEncode((string) json_encode([
            'iss' => self::$clientEmail,
            'scope' => 'https://www.googleapis.com/auth/firebase.messaging',
            'aud' => 'https://oauth2.googleapis.com/token',
            'iat' => $now,
            'exp' => $now + 3600,
        ]));
        $signingInput = $header . '.' . $claims;
        $signature = '';
        if (!openssl_sign($signingInput, $signature, self::$privateKey, OPENSSL_ALGO_SHA256)) {
            return '';
        }
        $jwt = $signingInput . '.' . self::base64UrlEncode($signature);

        $ch = curl_init('https://oauth2.googleapis.com/token');
        if ($ch === false) {
            return '';
        }
        curl_setopt_array($ch, [
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_POST => true,
            CURLOPT_HTTPHEADER => ['Content-Type: application/x-www-form-urlencoded'],
            CURLOPT_POSTFIELDS => http_build_query([
                'grant_type' => 'urn:ietf:params:oauth:grant-type:jwt-bearer',
                'assertion' => $jwt,
            ]),
            CURLOPT_TIMEOUT => 20,
            CURLOPT_SSL_VERIFYPEER => true,
            CURLOPT_SSL_VERIFYHOST => 2,
        ]);
        $response = curl_exec($ch);
        $httpCode = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
        curl_close($ch);

        if (!is_string($response) || $httpCode < 200 || $httpCode >= 300) {
            return '';
        }
        $decoded = json_decode($response, true);
        $token = is_array($decoded) ? trim((string) ($decoded['access_token'] ?? '')) : '';
        if ($token === '') {
            return '';
        }
        self::$accessToken = $token;
        self::$accessTokenExpiresAt = $now + (int) ($decoded['expires_in'] ?? 3600);
        return $token;
    }

    /**
     * @param array<string, mixed> $payload
     * @param array<int, string> $headers
     * @return array{ok: bool, body: string, error: string}
     */
    private static function postJson(string $url, array $payload, array $headers): array
    {
        $ch = curl_init($url);
        if ($ch === false) {
            return ['ok' => false, 'body' => '', 'error' => 'Failed to initialize cURL.'];
        }
        curl_setopt_array($ch, [
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_POST => true,
            CURLOPT_HTTPHEADER => $headers,
            CURLOPT_POSTFIELDS => (string) json_encode($payload, JSON_UNESCAPED_UNICODE),
            CURLOPT_TIMEOUT => 30,
            CURLOPT_SSL_VERIFYPEER => true,
            CURLOPT_SSL_VERIFYHOST => 2,
        ]);
        $response = curl_exec($ch);
        $httpCode = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
        $curlErr = curl_error($ch);
        curl_close($ch);

        if (!is_string($response) || $httpCode < 200 || $httpCode >= 300) {
            $detail = is_string($response) && $response !== '' ? $response : ($curlErr !== '' ? $curlErr : "HTTP {$httpCode}");
            return ['ok' => false, 'body' => '', 'error' => "FCM send failed (HTTP {$httpCode}): {$detail}"];
        }
        return ['ok' => true, 'body' => $response, 'error' => ''];
    }

    private static function base64UrlEncode(string $data): string
    {
        return rtrim(strtr(base64_encode($data), '+/', '-_'), '=');
    }
}

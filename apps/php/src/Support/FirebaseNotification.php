<?php
declare(strict_types=1);

namespace App\Support;

/**
 * Firebase Cloud Messaging notifications via REST API.
 * No composer required - uses Firebase Cloud Messaging HTTP v1 API.
 *
 * Setup:
 * 1. Go to Firebase Console → Project Settings → Service Accounts
 * 2. Click "Generate new private key" → download JSON
 * 3. Place key file and set FIREBASE_CM_KEY_PATH env var
 * 4. Set FIREBASE_CM_SENDER_ID from Project Settings → Cloud Messaging
 */
final class FirebaseNotification
{
    private static string $serverKey = '';
    private static string $senderId = '';
    private static bool $initialized = false;

    public static function init(): bool
    {
        if ($initialized) {
            return true;
        }
        $serverKey = trim((string) Env::get('FIREBASE_CM_SERVER_KEY', ''));
        $senderId = trim((string) Env::get('FIREBASE_CM_SENDER_ID', ''));

        if ($serverKey === '' || $senderId === '') {
            $initialized = false;
            return false;
        }

        self::$serverKey = $serverKey;
        self::$senderId = $senderId;
        $initialized = true;
        return true;
    }

    /**
     * Send notification to a single device token.
     *
     * @param string $token Firebase Cloud Messaging registration token
     * @param string $title Notification title
     * @param string $body Notification body
     * @return array{ok: bool, message_id?: string, error?: string}
     */
    public static function sendToToken(string $token, string $title, string $body): array
    {
        if (!self::init()) {
            return ['ok' => false, 'error' => 'Firebase Cloud Messaging not configured. Set FIREBASE_CM_SERVER_KEY and FIREBASE_CM_SENDER_ID.'];
        }

        $url = 'https://fcm.googleapis.com/fcm/send';

        $headers = [
            'Authorization: key=' . self::$serverKey,
            'Content-Type: application/json',
        ];

        $payload = [
            'to' => $token,
            'notification' => [
                'title' => $title,
                'body' => $body,
            ],
            // Priority for immediate delivery
            'priority' => 'high',
        ];

        $ch = curl_init();
        if ($ch === false) {
            return ['ok' => false, 'error' => 'Failed to initialize cURL.'];
        }

        curl_setopt_array($ch, [
            CURLOPT_URL => $url,
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_POST => true,
            CURLOPT_HTTPHEADER => $headers,
            CURLOPT_POSTFIELDS => json_encode($payload, JSON_UNESCAPED_UNICODE),
            CURLOPT_TIMEOUT => 30,
            CURLOPT_SSL_VERIFYPEER => true,
            CURLOPT_SSL_VERIFYHOST => 2,
        ]);

        $response = curl_exec($ch);
        $httpCode = curl_getinfo($ch, CURLINFO_HTTP_CODE);
        curl_close($ch);

        if ($response === false || $httpCode >= 400) {
            $errorMsg = $response ?? "HTTP {$httpCode}";
            return ['ok' => false, 'error' => "FCM send failed: {$errorMsg}"];
        }

        $decoded = json_decode($response, true);
        if ($decoded === null) {
            return ['ok' => true, 'message' => 'Sent (no JSON response)'];
        }

        if (isset($decoded['success']) && $decoded['success'] == 1) {
            $messageId = $decoded['results'][0]['message_id'] ?? '';
            return ['ok' => true, 'message_id' => $messageId];
        }

        // FCM error response
        $error = $decoded['results'][0]['error'] ?? 'Unknown FCM error';
        return ['ok' => false, 'error' => $error];
    }

    /**
     * Send notification to multiple tokens (topic/device group).
     *
     * @param array<string> $tokens Firebase registration tokens
     * @param string $title Notification title
     * @param string $body Notification body
     * @return array{ok: bool, success_count?: int, failure_count?: int, errors?: array}
     */
    public static function sendToTokens(array $tokens, string $title, string $body): array
    {
        if (!self::init()) {
            return ['ok' => false, 'error' => 'Firebase Cloud Messaging not configured.'];
        }

        if (empty($tokens)) {
            return ['ok' => false, 'error' => 'No tokens provided.'];
        }

        $url = 'https://fcm.googleapis.com/fcm/send';

        $headers = [
            'Authorization: key=' . self::$serverKey,
            'Content-Type: application/json',
        ];

        // FCM supports up to 1000 tokens per request
        $chunkSize = 1000;
        $results = ['ok' => true, 'success_count' => 0, 'failure_count' => 0, 'errors' => []];

        foreach (array_chunk($tokens, $chunkSize) as $chunk) {
            $payload = [
                'to' => null, // For topic/device group, use condition instead
                'notification' => [
                    'title' => $title,
                    'body' => $body,
                ],
                'priority' => 'high',
            ];

            // For device group, use "condition" field
            // For individual tokens, we'd use multicast
            // Here we'll do individual sends for simplicity
            foreach ($chunk as $token) {
                $singlePayload = [
                    'to' => $token,
                    'notification' => [
                        'title' => $title,
                        'body' => $body,
                    ],
                    'priority' => 'high',
                ];

                $ch = curl_init($url);
                curl_setopt_array($ch, [
                    CURLOPT_RETURNTRANSFER => true,
                    CURLOPT_POST => true,
                    CURLOPT_HTTPHEADER => $headers,
                    CURLOPT_POSTFIELDS => json_encode($singlePayload, JSON_UNESCAPED_UNICODE),
                    CURLOPT_TIMEOUT => 30,
                    CURLOPT_SSL_VERIFYPEER => true,
                    CURLOPT_SSL_VERIFYHOST => 2,
                ]);
                $response = curl_exec($ch);
                $httpCode = curl_getinfo($ch, CURLINFO_HTTP_CODE);
                curl_close($ch);

                if ($response === false || $httpCode >= 400) {
                    $results['failure_count']++;
                    $results['errors'][] = "Token: {$token} - HTTP {$httpCode}";
                    continue;
                }

                $decoded = json_decode($response, true);
                if ($decoded !== null && isset($decoded['success']) && $decoded['success'] == 1) {
                    $results['success_count']++;
                } else {
                    $results['failure_count']++;
                    $results['errors'][] = $decoded ?? "HTTP {$httpCode}";
                }
            }
        }

        return $results;
    }
}

<?php
declare(strict_types=1);

namespace App\Controllers;

use App\Config\Database;
use App\Config\Env;
use App\Middleware\AuthMiddleware;
use App\Middleware\RateLimitMiddleware;
use App\Middleware\RoleMiddleware;
use App\Support\FirebaseNotification;
use App\Support\Http;

/**
 * Firebase Cloud Messaging controller for admin panel notifications.
 *
 * Endpoints:
 *   POST /api/fcm/send           — send notification to specific token(s)
 *   POST /api/fcm/subscribe      — subscribe user to topic (client-side usually)
 *   POST /api/fcm/unsubscribe    — unsubscribe user from topic
 */
final class FirebaseController
{
    public function send(): never
    {
        RoleMiddleware::requireCan('settings.save');
        RateLimitMiddleware::check('fcm_send', 20);
        $body = Http::jsonBody();

        $token = trim((string) ($body['token'] ?? ''));
        $topic = trim((string) ($body['topic'] ?? ''));
        $title = trim((string) ($body['title'] ?? ''));
        $bodyMsg = trim((string) ($body['body'] ?? ''));

        if ($title === '') {
            Http::error('Title is required.', 422);
        }
        if ($bodyMsg === '') {
            Http::error('Body is required.', 422);
        }
        if ($token === '' && $topic === '') {
            Http::error('Either an FCM device token or a topic is required.', 422);
        }

        if ($topic !== '' && $token === '') {
            $result = FirebaseNotification::sendToTopic($topic, $title, $bodyMsg);
        } else {
            $result = FirebaseNotification::sendToToken($token, $title, $bodyMsg);
        }

        if ($result['ok'] === false) {
            Http::error($result['error'] ?? 'Failed to send FCM notification.', 502);
        }

        Http::json(['ok' => true, 'message_id' => $result['message_id'] ?? '', 'message' => 'Notification sent.']);
    }

    public function subscribe(): never
    {
        // Note: FCM topic subscription is typically done client-side
        // using the JS SDK: Messaging.subscribeToTopic(topic)
        // This endpoint is kept for completeness and server-side control
        AuthMiddleware::requireUser();
        $body = Http::jsonBody();

        $topic = trim((string) ($body['topic'] ?? ''));
        if ($topic === '') {
            Http::error('Topic is required.', 422);
        }

        // FCM topic subscription is normally client-side via JS SDK
        // Server can only validate/user-track
        Http::json(['ok' => true, 'message' => 'Subscribing to topic "' . $topic . '" is typically done client-side via Firebase JS SDK.']);
    }

    public function unsubscribe(): never
    {
        // Similar to subscribe - client-side via JS SDK
        AuthMiddleware::requireUser();
        $body = Http::jsonBody();

        $topic = trim((string) ($body['topic'] ?? ''));
        if ($topic === '') {
            Http::error('Topic is required.', 422);
        }

        Http::json(['ok' => true, 'message' => 'Unsubscribing from topic "' . $topic . '" is typically done client-side via Firebase JS SDK.']);
    }
}

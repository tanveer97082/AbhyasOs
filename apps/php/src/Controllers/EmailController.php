<?php
declare(strict_types=1);

namespace App\Controllers;

use App\Config\Database;
use App\Config\Env;
use App\Middleware\AuthMiddleware;
use App\Middleware\RateLimitMiddleware;
use App\Middleware\RoleMiddleware;
use App\Support\Email;
use App\Support\Http;

/**
 * Email controller for the PHP portal.
 *
 * Endpoints:
 *   POST /api/email/send           — send a custom email (auth required)
 *   POST /api/email/contact        — send contact/support email (public, rate-limited)
 *   POST /api/email/password-reset — send password reset email (public, rate-limited)
 *   POST /api/email/welcome        — send welcome email (auth required)
 *   GET  /api/email/status         — email service status (public)
 *   GET  /api/email/settings       — email settings (admin)
 *   POST /api/email/settings       — save email settings (admin)
 */
final class EmailController
{
    public function status(): never
    {
        Http::json([
            'ok' => true,
            'email' => [
                'enabled' => Email::isEnabled(),
                'from' => Email::senderAddress(),
                'from_name' => Env::get('EMAIL_FROM_NAME', 'AbhyasOS'),
                'admin_notify' => Email::adminNotifyAddress() ?? null,
                'subject_prefix' => Env::get('EMAIL_SUBJECT_PREFIX', '[AbhyasOS]'),
            ],
        ]);
    }

    public function send(): never
    {
        AuthMiddleware::requireUser();
        RateLimitMiddleware::check('email_send', 10);
        $body = Http::jsonBody();

        $to = strtolower(trim((string) ($body['to'] ?? '')));
        $toName = trim((string) ($body['to_name'] ?? ''));
        $subject = trim((string) ($body['subject'] ?? ''));
        $message = (string) ($body['message'] ?? '');
        $isHtml = !empty($body['html']);

        if ($to === '' || !filter_var($to, FILTER_VALIDATE_EMAIL)) {
            Http::error('Invalid recipient email address.', 422);
        }
        if ($subject === '') {
            Http::error('Subject is required.', 422);
        }
        if ($message === '') {
            Http::error('Message is required.', 422);
        }

        $user = AuthMiddleware::optionalUser();
        $result = Email::send([
            'to' => $to,
            'to_name' => $toName,
            'subject' => $subject,
            'body' => $message,
            'html' => $isHtml,
            'headers' => [
                'X-AbhyasOS-Sent-By' => $user ? (string) $user['id'] : 'guest',
            ],
        ]);

        if ($result['ok'] === false) {
            Http::error($result['error'] ?? 'Failed to send email.', 502);
        }

        Http::json(['ok' => true, 'message' => 'Email sent.']);
    }

    public function contact(): never
    {
        RateLimitMiddleware::check('email_contact', 5);
        $body = Http::jsonBody();

        $name = trim((string) ($body['name'] ?? ''));
        $email = strtolower(trim((string) ($body['email'] ?? '')));
        $message = trim((string) ($body['message'] ?? ''));

        if ($name === '') {
            Http::error('Name is required.', 422);
        }
        if ($email === '' || !filter_var($email, FILTER_VALIDATE_EMAIL)) {
            Http::error('Please enter a valid email address.', 422);
        }
        if ($message === '') {
            Http::error('Message is required.', 422);
        }

        $admin = Email::adminNotifyAddress();
        $result = Email::sendTemplated('contact', [
            'to' => $admin ?? $email,
            'to_name' => 'Admin',
            'name' => $name,
            'user_email' => $email,
            'message' => $message,
        ]);

        if ($result['ok'] === false) {
            Http::error($result['error'] ?? 'Failed to send contact email.', 502);
        }

        Http::json(['ok' => true, 'message' => 'Your message has been sent.']);
    }

    public function passwordReset(): never
    {
        RateLimitMiddleware::check('email_password_reset', 5);
        $body = Http::jsonBody();

        $email = strtolower(trim((string) ($body['email'] ?? '')));

        if ($email === '' || !filter_var($email, FILTER_VALIDATE_EMAIL)) {
            Http::error('Please enter a valid email address.', 422);
        }

        $pdo = Database::pdo();
        $stmt = $pdo->prepare('SELECT id, name FROM users WHERE email = :email LIMIT 1');
        $stmt->execute([':email' => $email]);
        $user = $stmt->fetch();
        if (!is_array($user)) {
            // Don't reveal whether the email exists
            Http::json(['ok' => true, 'message' => 'If an account exists for this email, a password reset email has been sent.']);
        }

        $token = bin2hex(random_bytes(24));
        $expires = gmdate('Y-m-d H:i:s', time() + 1800); // 30 minutes (UTC)
        $pdo->prepare('UPDATE users SET reset_token = :tok, reset_expires = :exp WHERE id = :uid')
            ->execute([':tok' => $token, ':exp' => $expires, ':uid' => (int) $user['id']]);

        $base = Env::get('APP_URL', '');
        if ($base === '') {
            $scheme = (isset($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') ? 'https://' : 'http://';
            $base = $scheme . $_SERVER['HTTP_HOST'];
        }
        $resetLink = $base . '/settings?reset=' . $token;

        $result = Email::sendTemplated('password_reset', [
            'to' => $email,
            'to_name' => trim((string) ($user['name'] ?? '')),
            'reset_link' => $resetLink,
            'reset_token' => $token,
        ]);

        $payload = [
            'ok' => true,
            'message' => 'If an account exists for this email, a password reset email has been sent.',
        ];
        if (
            strtolower(Env::get('APP_ENV', 'production')) === 'local'
            && Env::get('PASSWORD_RESET_DEV_RETURN_TOKEN', '0') === '1'
        ) {
            $payload['dev_reset_token'] = $token;
            $payload['dev_reset_link'] = $resetLink;
        }
        Http::json($payload);
    }

    public function welcome(): never
    {
        $user = AuthMiddleware::requireUser();
        RateLimitMiddleware::check('email_welcome', 5);
        $body = Http::jsonBody();

        $to = strtolower(trim((string) ($body['to'] ?? $user['email'] ?? '')));
        $toName = trim((string) ($body['to_name'] ?? $user['name'] ?? ''));

        if ($to === '' || !filter_var($to, FILTER_VALIDATE_EMAIL)) {
            Http::error('Invalid recipient email address.', 422);
        }

        $result = Email::sendTemplated('welcome', [
            'to' => $to,
            'to_name' => $toName,
            'name' => $toName,
        ]);

        if ($result['ok'] === false) {
            Http::error($result['error'] ?? 'Failed to send welcome email.', 502);
        }

        Http::json(['ok' => true, 'message' => 'Welcome email sent.']);
    }

    public function settings(): never
    {
        $actor = AuthMiddleware::requireUser();
        if (!in_array($actor['role'] ?? 'student', ['super_admin', 'admin'], true)) {
            Http::error('Admin access required.', 403);
        }

        $pdo = Database::pdo();
        $rows = $pdo->query('SELECT setting_key, setting_value FROM site_settings')->fetchAll();
        $map = [];
        foreach ($rows as $r) {
            $k = (string) $r['setting_key'];
            if (in_array($k, ['EMAIL_FROM', 'EMAIL_FROM_NAME', 'EMAIL_ADMIN_NOTIFY', 'EMAIL_SUBJECT_PREFIX'], true)) {
                $map[$k] = (string) $r['setting_value'];
            }
        }

        Http::json([
            'ok' => true,
            'settings' => [
                'EMAIL_FROM' => $map['EMAIL_FROM'] ?? '',
                'EMAIL_FROM_NAME' => $map['EMAIL_FROM_NAME'] ?? 'AbhyasOS',
                'EMAIL_ADMIN_NOTIFY' => $map['EMAIL_ADMIN_NOTIFY'] ?? '',
                'EMAIL_SUBJECT_PREFIX' => $map['EMAIL_SUBJECT_PREFIX'] ?? '[AbhyasOS]',
            ],
        ]);
    }

    public function saveSettings(): never
    {
        $actor = AuthMiddleware::requireUser();
        if (!in_array($actor['role'] ?? 'student', ['super_admin', 'admin'], true)) {
            Http::error('Admin access required.', 403);
        }
        RoleMiddleware::requireReauth();

        $body = Http::jsonBody();
        $incoming = is_array($body['settings'] ?? null) ? $body['settings'] : $body;

        $allowed = [
            'EMAIL_FROM' => 'string',
            'EMAIL_FROM_NAME' => 'string',
            'EMAIL_ADMIN_NOTIFY' => 'string',
            'EMAIL_SUBJECT_PREFIX' => 'string',
        ];

        $pdo = Database::pdo();
        $isMysql = Database::driver() === 'mysql';
        $sql = $isMysql
            ? 'INSERT INTO site_settings (setting_key, setting_value, updated_by)
               VALUES (:k, :v, :uid)
               ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value), updated_by = VALUES(updated_by)'
            : 'INSERT INTO site_settings (setting_key, setting_value, updated_by, updated_at)
               VALUES (:k, :v, :uid, datetime(\'now\'))
               ON CONFLICT(setting_key) DO UPDATE SET setting_value = excluded.setting_value, updated_by = excluded.updated_by, updated_at = datetime(\'now\')';

        $stmt = $pdo->prepare($sql);
        $saved = [];
        foreach ($incoming as $k => $v) {
            if (!is_string($k) || !array_key_exists($k, $allowed)) {
                continue;
            }
            $raw = is_bool($v) ? ($v ? '1' : '0') : (string) $v;
            $val = substr(trim($raw), 0, 500);

            if ($k === 'EMAIL_FROM' && $val !== '' && filter_var($val, FILTER_VALIDATE_EMAIL) === false) {
                Http::error('EMAIL_FROM must be a valid email address.', 422);
            }
            if ($k === 'EMAIL_ADMIN_NOTIFY' && $val !== '' && filter_var($val, FILTER_VALIDATE_EMAIL) === false) {
                Http::error('EMAIL_ADMIN_NOTIFY must be a valid email address.', 422);
            }

            $stmt->execute([':k' => $k, ':v' => $val, ':uid' => (int) $actor['id']]);
            $saved[$k] = $val;
        }

        Http::json(['ok' => true, 'saved' => $saved]);
    }
}

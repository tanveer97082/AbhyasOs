<?php
declare(strict_types=1);

namespace App\Support;

use App\Config\Database;
use App\Config\Env;

/**
 * Zero-dependency email support for the PHP portal.
 *
 * Uses PHP's built-in mail() function (no external SMTP provider, no domain
 * email setup required). Works on any host where PHP mail() / sendmail is
 * configured; falls back gracefully when mail() is unavailable.
 *
 * Sender address / name come from DB site_settings (admin-configurable via
 * /api/email/settings) with .env EMAIL_FROM / EMAIL_FROM_NAME as fallback.
 */
final class Email
{
    private const ALLOWED_TYPES = [
        'password_reset',
        'contact',
        'welcome',
    ];

    /**
     * Send an email using PHP mail() with safe headers.
     *
     * @param array{to: string, to_name?: string, subject: string, body: string, html?: bool, headers?: array<string,string>} $message
     * @return array{ok: bool, error?: string}
     */
    public static function send(array $message): array
    {
        $to = trim((string) ($message['to'] ?? ''));
        $toName = trim((string) ($message['to_name'] ?? ''));
        $subject = trim((string) ($message['subject'] ?? ''));
        $body = (string) ($message['body'] ?? '');
        $isHtml = !empty($message['html']);
        $extraHeaders = is_array($message['headers'] ?? null) ? $message['headers'] : [];

        if ($to === '' || !filter_var($to, FILTER_VALIDATE_EMAIL)) {
            return ['ok' => false, 'error' => 'Invalid recipient email address.'];
        }
        if ($subject === '') {
            return ['ok' => false, 'error' => 'Email subject is required.'];
        }

        $from = self::senderAddress();
        $fromName = self::fromName();
        $prefix = self::subjectPrefix();
        if ($prefix !== '' && !str_starts_with($subject, $prefix)) {
            $subject = $prefix . ' ' . $subject;
        }

        $headers = [];
        $headers[] = 'From: ' . self::formatAddress($fromName, $from);
        $headers[] = 'Reply-To: ' . $from;
        $headers[] = 'X-Mailer: AbhyasOS';
        if ($isHtml) {
            $headers[] = 'MIME-Version: 1.0';
            $headers[] = 'Content-Type: text/html; charset=UTF-8';
        } else {
            $headers[] = 'Content-Type: text/plain; charset=UTF-8';
        }
        foreach ($extraHeaders as $k => $v) {
            $k = trim((string) $k);
            $v = trim((string) $v);
            if ($k !== '' && $v !== '') {
                $headers[] = $k . ': ' . $v;
            }
        }

        $toHeader = $toName !== '' ? self::formatAddress($toName, $to) : $to;
        $mailSubject = self::headerEncode($subject);

        $ok = @mail($toHeader, $mailSubject, $body, implode("\r\n", $headers));

        if ($ok === false) {
            return ['ok' => false, 'error' => 'mail() returned false (check server mail configuration).'];
        }

        return ['ok' => true];
    }

    /**
     * Send a templated email. `$type` must be one of ALLOWED_TYPES.
     *
     * @param string $type One of 'password_reset', 'contact', 'welcome'.
     * @param array<string, mixed> $templateData
     * @return array{ok: bool, error?: string}
     */
    public static function sendTemplated(string $type, array $templateData): array
    {
        if (!in_array($type, self::ALLOWED_TYPES, true)) {
            return ['ok' => false, 'error' => 'Unknown email template type.'];
        }

        $to = trim((string) ($templateData['to'] ?? ''));
        $toName = trim((string) ($templateData['to_name'] ?? ''));
        if ($to === '' || !filter_var($to, FILTER_VALIDATE_EMAIL)) {
            return ['ok' => false, 'error' => 'Invalid recipient email address.'];
        }

        return match ($type) {
            'password_reset' => self::sendPasswordReset($to, $toName, (string) ($templateData['reset_link'] ?? ''), (string) ($templateData['reset_token'] ?? '')),
            'contact' => self::sendContact($to, $toName, (string) ($templateData['name'] ?? ''), (string) ($templateData['message'] ?? ''), (string) ($templateData['user_email'] ?? '')),
            'welcome' => self::sendWelcome($to, $toName, (string) ($templateData['name'] ?? '')),
            default => ['ok' => false, 'error' => 'Unknown email template type.'],
        };
    }

    /**
     * Get the configured sender address (DB site_settings first, .env fallback).
     */
    public static function senderAddress(): string
    {
        $from = self::dbSetting('EMAIL_FROM');
        if ($from === '') {
            $from = trim((string) Env::get('EMAIL_FROM', ''));
        }
        if ($from !== '' && filter_var($from, FILTER_VALIDATE_EMAIL) !== false) {
            return $from;
        }
        return 'noreply@localhost';
    }

    /**
     * Get the configured sender friendly name (DB first, .env fallback).
     */
    public static function fromName(): string
    {
        $name = self::dbSetting('EMAIL_FROM_NAME');
        if ($name === '') {
            $name = Env::get('EMAIL_FROM_NAME', 'AbhyasOS');
        }
        return $name;
    }

    /**
     * Get the subject prefix (DB first, .env fallback).
     */
    public static function subjectPrefix(): string
    {
        $prefix = self::dbSetting('EMAIL_SUBJECT_PREFIX');
        if ($prefix === '') {
            $prefix = Env::get('EMAIL_SUBJECT_PREFIX', '[AbhyasOS]');
        }
        return $prefix;
    }

    /**
     * Get the admin notification address (DB first, .env fallback).
     */
    public static function adminNotifyAddress(): ?string
    {
        $addr = self::dbSetting('EMAIL_ADMIN_NOTIFY');
        if ($addr === '') {
            $addr = trim((string) Env::get('EMAIL_ADMIN_NOTIFY', ''));
        }
        if ($addr !== '' && filter_var($addr, FILTER_VALIDATE_EMAIL) !== false) {
            return $addr;
        }
        return null;
    }

    /**
     * Whether outbound email is usable (mail() present and a sender is configured).
     */
    public static function isEnabled(): bool
    {
        return function_exists('mail') && self::senderAddress() !== 'noreply@localhost';
    }

    /**
     * Read a setting from DB site_settings, returns '' on failure.
     */
    private static function dbSetting(string $key): string
    {
        try {
            $pdo = Database::pdo();
            $stmt = $pdo->prepare('SELECT setting_value FROM site_settings WHERE setting_key = :k LIMIT 1');
            $stmt->execute([':k' => $key]);
            $row = $stmt->fetch();
            return is_array($row) ? (string) ($row['setting_value'] ?? '') : '';
        } catch (\Throwable $e) {
            \App\Support\RequestLogger::log([], true, $e->getMessage());
            return '';
        }
    }

    // ---- Templates ----

    private static function sendPasswordReset(string $to, string $toName, string $resetLink, string $resetToken): array
    {
        $name = $toName !== '' ? $toName : $to;
        $subject = 'Password Reset Request';
        $appName = self::fromName();

        $plain = <<<PLAIN
Hello $name,

You requested a password reset for your $appName account.

Reset link: $resetLink
Reset token: $resetToken

This link expires in 30 minutes. If you did not request this, you can safely ignore this email.

— $appName
PLAIN;

        $html = self::wrapHtml(
            '<h2>Password Reset</h2>'
            . '<p>Hello ' . self::escHtml($name) . ',</p>'
            . '<p>You requested a password reset for your <strong>' . self::escHtml($appName) . '</strong> account.</p>'
            . '<p><a href="' . self::escHtml($resetLink) . '" style="display:inline-block;background:#10B981;color:#fff;padding:10px 16px;border-radius:6px;text-decoration:none;">Reset Password</a></p>'
            . '<p>Or use this token: <code>' . self::escHtml($resetToken) . '</code></p>'
            . '<p>This link expires in 30 minutes. If you did not request this, you can safely ignore this email.</p>'
            . '<hr><p style="color:#666;font-size:12px;">— ' . self::escHtml($appName) . '</p>'
        );

        return self::send([
            'to' => $to,
            'to_name' => $toName,
            'subject' => $subject,
            'body' => $html,
            'html' => true,
        ]);
    }

    private static function sendContact(string $to, string $toName, string $name, string $message, string $userEmail): array
    {
        $subject = 'New Contact Message';
        $appName = self::fromName();

        $plain = <<<PLAIN
New contact message from $appName

From: $name <$userEmail>
Message:
$message
PLAIN;

        $html = self::wrapHtml(
            '<h2>New Contact Message</h2>'
            . '<p><strong>From:</strong> ' . self::escHtml($name) . ' &lt;' . self::escHtml($userEmail) . '&gt;</p>'
            . '<p>' . nl2br(self::escHtml($message)) . '</p>'
            . '<hr><p style="color:#666;font-size:12px;">— ' . self::escHtml($appName) . ' Contact</p>'
        );

        return self::send([
            'to' => $to,
            'to_name' => $toName,
            'subject' => $subject,
            'body' => $html,
            'html' => true,
        ]);
    }

    private static function sendWelcome(string $to, string $toName, string $name): array
    {
        $subject = 'Welcome to ' . self::fromName();
        $appName = self::fromName();

        $plain = <<<PLAIN
Hello $name,

Welcome to $appName — your bilingual study and exam-prep portal for Class 6–12 (BSEB, CBSE, NEET, JEE).

Start exploring: https://abhyasos.dpdns.org

— $appName
PLAIN;

        $html = self::wrapHtml(
            '<h2>Welcome to ' . self::escHtml($appName) . '!</h2>'
            . '<p>Hello ' . self::escHtml($name) . ',</p>'
            . '<p>Welcome to <strong>' . self::escHtml($appName) . '</strong> — your bilingual study and exam-prep portal for Class 6–12 (BSEB, CBSE, NEET, JEE).</p>'
            . '<p><a href="https://abhyasos.dpdns.org" style="display:inline-block;background:#10B981;color:#fff;padding:10px 16px;border-radius:6px;text-decoration:none;">Get Started</a></p>'
            . '<hr><p style="color:#666;font-size:12px;">— ' . self::escHtml($appName) . '</p>'
        );

        return self::send([
            'to' => $to,
            'to_name' => $toName,
            'subject' => $subject,
            'body' => $html,
            'html' => true,
        ]);
    }

    // ---- Helpers ----

    private static function formatAddress(string $name, string $email): string
    {
        if ($name === '') {
            return $email;
        }
        return '"' . str_replace('"', '\"', $name) . '" <' . $email . '>';
    }

    private static function headerEncode(string $subject): string
    {
        $subject = str_replace(["\r", "\n", "%0a", "%0d"], '', $subject);
        if (preg_match('/[\x80-\xFF]/', $subject)) {
            return '=?UTF-8?B?' . base64_encode($subject) . '?=';
        }
        return $subject;
    }

    private static function escHtml(string $s): string
    {
        return htmlspecialchars($s, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
    }

    private static function wrapHtml(string $body): string
    {
        return '<!DOCTYPE html><html><head><meta charset="UTF-8"></head><body style="font-family:sans-serif;line-height:1.6;color:#111;">'
            . $body
            . '</body></html>';
    }
}

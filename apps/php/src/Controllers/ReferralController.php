<?php
declare(strict_types=1);

namespace App\Controllers;

use App\Config\Database;
use App\Middleware\AuthMiddleware;
use App\Middleware\RateLimitMiddleware;
use App\Middleware\RoleMiddleware;
use App\Support\Http;

/**
 * Referral system controller.
 *
 * Endpoints:
 *   GET  /api/referral/code      - Get (or persistently generate) user's referral code (auth required)
 *   GET  /api/referral/status    - Get referral statistics (auth required)
 *   POST /api/referral/validate  - Validate a referral code (public)
 *   GET  /api/admin/referrals    - List all referrals (staff with users.list required)
 */
final class ReferralController
{
    private const REFERRAL_CODE_LEN = 8;
    private const REFERRAL_REWARD_MINUTES = 10;

    public function code(): never
    {
        $user = AuthMiddleware::requireUser();
        RateLimitMiddleware::check('referral_code', 20);
        $uid = (int) $user['id'];

        $pdo = Database::pdo();
        $stmt = $pdo->prepare('SELECT referral_code FROM users WHERE id = :uid LIMIT 1');
        $stmt->execute([':uid' => $uid]);
        $existing = trim((string) ($stmt->fetchColumn() ?: ''));

        if ($existing !== '') {
            Http::json(['ok' => true, 'referralCode' => $existing]);
        }

        // Generate and persist a unique code once for this user.
        // Retry loop: UPDATE with rowCount check handles concurrent generation races
        // (only one request wins per candidate code because referral_code goes from '' to non-empty).
        $referralCode = '';
        for ($attempt = 0; $attempt < 8; $attempt++) {
            $candidate = $this->generateReferralCode();
            $upd = $pdo->prepare('UPDATE users SET referral_code = :code WHERE id = :uid AND referral_code = \'\'');
            $upd->execute([':code' => $candidate, ':uid' => $uid]);
            if ($upd->rowCount() === 1) {
                $referralCode = $candidate;
                break;
            }
        }
        if ($referralCode === '') {
            Http::error('Unable to generate a unique referral code. Please retry.', 500);
        }

        Http::json(['ok' => true, 'referralCode' => $referralCode]);
    }

    public function status(): never
    {
        $user = AuthMiddleware::requireUser();
        RateLimitMiddleware::check('referral_status', 10);
        $uid = (int) $user['id'];
        $pdo = Database::pdo();

        // Count how many users signed up using this user as their referrer.
        $stmt = $pdo->prepare('SELECT COUNT(*) AS total FROM users WHERE referred_by = :uid');
        $stmt->execute([':uid' => $uid]);
        $referredCount = (int) $stmt->fetchColumn();

        // Check whether this user themselves was referred by someone.
        $meStmt = $pdo->prepare('SELECT referral_code, referred_by FROM users WHERE id = :uid LIMIT 1');
        $meStmt->execute([':uid' => $uid]);
        $meRow = $meStmt->fetch() ?: [];
        $referredBy = isset($meRow['referred_by']) && $meRow['referred_by'] !== null ? (int) $meRow['referred_by'] : 0;

        $totalEarnings = $referredCount * self::REFERRAL_REWARD_MINUTES;

        Http::json([
            'ok' => true,
            'referralCode' => (string) ($meRow['referral_code'] ?? ''),
            'referrals' => [
                'referred' => $referredCount,
                'referrer' => $referredBy > 0 ? 1 : 0,
                'referredBy' => $referredBy > 0 ? $referredBy : null,
                'earningsMinutes' => $totalEarnings,
            ],
        ]);
    }

    public function validate(): never
    {
        RateLimitMiddleware::check('referral_validate', 30);
        $body = Http::jsonBody();

        $code = strtoupper(trim((string) ($body['code'] ?? '')));
        $email = strtolower(trim((string) ($body['email'] ?? '')));

        if ($code === '' || strlen($code) < 8) {
            Http::error('Invalid referral code.', 422);
        }

        $pdo = Database::pdo();
        $stmt = $pdo->prepare('SELECT id, name, referral_code FROM users WHERE referral_code = :code LIMIT 1');
        $stmt->execute([':code' => $code]);
        $referrer = $stmt->fetch();

        if (!is_array($referrer)) {
            Http::json(['ok' => true, 'valid' => false, 'message' => 'Invalid referral code.']);
        }

        $isNewReferral = true;
        if ($email !== '') {
            $eStmt = $pdo->prepare('SELECT referred_by FROM users WHERE LOWER(email) = :email LIMIT 1');
            $eStmt->execute([':email' => $email]);
            $existingRef = $eStmt->fetch();
            if (is_array($existingRef) && !empty($existingRef['referred_by'])) {
                $isNewReferral = false;
            }
        }

        Http::json([
            'ok' => true,
            'valid' => true,
            'referredUserId' => (int) ($referrer['id'] ?? 0),
            'isNewReferral' => $isNewReferral,
            'referredName' => (string) ($referrer['name'] ?? ''),
        ]);
    }

    public function adminList(): never
    {
        RoleMiddleware::requireCan('users.list');
        RateLimitMiddleware::check('admin_referrals', 10);

        $pdo = Database::pdo();
        $stmt = $pdo->query(
            'SELECT u.id, u.name, u.referral_code, u.referred_by, u.created_at,
                    (SELECT COUNT(*) FROM users r WHERE r.referred_by = u.id) AS referred_count
             FROM users u
             ORDER BY u.created_at DESC'
        );
        $users = $stmt->fetchAll();

        $referralData = [];
        foreach ($users as $user) {
            $referredCount = (int) ($user['referred_count'] ?? 0);
            $earnings = $referredCount * self::REFERRAL_REWARD_MINUTES;

            $referralData[] = [
                'userId' => (int) $user['id'],
                'name' => (string) $user['name'],
                'referralCode' => $user['referral_code'] ?? 'Not set',
                'referredBy' => $user['referred_by'] ?? null,
                'referredCount' => $referredCount,
                'earningsMinutes' => $earnings,
            ];
        }

        Http::json(['ok' => true, 'referrals' => $referralData]);
    }

    private function generateReferralCode(): string
    {
        $chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
        $code = '';
        for ($i = 0; $i < self::REFERRAL_CODE_LEN; $i++) {
            $code .= $chars[random_int(0, strlen($chars) - 1)];
        }
        return 'REF-' . $code;
    }
}

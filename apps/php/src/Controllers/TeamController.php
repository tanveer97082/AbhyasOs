<?php
declare(strict_types=1);

namespace App\Controllers;

use App\Config\Database;
use App\Config\Env;
use App\Middleware\AuthMiddleware;
use App\Middleware\RateLimitMiddleware;
use App\Support\Http;
use App\Support\SessionService;

/**
 * Team invite rooms & group test leaderboards.
 * Dynamically resolves the live site origin from `APP_URL`, `INVITE_BASE_URL`,
 * or the validated current HTTP host (`https://yourdomain.com/?team=CODE`).
 */
final class TeamController
{
    private const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

    public function create(): never
    {
        RateLimitMiddleware::check('team_create', 20);
        $user = AuthMiddleware::requireUser();
        SessionService::verifyCsrfForMutation();
        $userId = (int) $user['id'];
        $body = Http::jsonBody();

        $name = trim((string) ($body['name'] ?? ''));
        $classId = strtolower(trim((string) ($body['class'] ?? $body['classId'] ?? 'class12')));
        $subjectId = strtolower(trim((string) ($body['subject'] ?? $body['subjectId'] ?? 'physics')));
        $tier = strtolower(trim((string) ($body['tier'] ?? 'board')));
        $maxMembers = max(2, min(100, (int) ($body['maxMembers'] ?? 50)));

        if (mb_strlen($name) < 2 || mb_strlen($name) > 120) {
            Http::error('Team name must be 2-120 characters.', 422);
        }
        if (!in_array($tier, ['foundation', 'board', 'neet', 'jee'], true)) {
            $tier = 'board';
        }

        $pdo = Database::pdo();
        $code = $this->generateUniqueCode($pdo);

        $pdo->beginTransaction();
        try {
            $ins = $pdo->prepare(
                'INSERT INTO teams (code, name, class_id, subject_id, tier, owner_user_id, max_members)
                 VALUES (:code, :name, :cid, :sid, :tier, :owner, :maxm)'
            );
            $ins->execute([
                ':code' => $code,
                ':name' => $name,
                ':cid' => substr($classId, 0, 24),
                ':sid' => substr($subjectId, 0, 64),
                ':tier' => $tier,
                ':owner' => $userId,
                ':maxm' => $maxMembers,
            ]);
            $teamId = (int) $pdo->lastInsertId();

            $mem = $pdo->prepare(
                'INSERT INTO team_members (team_id, user_id, role) VALUES (:tid, :uid, :role)'
            );
            $mem->execute([
                ':tid' => $teamId,
                ':uid' => $userId,
                ':role' => 'owner',
            ]);
            $pdo->commit();
        } catch (\Throwable $e) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            throw $e;
        }

        $origin = $this->resolveOrigin();
        Http::json([
            'ok' => true,
            'appOrigin' => $origin,
            'team' => [
                'code' => $code,
                'name' => $name,
                'classId' => $classId,
                'subjectId' => $subjectId,
                'tier' => $tier,
                'ownerName' => (string) ($user['name'] ?? 'Host'),
                'memberCount' => 1,
                'maxMembers' => $maxMembers,
                'inviteUrl' => $this->inviteUrl($code, $origin),
            ],
        ], 201);
    }

    public function join(): never
    {
        RateLimitMiddleware::check('team_join', 30);
        $user = AuthMiddleware::requireUser();
        SessionService::verifyCsrfForMutation();
        $userId = (int) $user['id'];
        $body = Http::jsonBody();

        $code = strtoupper(preg_replace('/[^A-Z0-9]/', '', strtoupper(trim((string) ($body['code'] ?? '')))) ?? '');
        if (strlen($code) < 4 || strlen($code) > 12) {
            Http::error('Invalid team code.', 422);
        }

        $pdo = Database::pdo();
        $pdo->beginTransaction();
        try {
            $stmt = $pdo->prepare('SELECT * FROM teams WHERE code = :code LIMIT 1');
            $stmt->execute([':code' => $code]);
            $team = $stmt->fetch();

            if (!is_array($team)) {
                $pdo->rollBack();
                Http::error('Team room not found.', 404);
            }

            $teamId = (int) $team['id'];

            // Lock the team row to prevent concurrent joins exceeding capacity.
            $lockStmt = $pdo->prepare('SELECT id FROM teams WHERE id = :tid FOR UPDATE');
            $lockStmt->execute([':tid' => $teamId]);
            $lockStmt->fetch();

            $cntStmt = $pdo->prepare('SELECT COUNT(*) FROM team_members WHERE team_id = :tid');
            $cntStmt->execute([':tid' => $teamId]);
            $memberCount = (int) $cntStmt->fetchColumn();

            $check = $pdo->prepare('SELECT id FROM team_members WHERE team_id = :tid AND user_id = :uid LIMIT 1');
            $check->execute([':tid' => $teamId, ':uid' => $userId]);
            $alreadyJoined = $check->fetchColumn() !== false;

            if (!$alreadyJoined) {
                if ($memberCount >= (int) $team['max_members']) {
                    $pdo->rollBack();
                    Http::error('This team room is full.', 409);
                }
                $ins = $pdo->prepare('INSERT INTO team_members (team_id, user_id, role) VALUES (:tid, :uid, :role)');
                $ins->execute([':tid' => $teamId, ':uid' => $userId, ':role' => 'member']);
                $memberCount++;
            }

            $pdo->commit();
        } catch (\Throwable $e) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            throw $e;
        }

        $origin = $this->resolveOrigin();
        Http::json([
            'ok' => true,
            'alreadyMember' => $alreadyJoined,
            'appOrigin' => $origin,
            'team' => [
                'code' => (string) $team['code'],
                'name' => (string) $team['name'],
                'classId' => (string) $team['class_id'],
                'subjectId' => (string) $team['subject_id'],
                'tier' => (string) $team['tier'],
                'memberCount' => $memberCount,
                'maxMembers' => (int) $team['max_members'],
                'inviteUrl' => $this->inviteUrl((string) $team['code'], $origin),
            ],
        ]);
    }

    public function show(string $rawCode): never
    {
        $user = AuthMiddleware::requireUser();
        $code = strtoupper(preg_replace('/[^A-Z0-9]/', '', strtoupper(trim($rawCode))) ?? '');
        if ($code === '') {
            Http::error('Invalid team code.', 422);
        }

        $pdo = Database::pdo();
        $stmt = $pdo->prepare(
            'SELECT t.id, t.code, t.name, t.class_id, t.subject_id, t.tier, t.max_members, t.created_at, u.name AS owner_name
             FROM teams t
             JOIN users u ON u.id = t.owner_user_id
             WHERE t.code = :code
             LIMIT 1'
        );
        $stmt->execute([':code' => $code]);
        $team = $stmt->fetch();

        if (!is_array($team)) {
            Http::error('Team room not found.', 404);
        }

        // Count members without exposing individual member PII.
        $cntStmt = $pdo->prepare('SELECT COUNT(*) FROM team_members WHERE team_id = :tid');
        $cntStmt->execute([':tid' => (int) $team['id']]);
        $memberCount = (int) $cntStmt->fetchColumn();

        $origin = $this->resolveOrigin();
        Http::json([
            'ok' => true,
            'appOrigin' => $origin,
            'team' => [
                'code' => (string) $team['code'],
                'name' => (string) $team['name'],
                'classId' => (string) $team['class_id'],
                'subjectId' => (string) $team['subject_id'],
                'tier' => (string) $team['tier'],
                'ownerName' => (string) $team['owner_name'],
                'memberCount' => $memberCount,
                'maxMembers' => (int) $team['max_members'],
                'inviteUrl' => $this->inviteUrl((string) $team['code'], $origin),
                'createdAt' => (string) $team['created_at'],
            ],
            'leaderboard' => [],
        ]);
    }

    /**
     * GET /api/team/my — Lists team rooms created or joined by the current logged-in user.
     */
    public function myTeams(): never
    {
        $user = AuthMiddleware::requireUser();
        $userId = (int) $user['id'];
        $pdo = Database::pdo();

        $stmt = $pdo->prepare(
            'SELECT t.id, t.code, t.name, t.class_id, t.subject_id, t.tier, t.max_members, t.created_at,
                    tm.role, tm.best_score, tm.tests_taken, tm.joined_at,
                    (SELECT COUNT(*) FROM team_members tm2 WHERE tm2.team_id = t.id) AS member_count,
                    u.name AS owner_name
             FROM team_members tm
             JOIN teams t ON t.id = tm.team_id
             JOIN users u ON u.id = t.owner_user_id
             WHERE tm.user_id = :uid
             ORDER BY tm.joined_at DESC, t.created_at DESC
             LIMIT 50'
        );
        $stmt->execute([':uid' => $userId]);
        $rows = $stmt->fetchAll();

        $origin = $this->resolveOrigin();
        $teams = [];
        foreach ($rows as $r) {
            $code = (string) ($r['code'] ?? '');
            $teams[] = [
                'code' => $code,
                'name' => (string) ($r['name'] ?? ''),
                'classId' => (string) ($r['class_id'] ?? 'class12'),
                'subjectId' => (string) ($r['subject_id'] ?? ''),
                'tier' => (string) ($r['tier'] ?? 'board'),
                'role' => (string) ($r['role'] ?? 'member'),
                'ownerName' => (string) ($r['owner_name'] ?? ''),
                'memberCount' => (int) ($r['member_count'] ?? 1),
                'maxMembers' => (int) ($r['max_members'] ?? 50),
                'bestScore' => (float) ($r['best_score'] ?? 0),
                'testsTaken' => (int) ($r['tests_taken'] ?? 0),
                'inviteUrl' => $this->inviteUrl($code, $origin),
                'createdAt' => (string) ($r['created_at'] ?? ''),
            ];
        }

        Http::json([
            'ok' => true,
            'appOrigin' => $origin,
            'teams' => $teams,
        ], 200, ['Cache-Control' => 'private, no-store']);
    }

    private function resolveOrigin(): string
    {
        $validateOrigin = static function (string $raw): ?string {
            $clean = rtrim(trim($raw), '/');
            if ($clean !== '' && preg_match('#^https?://[a-zA-Z0-9.\-:]+(/[^\s]*)?$#', $clean) === 1) {
                return $clean;
            }
            return null;
        };

        if (($envInvite = $validateOrigin(Env::get('INVITE_BASE_URL', ''))) !== null) {
            return $envInvite;
        }

        try {
            $stmt = Database::pdo()->prepare('SELECT setting_value FROM site_settings WHERE setting_key = :k LIMIT 1');
            $stmt->execute([':k' => 'invite_base_url']);
            $dbInvite = $stmt->fetchColumn();
            if ($dbInvite !== false && ($validDb = $validateOrigin((string) $dbInvite)) !== null) {
                return $validDb;
            }
        } catch (\Throwable $e) {
            // site_settings table may not exist yet
            \App\Support\RequestLogger::log([], true, $e->getMessage());
        }

        if (($appUrl = $validateOrigin(Env::get('APP_URL', ''))) !== null) {
            return $appUrl;
        }

        $host = trim((string) ($_SERVER['HTTP_HOST'] ?? ''));
        if ($host !== '' && preg_match('/^[a-zA-Z0-9.\-:]+$/', $host) === 1) {
            $scheme = SessionService::isHttps() ? 'https' : 'http';
            return "{$scheme}://{$host}";
        }

        return 'http://localhost';
    }

    private function inviteUrl(string $code, ?string $origin = null): string
    {
        $base = rtrim($origin ?? $this->resolveOrigin(), '/');
        return $base . '/?team=' . rawurlencode($code);
    }

    private function generateUniqueCode(\PDO $pdo): string
    {
        $alphabetLen = strlen(self::ALPHABET);
        for ($attempt = 0; $attempt < 12; $attempt++) {
            $code = '';
            for ($i = 0; $i < 6; $i++) {
                $code .= self::ALPHABET[random_int(0, $alphabetLen - 1)];
            }
            $stmt = $pdo->prepare('SELECT 1 FROM teams WHERE code = :code LIMIT 1');
            $stmt->execute([':code' => $code]);
            if ($stmt->fetchColumn() === false) {
                return $code;
            }
        }
        return strtoupper(bin2hex(random_bytes(4)));
    }
}

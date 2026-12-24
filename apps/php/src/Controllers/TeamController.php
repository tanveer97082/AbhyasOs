<?php
declare(strict_types=1);

namespace App\Controllers;

use App\Config\Database;
use App\Config\Env;
use App\Middleware\AuthMiddleware;
use App\Middleware\RateLimitMiddleware;
use App\Support\Http;

/**
 * Team invite rooms & group test leaderboards.
 * Always returns shareable links in the format `https://abhyasos.pages.dev/?team=CODE`.
 */
final class TeamController
{
    private const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

    public function create(): never
    {
        RateLimitMiddleware::check('team_create', 20);
        $user = AuthMiddleware::requireUser();
        $userId = (int) $user['id'];
        $body = Http::jsonBody();

        $name = trim((string) ($body['name'] ?? ''));
        $classId = strtolower(trim((string) ($body['class'] ?? 'class12')));
        $subjectId = strtolower(trim((string) ($body['subject'] ?? 'physics')));
        $tier = strtolower(trim((string) ($body['tier'] ?? 'board')));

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
                'INSERT INTO teams (code, name, class_id, subject_id, tier, owner_user_id)
                 VALUES (:code, :name, :cid, :sid, :tier, :owner)'
            );
            $ins->execute([
                ':code' => $code,
                ':name' => $name,
                ':cid' => substr($classId, 0, 24),
                ':sid' => substr($subjectId, 0, 64),
                ':tier' => $tier,
                ':owner' => $userId,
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

        Http::json([
            'ok' => true,
            'team' => [
                'code' => $code,
                'name' => $name,
                'classId' => $classId,
                'subjectId' => $subjectId,
                'tier' => $tier,
                'inviteUrl' => $this->inviteUrl($code),
            ],
        ], 201);
    }

    public function join(): never
    {
        RateLimitMiddleware::check('team_join', 30);
        $user = AuthMiddleware::requireUser();
        $userId = (int) $user['id'];
        $body = Http::jsonBody();

        $code = strtoupper(preg_replace('/[^A-Z0-9]/', '', strtoupper(trim((string) ($body['code'] ?? '')))) ?? '');
        if (strlen($code) < 4 || strlen($code) > 12) {
            Http::error('Invalid team code.', 422);
        }

        $pdo = Database::pdo();
        $stmt = $pdo->prepare('SELECT * FROM teams WHERE code = :code LIMIT 1');
        $stmt->execute([':code' => $code]);
        $team = $stmt->fetch();

        if (!is_array($team)) {
            Http::error('Team room not found.', 404);
        }

        $teamId = (int) $team['id'];
        $cntStmt = $pdo->prepare('SELECT COUNT(*) FROM team_members WHERE team_id = :tid');
        $cntStmt->execute([':tid' => $teamId]);
        $memberCount = (int) $cntStmt->fetchColumn();

        $check = $pdo->prepare('SELECT id FROM team_members WHERE team_id = :tid AND user_id = :uid LIMIT 1');
        $check->execute([':tid' => $teamId, ':uid' => $userId]);
        $alreadyJoined = $check->fetchColumn() !== false;

        if (!$alreadyJoined) {
            if ($memberCount >= (int) $team['max_members']) {
                Http::error('This team room is full.', 409);
            }
            $ins = $pdo->prepare('INSERT INTO team_members (team_id, user_id, role) VALUES (:tid, :uid, :role)');
            $ins->execute([':tid' => $teamId, ':uid' => $userId, ':role' => 'member']);
        }

        Http::json([
            'ok' => true,
            'alreadyMember' => $alreadyJoined,
            'team' => [
                'code' => (string) $team['code'],
                'name' => (string) $team['name'],
                'classId' => (string) $team['class_id'],
                'subjectId' => (string) $team['subject_id'],
                'tier' => (string) $team['tier'],
                'inviteUrl' => $this->inviteUrl((string) $team['code']),
            ],
        ]);
    }

    public function show(string $rawCode): never
    {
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

        $memStmt = $pdo->prepare(
            'SELECT u.name, tm.role, tm.best_score, tm.tests_taken, tm.joined_at
             FROM team_members tm
             JOIN users u ON u.id = tm.user_id
             WHERE tm.team_id = :tid
             ORDER BY tm.best_score DESC, tm.tests_taken DESC, tm.joined_at ASC
             LIMIT 100'
        );
        $memStmt->execute([':tid' => (int) $team['id']]);
        $members = $memStmt->fetchAll();

        Http::json([
            'ok' => true,
            'team' => [
                'code' => (string) $team['code'],
                'name' => (string) $team['name'],
                'classId' => (string) $team['class_id'],
                'subjectId' => (string) $team['subject_id'],
                'tier' => (string) $team['tier'],
                'ownerName' => (string) $team['owner_name'],
                'memberCount' => count($members),
                'maxMembers' => (int) $team['max_members'],
                'inviteUrl' => $this->inviteUrl((string) $team['code']),
                'createdAt' => (string) $team['created_at'],
            ],
            'leaderboard' => $members,
        ]);
    }

    private function inviteUrl(string $code): string
    {
        $base = rtrim(Env::get('INVITE_BASE_URL', 'https://abhyasos.pages.dev'), '/');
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

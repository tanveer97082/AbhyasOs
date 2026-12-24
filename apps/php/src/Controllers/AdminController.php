<?php
declare(strict_types=1);

namespace App\Controllers;

use App\Config\Database;
use App\Middleware\AuthMiddleware;
use App\Support\Http;
use App\Support\NotesRepository;

/**
 * Admin-only overview and analytics endpoints protected by AuthMiddleware::requireAdmin().
 */
final class AdminController
{
    public function overview(): never
    {
        AuthMiddleware::requireAdmin();
        $pdo = Database::pdo();

        $totalUsers = (int) $pdo->query('SELECT COUNT(*) FROM users')->fetchColumn();
        $totalAttempts = (int) $pdo->query("SELECT COUNT(*) FROM quiz_attempts WHERE status = 'submitted'")->fetchColumn();
        $totalTeams = (int) $pdo->query('SELECT COUNT(*) FROM teams')->fetchColumn();
        $avgAccuracy = (float) ($pdo->query(
            "SELECT COALESCE(AVG(accuracy_pct), 0) FROM quiz_attempts WHERE status = 'submitted'"
        )->fetchColumn() ?: 0);

        $users = $pdo->query(
            'SELECT id, name, email, role, student_class, board, medium, created_at
             FROM users ORDER BY created_at DESC LIMIT 50'
        )->fetchAll();

        $teams = $pdo->query(
            'SELECT t.code, t.name, t.class_id, t.subject_id, t.tier, t.created_at,
                    (SELECT COUNT(*) FROM team_members tm WHERE tm.team_id = t.id) AS member_count
             FROM teams t ORDER BY t.created_at DESC LIMIT 50'
        )->fetchAll();

        $notes = new NotesRepository();
        $subjectsCount = count($notes->subjectsIndex());

        Http::json([
            'ok' => true,
            'metrics' => [
                'users' => $totalUsers,
                'submittedQuizzes' => $totalAttempts,
                'teams' => $totalTeams,
                'avgAccuracyPct' => round($avgAccuracy, 1),
                'indexedSubjects' => $subjectsCount,
                'dbDriver' => Database::driver(),
            ],
            'users' => $users,
            'teams' => $teams,
        ]);
    }
}

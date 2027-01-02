<?php
declare(strict_types=1);

namespace App\Controllers;

use App\Config\Database;
use App\Middleware\AuthMiddleware;
use App\Middleware\RateLimitMiddleware;
use App\Middleware\RoleMiddleware;
use App\Support\Http;
use App\Support\NotesRepository;

/**
 * Timetable / Class Schedule System — Teachers/admins create weekly schedules,
 * students view their class timetable.
 *
 * Endpoints:
 *   POST   /api/timetable/create       — Create/update class schedule
 *   GET    /api/timetable/list         — Get timetable by class/date
 *   GET    /api/timetable/my-schedule  — Student's personal schedule
 *   DELETE /api/timetable/delete/:id   — Delete a timetable entry (admin)
 */
final class TimetableController
{
    public function create(): never
    {
        RoleMiddleware::requireStaff();
        RateLimitMiddleware::check('timetable_create', 20);
        $body = Http::jsonBody();

        $classId = trim((string) ($body['classId'] ?? ''));
        $dayOfWeek = trim((string) ($body['dayOfWeek'] ?? '')); // Monday, Tuesday, etc.
        $periodNumber = (int) ($body['periodNumber'] ?? 0);
        $subjectId = trim((string) ($body['subjectId'] ?? ''));
        $teacherId = (int) ($body['teacherId'] ?? 0);
        $startTime = trim((string) ($body['startTime'] ?? '')); // HH:MM
        $endTime = trim((string) ($body['endTime'] ?? ''));     // HH:MM
        $roomNumber = trim((string) ($body['roomNumber'] ?? ''));

        if ($classId === '' || $dayOfWeek === '' || $periodNumber === 0 ||
            $subjectId === '' || $startTime === '' || $endTime === '') {
            Http::error('Class, day, period, subject, start time, and end time are required.', 422);
        }
        $validDays = ['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'];
        if (!in_array($dayOfWeek, $validDays, true)) {
            Http::error('dayOfWeek must be a weekday name (Monday..Sunday).', 422);
        }
        $timeRe = '/^([01]\d|2[0-3]):[0-5]\d$/';
        if (preg_match($timeRe, $startTime) !== 1 || preg_match($timeRe, $endTime) !== 1) {
            Http::error('startTime and endTime must be in HH:MM format.', 422);
        }
        if ($startTime >= $endTime) {
            Http::error('startTime must be before endTime.', 422);
        }

        $pdo = Database::pdo();
        // Check for conflicts (same class, same day, same period)
        $stmt = $pdo->prepare(
            'SELECT id FROM timetable WHERE class_id = :class AND day_of_week = :day AND period_number = :period'
        );
        $stmt->execute([
            ':class' => $classId,
            ':day' => $dayOfWeek,
            ':period' => $periodNumber,
        ]);
        if ($stmt->fetchColumn() !== false) {
            Http::error('A class is already scheduled for this period.', 409);
        }

        $stmt = $pdo->prepare(
            'INSERT INTO timetable (class_id, day_of_week, period_number, subject_id, teacher_id,
                     start_time, end_time, room_number, created_at)
             VALUES (:class, :day, :period, :subject, :teacher, :start, :end, :room, :now)'
        );
        $stmt->execute([
            ':class' => $classId,
            ':day' => $dayOfWeek,
            ':period' => $periodNumber,
            ':subject' => $subjectId,
            ':teacher' => $teacherId > 0 ? $teacherId : null,
            ':start' => $startTime,
            ':end' => $endTime,
            ':room' => $roomNumber,
            ':now' => gmdate('Y-m-d H:i:s'),
        ]);

        Http::json(['ok' => true, 'message' => 'Timetable entry created successfully.']);
    }

    public function list(): never
    {
        AuthMiddleware::requireUser();
        $classId = trim((string) ($_GET['classId'] ?? ''));
        $dayOfWeek = trim((string) ($_GET['dayOfWeek'] ?? ''));

        $pdo = Database::pdo();
        $sql = 'SELECT t.id, t.class_id, t.day_of_week, t.period_number, t.subject_id,
                       t.teacher_id, t.start_time, t.end_time, t.room_number,
                       u.name AS teacher_name
                FROM timetable t
                LEFT JOIN users u ON u.id = t.teacher_id
                WHERE 1=1';
        $params = [];

        if ($classId !== '') {
            $sql .= ' AND t.class_id = :class';
            $params[':class'] = $classId;
        }
        if ($dayOfWeek !== '') {
            $sql .= ' AND t.day_of_week = :day';
            $params[':day'] = $dayOfWeek;
        }
        $sql .= ' ORDER BY t.day_of_week, t.period_number';

        $stmt = $pdo->prepare($sql);
        $stmt->execute($params);
        $timetable = $this->attachSubjectNames($stmt->fetchAll());

        Http::json(['ok' => true, 'timetable' => $timetable]);
    }

    public function mySchedule(): never
    {
        $user = AuthMiddleware::requireUser();
        $classId = trim((string) ($user['student_class'] ?? ''));

        if ($classId === '') {
            Http::json(['ok' => true, 'schedule' => []]);
        }

        $pdo = Database::pdo();
        $stmt = $pdo->prepare(
            'SELECT t.id, t.day_of_week, t.period_number, t.subject_id, t.teacher_id,
                    t.start_time, t.end_time, t.room_number,
                    u.name AS teacher_name
             FROM timetable t
             LEFT JOIN users u ON u.id = t.teacher_id
             WHERE t.class_id = :class
             ORDER BY t.day_of_week, t.period_number'
        );
        $stmt->execute([':class' => $classId]);
        $schedule = $this->attachSubjectNames($stmt->fetchAll());

        // Group by day
        $grouped = [];
        foreach ($schedule as $entry) {
            $day = $entry['day_of_week'];
            if (!isset($grouped[$day])) {
                $grouped[$day] = [];
            }
            $grouped[$day][] = $entry;
        }

        Http::json(['ok' => true, 'schedule' => $grouped]);
    }

    public function delete(string $id): never
    {
        RoleMiddleware::requireStaff();
        RateLimitMiddleware::check('timetable_delete', 20);
        $user = AuthMiddleware::requireUser();
        $userId = (int) ($user['id'] ?? 0);
        $userRole = (string) ($user['role'] ?? '');
        $pdo = Database::pdo();

        // Check ownership: only the teacher who created the entry (or super_admin) can delete
        $stmt = $pdo->prepare('SELECT teacher_id FROM timetable WHERE id = :id LIMIT 1');
        $stmt->execute([':id' => (int) $id]);
        $row = $stmt->fetch();
        if (!is_array($row)) {
            Http::error('Timetable entry not found.', 404);
        }
        $teacherId = (int) ($row['teacher_id'] ?? 0);

        if ($userRole !== 'super_admin' && $teacherId > 0 && $teacherId !== $userId) {
            Http::error('You are not authorized to delete this timetable entry.', 403);
        }

        $stmt = $pdo->prepare('DELETE FROM timetable WHERE id = :id');
        $stmt->execute([':id' => (int) $id]);

        if ($stmt->rowCount() === 0) {
            Http::error('Timetable entry not found.', 404);
        }

        Http::json(['ok' => true, 'message' => 'Timetable entry deleted.']);
    }

    /**
     * Resolves `subject_name` from `subjects_index.json` without a non-existent SQL `subjects` table.
     *
     * @param array<int, array<string, mixed>> $rows
     * @return array<int, array<string, mixed>>
     */
    private function attachSubjectNames(array $rows): array
    {
        if ($rows === []) {
            return [];
        }
        $labels = [];
        try {
            $notes = new NotesRepository();
            foreach ($notes->subjectsIndex() as $entry) {
                if (!is_array($entry)) {
                    continue;
                }
                $id = strtolower(trim((string) ($entry['i'] ?? '')));
                if ($id !== '') {
                    $labels[$id] = (string) ($entry['e'] ?? $entry['h'] ?? $id);
                }
            }
        } catch (\Throwable $e) {
            // Fall back to subject_id label when notes dataset is unavailable.
            \App\Support\RequestLogger::log([], true, $e->getMessage());
        }
        foreach ($rows as &$row) {
            $sid = (string) ($row['subject_id'] ?? '');
            $key = strtolower(trim($sid));
            $row['subject_name'] = $labels[$key] ?? $sid;
        }
        unset($row);
        return $rows;
    }
}

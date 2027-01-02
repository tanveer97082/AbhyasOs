<?php
declare(strict_types=1);

namespace App\Controllers;

use App\Config\Database;
use App\Middleware\AuthMiddleware;
use App\Middleware\RateLimitMiddleware;
use App\Middleware\RoleMiddleware;
use App\Support\Http;

/**
 * Homework System — Teachers assign homework, students submit and track.
 *
 * Endpoints:
 *   POST   /api/homework/assign       — Teacher assigns homework
 *   GET    /api/homework/list         — Get homework list (student/teacher)
 *   POST   /api/homework/submit       — Student submits homework
 *   GET    /api/homework/status/:id   — Check homework submission status
 *   POST   /api/homework/grade        — Teacher grades submission
 *   GET    /api/homework/my-submissions — Student's own submissions
 */
final class HomeworkController
{
    public function assign(): never
    {
        $actor = RoleMiddleware::requireStaff();
        RateLimitMiddleware::check('homework_assign', 20);
        $body = Http::jsonBody();

        $title = trim((string) ($body['title'] ?? ''));
        $description = trim((string) ($body['description'] ?? ''));
        $classId = trim((string) ($body['classId'] ?? ''));
        $subjectId = trim((string) ($body['subjectId'] ?? ''));
        $dueDate = trim((string) ($body['dueDate'] ?? ''));
        $maxMarks = max(1, (int) ($body['maxMarks'] ?? 100));
        $createdBy = (int) ($actor['id'] ?? 0);

        if ($title === '' || $classId === '' || $subjectId === '' || $dueDate === '') {
            Http::error('Title, class, subject, and due date are required.', 422);
        }
        if (DateTime::createFromFormat('Y-m-d H:i:s', $dueDate) === false
            && DateTime::createFromFormat('Y-m-d', $dueDate) === false) {
            Http::error('dueDate must be a valid date (Y-m-d or Y-m-d H:i:s).', 422);
        }

        $pdo = Database::pdo();
        $stmt = $pdo->prepare(
            'INSERT INTO homework (title, description, class_id, subject_id, due_date, max_marks, created_by, created_at)
             VALUES (:title, :desc, :class, :subject, :due, :marks, :by, :now)'
        );
        $stmt->execute([
            ':title' => $title,
            ':desc' => $description,
            ':class' => $classId,
            ':subject' => $subjectId,
            ':due' => $dueDate,
            ':marks' => $maxMarks,
            ':by' => $createdBy > 0 ? $createdBy : null,
            ':now' => gmdate('Y-m-d H:i:s'),
        ]);

        Http::json(['ok' => true, 'message' => 'Homework assigned successfully.']);
    }

    public function list(): never
    {
        $user = AuthMiddleware::requireUser();
        $userId = (int) ($user['id'] ?? 0);
        $classId = trim((string) ($_GET['classId'] ?? ($user['student_class'] ?? '')));

        $pdo = Database::pdo();
        $stmt = $pdo->prepare(
            'SELECT h.id, h.title, h.description, h.class_id, h.subject_id, h.due_date,
                    h.max_marks, h.created_at,
                    hs.id AS submission_id, hs.status AS submission_status,
                    hs.marks_obtained, hs.submitted_at
             FROM homework h
             LEFT JOIN homework_submissions hs ON hs.homework_id = h.id AND hs.student_id = :uid
             WHERE h.class_id = :class
             ORDER BY h.due_date DESC'
        );
        $stmt->execute([':uid' => $userId, ':class' => $classId]);
        $homework = $stmt->fetchAll();

        Http::json(['ok' => true, 'homework' => $homework]);
    }

    public function submit(): never
    {
        $user = AuthMiddleware::requireUser();
        RateLimitMiddleware::check('homework_submit', 10);
        $body = Http::jsonBody();

        $homeworkId = (int) ($body['homeworkId'] ?? 0);
        $submissionText = trim((string) ($body['submissionText'] ?? ''));
        $fileUrl = trim((string) ($body['fileUrl'] ?? ''));
        if ($fileUrl !== '' && \App\Support\UrlValidator::http($fileUrl) === '') {
            Http::error('Invalid file URL.', 422);
        }
        $studentId = (int) ($user['id'] ?? 0);

        if ($homeworkId === 0 || ($submissionText === '' && $fileUrl === '')) {
            Http::error('Homework ID and submission content are required.', 422);
        }

        $pdo = Database::pdo();
        // Check if already submitted
        $stmt = $pdo->prepare('SELECT id FROM homework_submissions WHERE homework_id = :hid AND student_id = :sid LIMIT 1');
        $stmt->execute([':hid' => $homeworkId, ':sid' => $studentId]);
        if ($stmt->fetchColumn() !== false) {
            Http::error('Homework already submitted.', 409);
        }

        $stmt = $pdo->prepare(
            'INSERT INTO homework_submissions (homework_id, student_id, submission_text, file_url, status, submitted_at)
             VALUES (:hid, :sid, :text, :file, \'submitted\', :now)'
        );
        $stmt->execute([
            ':hid' => $homeworkId,
            ':sid' => $studentId,
            ':text' => $submissionText,
            ':file' => $fileUrl,
            ':now' => gmdate('Y-m-d H:i:s'),
        ]);
        if ($stmt->rowCount() === 0) {
            Http::error('Homework already submitted.', 409);
        }

        Http::json(['ok' => true, 'message' => 'Homework submitted successfully.']);
    }

    public function status(string $homeworkId): never
    {
        $user = AuthMiddleware::requireUser();
        $userId = (int) ($user['id'] ?? 0);

        $pdo = Database::pdo();
        $stmt = $pdo->prepare(
            'SELECT hs.id, hs.status, hs.marks_obtained, hs.submitted_at, hs.graded_at,
                    h.title, h.due_date, h.max_marks
             FROM homework_submissions hs
             JOIN homework h ON h.id = hs.homework_id
             WHERE hs.homework_id = :hid AND hs.student_id = :uid'
        );
        $stmt->execute([':hid' => (int) $homeworkId, ':uid' => $userId]);
        $submission = $stmt->fetch();

        if (!is_array($submission)) {
            Http::error('No submission found for this homework.', 404);
        }

        Http::json(['ok' => true, 'submission' => $submission]);
    }

    public function grade(): never
    {
        RoleMiddleware::requireStaff();
        RateLimitMiddleware::check('homework_grade', 20);
        $body = Http::jsonBody();

        $submissionId = (int) ($body['submissionId'] ?? 0);
        $marks = max(0, min(10000, (int) ($body['marksObtained'] ?? 0)));
        $feedback = strip_tags(trim((string) ($body['feedback'] ?? '')));

        if ($submissionId === 0) {
            Http::error('Valid submission ID is required.', 422);
        }

        $pdo = Database::pdo();
        $stmt = $pdo->prepare(
            'SELECT h.max_marks, h.created_by FROM homework_submissions hs
             JOIN homework h ON h.id = hs.homework_id
             WHERE hs.id = :sid LIMIT 1'
        );
        $stmt->execute([':sid' => $submissionId]);
        $row = $stmt->fetch();
        if (!is_array($row)) {
            Http::error('Submission not found.', 404);
        }
        $maxMarks = (int) ($row['max_marks'] ?? 0);
        $createdBy = (int) ($row['created_by'] ?? 0);

        // Only the teacher who created the homework (or super_admin) can grade
        $userRole = (string) ($user['role'] ?? '');
        if ($userRole !== 'super_admin' && $createdBy > 0 && $createdBy !== (int) $user['id']) {
            Http::error('You are not authorized to grade this homework.', 403);
        }

        if ($maxMarks > 0 && $marks > $maxMarks) {
            Http::error("marksObtained cannot exceed max_marks ($maxMarks).", 422);
        }

        $stmt = $pdo->prepare(
            'UPDATE homework_submissions SET marks_obtained = :marks, feedback = :fb,
                    status = \'graded\', graded_at = :now WHERE id = :sid'
        );
        $stmt->execute([
            ':marks' => $marks,
            ':fb' => $feedback,
            ':now' => gmdate('Y-m-d H:i:s'),
            ':sid' => $submissionId,
        ]);

        Http::json(['ok' => true, 'message' => 'Homework graded successfully.']);
    }

    public function mySubmissions(): never
    {
        $user = AuthMiddleware::requireUser();
        $userId = (int) ($user['id'] ?? 0);

        $pdo = Database::pdo();
        $stmt = $pdo->prepare(
            'SELECT hs.id, hs.homework_id, hs.submission_text, hs.file_url, hs.status,
                    hs.marks_obtained, hs.submitted_at, hs.graded_at, hs.feedback,
                    h.title, h.due_date, h.max_marks
             FROM homework_submissions hs
             JOIN homework h ON h.id = hs.homework_id
             WHERE hs.student_id = :uid
             ORDER BY hs.submitted_at DESC'
        );
        $stmt->execute([':uid' => $userId]);
        $submissions = $stmt->fetchAll();

        Http::json(['ok' => true, 'submissions' => $submissions]);
    }
}

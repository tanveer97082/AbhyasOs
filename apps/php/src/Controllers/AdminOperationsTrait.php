<?php
declare(strict_types=1);

namespace App\Controllers;

use App\Config\Database;
use App\Config\Env;
use App\Middleware\AuthMiddleware;
use App\Middleware\RateLimitMiddleware;
use App\Middleware\RoleMiddleware;
use App\Support\AuditLogger;
use App\Support\ContentStatus;
use App\Support\Http;
use App\Support\UrlValidator;

/**
 * Feed management, team CRUD, content reports, and audit log handlers for AdminController.
 */
trait AdminOperationsTrait
{
    public function updateFeed(): never
    {
        $actor = RoleMiddleware::requireCan('feeds.update');
        // Phase 9.1: re-authentication required before publishing/replacing feeds.
        RoleMiddleware::requireReauth();
        $body = Http::jsonBody();
        $type = strtolower(trim((string) ($body['type'] ?? 'notices')));
        if (!isset(self::ALLOWED_FEED_FILES[$type])) {
            Http::error('Invalid feed type.', 422);
        }
        $file = self::ALLOWED_FEED_FILES[$type];

        if ($type === 'notices' && is_array($body['item'] ?? null)) {
            $existing = $this->notes->readSafeJson($file) ?? [];
            $item = $body['item'];
            $title = trim((string) ($item['titleEn'] ?? $item['titleHi'] ?? ''));
            if ($title === '') {
                Http::error('Notice title is required.', 422);
            }
            $urlRaw = trim((string) ($item['url'] ?? ''));
            $safeUrl = UrlValidator::http($urlRaw);
            $noticeStatus = ContentStatus::normalizeStatus($item['status'] ?? $body['status'] ?? 'published');
            if ($noticeStatus === null) {
                Http::error('Invalid status. Allowed: ' . implode(', ', ContentStatus::STATUSES) . '.', 422);
            }
            $noticePublishAt = null;
            $rawNoticePublishAt = $item['publishAt'] ?? $body['publishAt'] ?? null;
            if (is_string($rawNoticePublishAt) && trim($rawNoticePublishAt) !== '') {
                $noticePublishAt = ContentStatus::parsePublishAt($rawNoticePublishAt);
                if ($noticePublishAt === null) {
                    Http::error('Invalid publishAt.', 422);
                }
            }
            if ($noticeStatus === 'scheduled' && !ContentStatus::isFuturePublishAt($noticePublishAt)) {
                Http::error('Scheduled status requires publishAt in the future.', 422);
            }
            $notice = [
                'id' => 'notice-' . time(),
                'issuedDate' => date('Y-m-d'),
                'category' => substr(trim((string) ($item['category'] ?? 'Official Update')), 0, 80),
                'circularNo' => substr(trim((string) ($item['circularNo'] ?? '')), 0, 40),
                'titleEn' => substr($title, 0, 300),
                'titleHi' => substr(trim((string) ($item['titleHi'] ?? $title)), 0, 300),
                'summaryEn' => substr(trim((string) ($item['summaryEn'] ?? '')), 0, 800),
                'url' => $safeUrl,
                'pdfUrl' => $safeUrl,
                'status' => $noticeStatus,
            ];
            if ($noticePublishAt !== null) {
                $notice['publishAt'] = $noticePublishAt;
            }
            array_unshift($existing, $notice);
            $this->notes->writeSafeJson($file, $existing);
            $this->mirrorBroadcastNotification($notice);
            AuditLogger::record($actor, 'feed.notice_add', 'feed', $file, ['id' => $notice['id']]);
            Http::json(['ok' => true, 'notice' => $notice], 201);
        }

        if (is_array($body['data'] ?? null)) {
            if (strlen((string) json_encode($body['data'])) > 4 * 1024 * 1024) {
                Http::error('Feed payload exceeds the allowed size limit.', 413);
            }
            $this->notes->writeSafeJson($file, $body['data']);
            AuditLogger::record($actor, 'feed.replace', 'feed', $file, []);
            Http::json(['ok' => true, 'file' => $file]);
        }
        Http::error('Provide notice item or feed data.', 422);
    }

    /**
     * POST /api/admin/feeds/item/update
     */
    public function updateFeedItem(): never
    {
        $actor = RoleMiddleware::requireCan('feeds.item_update');
        $body = Http::jsonBody();
        $type = strtolower(trim((string) ($body['type'] ?? 'notices')));
        if ($type !== 'notices') {
            Http::error('Only notices items can be updated individually.', 422);
        }
        $file = self::ALLOWED_FEED_FILES[$type];
        $item = is_array($body['item'] ?? null) ? $body['item'] : $body;
        $id = trim((string) ($item['id'] ?? ''));
        $title = trim((string) ($item['titleEn'] ?? $item['titleHi'] ?? ''));
        if ($id === '' || $title === '') {
            Http::error('Notice id and title are required.', 422);
        }

        $existing = $this->notes->readSafeJson($file) ?? [];
        $urlRaw = trim((string) ($item['url'] ?? ''));
        $safeUrl = UrlValidator::http($urlRaw);

        $noticeFromStatus = null;
        $noticeToStatus = null;
        $noticePublishAt = null;
        $found = false;
        foreach ($existing as &$row) {
            if (!is_array($row) || (string) ($row['id'] ?? '') !== $id) {
                continue;
            }
            $noticeFromStatus = ContentStatus::currentStatus($row);
            $noticeToStatus = $noticeFromStatus;
            $requestedNoticeStatus = $item['status'] ?? $item['publishStatus'] ?? null;
            $rawItemPublishAt = $item['publishAt'] ?? null;
            if ($requestedNoticeStatus !== null) {
                $noticeToStatus = ContentStatus::normalizeStatus($requestedNoticeStatus);
                if ($noticeToStatus === null) {
                    Http::error('Invalid status. Allowed: ' . implode(', ', ContentStatus::STATUSES) . '.', 422);
                }
                if ($noticeToStatus !== $noticeFromStatus) {
                    if (!ContentStatus::isValidTransition($noticeFromStatus, $noticeToStatus)) {
                        Http::error("Invalid status transition: {$noticeFromStatus} -> {$noticeToStatus}.", 422);
                    }
                    $requiredAction = ContentStatus::requiredAction($noticeFromStatus, $noticeToStatus);
                    if ($requiredAction !== null && !RoleMiddleware::can($actor, $requiredAction)) {
                        Http::error("Transition {$noticeFromStatus} -> {$noticeToStatus} requires the {$requiredAction} capability.", 403);
                    }
                }
                if ($noticeToStatus === 'scheduled') {
                    $rawPublishAt = is_string($rawItemPublishAt) && trim($rawItemPublishAt) !== ''
                        ? $rawItemPublishAt
                        : (isset($row['publishAt']) && is_string($row['publishAt']) ? $row['publishAt'] : null);
                    $normalizedPublishAt = $rawPublishAt !== null ? ContentStatus::parsePublishAt($rawPublishAt) : null;
                    if ($normalizedPublishAt === null) {
                        Http::error('Scheduled status requires a valid publishAt.', 422);
                    }
                    if (($noticeToStatus !== $noticeFromStatus || $rawItemPublishAt !== null) && !ContentStatus::isFuturePublishAt($normalizedPublishAt)) {
                        Http::error('Scheduled status requires publishAt in the future.', 422);
                    }
                    $row['publishAt'] = $normalizedPublishAt;
                } elseif ($noticeFromStatus === 'scheduled') {
                    unset($row['publishAt']);
                } elseif (is_string($rawItemPublishAt) && trim($rawItemPublishAt) !== '') {
                    $parsedPublishAt = ContentStatus::parsePublishAt($rawItemPublishAt);
                    if ($parsedPublishAt === null) {
                        Http::error('Invalid publishAt.', 422);
                    }
                    $row['publishAt'] = $parsedPublishAt;
                }
                $row['status'] = $noticeToStatus;
            } elseif (is_string($rawItemPublishAt) && trim($rawItemPublishAt) !== '') {
                $parsedPublishAt = ContentStatus::parsePublishAt($rawItemPublishAt);
                if ($parsedPublishAt === null) {
                    Http::error('Invalid publishAt.', 422);
                }
                $row['publishAt'] = $parsedPublishAt;
            }
            $row['category'] = substr(trim((string) ($item['category'] ?? ($row['category'] ?? 'Official Update'))), 0, 80);
            $row['circularNo'] = substr(trim((string) ($item['circularNo'] ?? '')), 0, 40);
            $row['titleEn'] = substr($title, 0, 300);
            $rawHi = trim((string) ($item['titleHi'] ?? ''));
            $row['titleHi'] = substr($rawHi !== '' ? $rawHi : $title, 0, 300);
            $row['summaryEn'] = substr(trim((string) ($item['summaryEn'] ?? '')), 0, 800);
            if (!empty($item['issuedDate']) && preg_match('/^\d{4}-\d{2}-\d{2}$/', (string) $item['issuedDate']) === 1) {
                $row['issuedDate'] = (string) $item['issuedDate'];
            }
            $row['url'] = $safeUrl;
            $row['pdfUrl'] = $safeUrl;
            $noticePublishAt = isset($row['publishAt']) && is_string($row['publishAt']) ? $row['publishAt'] : null;
            $found = true;
            break;
        }
        unset($row);

        if (!$found) {
            Http::error('Notice item not found.', 404);
        }
        if (!$this->notes->writeSafeJson($file, $existing)) {
            Http::error('Failed to update notice.', 500);
        }
        AuditLogger::record($actor, 'feed.notice_update', 'feed', $id, [
            'fromStatus' => $noticeFromStatus,
            'toStatus' => $noticeToStatus,
        ]);
        Http::json(['ok' => true, 'id' => $id, 'status' => $noticeToStatus, 'publishAt' => $noticePublishAt]);
    }

    /**
     * POST /api/admin/feeds/item/delete
     */
    public function deleteFeedItem(): never
    {
        $actor = RoleMiddleware::requireCan('feeds.item_delete');
        $body = Http::jsonBody();
        $type = strtolower(trim((string) ($body['type'] ?? 'notices')));
        if ($type !== 'notices') {
            Http::error('Only notices items can be deleted individually.', 422);
        }
        $id = substr(trim(Http::bodyString($body, 'id')), 0, 160);
        if ($id === '') {
            Http::error('Notice id is required.', 422);
        }
        $file = self::ALLOWED_FEED_FILES[$type];
        $existing = $this->notes->readSafeJson($file) ?? [];
        $softDeleted = false;
        foreach ($existing as &$row) {
            if (is_array($row) && (string) ($row['id'] ?? '') === $id && !in_array((string) ($row['status'] ?? ''), ['trash'], true)) {
                $row['status'] = 'trash';
                $row['deletedAt'] = gmdate('Y-m-d\TH:i:s\Z');
                $row['deletedBy'] = (int) ($actor['id'] ?? 0);
                $softDeleted = true;
                break;
            }
        }
        unset($row);
        if (!$softDeleted) {
            Http::error('Notice item not found or already trashed.', 404);
        }
        if (!$this->notes->writeSafeJson($file, $existing)) {
            Http::error('Failed to delete notice.', 500);
        }
        AuditLogger::record($actor, 'feed.notice_delete', 'feed', $id, ['soft_delete' => true]);
        Http::json(['ok' => true, 'id' => $id, 'status' => 'trash']);
    }

    /**
     * POST /api/admin/teams/save
     */
    public function saveTeam(): never
    {
        $actor = RoleMiddleware::requireCan('teams.save');
        $body = Http::jsonBody();

        $id = max(0, Http::bodyInt($body, 'id'));
        $name = trim(Http::bodyString($body, 'name'));
        $classId = strtolower(substr(trim(Http::bodyString($body, 'classId', 'class12')), 0, 24));
        $subjectId = strtolower(substr(trim(Http::bodyString($body, 'subjectId', 'physics')), 0, 64));
        $tier = strtolower(trim(Http::bodyString($body, 'tier', 'board')));
        $maxMembers = max(2, min(500, Http::bodyInt($body, 'maxMembers', 50)));

        if (mb_strlen($name) < 2 || mb_strlen($name) > 120) {
            Http::error('Team name must be 2-120 characters.', 422);
        }
        if (!in_array($tier, ['foundation', 'board', 'neet', 'jee'], true)) {
            $tier = 'board';
        }

        $pdo = Database::pdo();
        if ($id > 0) {
            $upd = $pdo->prepare('UPDATE teams SET name = :name, class_id = :cid, subject_id = :sid, tier = :tier, max_members = :maxm WHERE id = :id');
            $upd->execute([
                ':name' => $name,
                ':cid' => $classId,
                ':sid' => $subjectId,
                ':tier' => $tier,
                ':maxm' => $maxMembers,
                ':id' => $id,
            ]);
            if ($upd->rowCount() === 0) {
                $chk = $pdo->prepare('SELECT id FROM teams WHERE id = :id LIMIT 1');
                $chk->execute([':id' => $id]);
                if ($chk->fetchColumn() === false) {
                    Http::error('Team not found.', 404);
                }
            }
            AuditLogger::record($actor, 'team.update', 'team', (string) $id, ['name' => $name]);
            Http::json(['ok' => true, 'id' => $id]);
        }

        $alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
        $code = '';
        for ($attempt = 0; $attempt < 12; $attempt++) {
            $cand = '';
            for ($i = 0; $i < 6; $i++) {
                $cand .= $alphabet[random_int(0, strlen($alphabet) - 1)];
            }
            $chk = $pdo->prepare('SELECT 1 FROM teams WHERE code = :code LIMIT 1');
            $chk->execute([':code' => $cand]);
            if ($chk->fetchColumn() === false) {
                $code = $cand;
                break;
            }
        }
        if ($code === '') {
            $code = strtoupper(bin2hex(random_bytes(4)));
        }

        $pdo->beginTransaction();
        try {
            $ins = $pdo->prepare(
                'INSERT INTO teams (code, name, class_id, subject_id, tier, owner_user_id, max_members)
                 VALUES (:code, :name, :cid, :sid, :tier, :owner, :maxm)'
            );
            $ins->execute([
                ':code' => $code,
                ':name' => $name,
                ':cid' => $classId,
                ':sid' => $subjectId,
                ':tier' => $tier,
                ':owner' => (int) $actor['id'],
                ':maxm' => $maxMembers,
            ]);
            $newId = (int) $pdo->lastInsertId();
            $pdo->prepare('INSERT INTO team_members (team_id, user_id, role) VALUES (:tid, :uid, :role)')
                ->execute([':tid' => $newId, ':uid' => (int) $actor['id'], ':role' => 'owner']);
            $pdo->commit();
        } catch (\Throwable $e) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            throw $e;
        }

        AuditLogger::record($actor, 'team.create', 'team', (string) $newId, ['code' => $code, 'name' => $name]);
        Http::json(['ok' => true, 'id' => $newId, 'code' => $code], 201);
    }

    /**
     * POST /api/admin/teams/delete
     */
    public function deleteTeam(): never
    {
        $actor = RoleMiddleware::requireCan('teams.delete');
        $body = Http::jsonBody();
        $id = max(0, Http::bodyInt($body, 'id', Http::bodyInt($body, 'teamId')));
        if ($id <= 0) {
            Http::error('Valid team id required.', 422);
        }
        $pdo = Database::pdo();
        $del = $pdo->prepare('DELETE FROM teams WHERE id = :id');
        $del->execute([':id' => $id]);
        if ($del->rowCount() === 0) {
            Http::error('Team not found.', 404);
        }
        AuditLogger::record($actor, 'team.delete', 'team', (string) $id, []);
        Http::json(['ok' => true, 'id' => $id]);
    }

    public function submitReport(): never
    {
        RateLimitMiddleware::check('report_submit', 20);
        $user = AuthMiddleware::requireUser();
        $body = Http::jsonBody();
        $rawTargetType = Http::bodyString($body, 'targetType');
        $targetType = in_array($rawTargetType, ['mcq', 'chapter', 'team', 'other'], true) ? $rawTargetType : 'mcq';
        $message = substr(trim(Http::bodyString($body, 'message')), 0, 1000);
        if (mb_strlen($message) < 5) {
            Http::error('Please describe the issue (at least 5 characters).', 422);
        }
        $subjectId = substr(trim(Http::bodyString($body, 'subjectId')), 0, 64);
        $chapterId = max(0, Http::bodyInt($body, 'chapterId'));
        $itemRef = substr(trim(Http::bodyString($body, 'itemRef')), 0, 160);
        $reason = substr(trim(Http::bodyString($body, 'reason', 'mistake')), 0, 80);

        // Deduplication: same user + same target + same item within 24h → return existing report
        $pdo = Database::pdo();
        $sinceExpr = Database::driver() === 'mysql' ? 'DATE_SUB(NOW(), INTERVAL 1 DAY)' : "datetime('now', '-1 day')";
        $dupSql = "SELECT id, status FROM content_reports
                   WHERE reporter_id = :rid AND target_type = :tt AND subject_id = :sid
                     AND chapter_id = :chid AND item_ref = :iref
                     AND created_at >= {$sinceExpr}
                   ORDER BY created_at DESC LIMIT 1";
        $dupStmt = $pdo->prepare($dupSql);
        $dupStmt->execute([
            ':rid' => (int) $user['id'],
            ':tt' => $targetType,
            ':sid' => $subjectId,
            ':chid' => $chapterId,
            ':iref' => $itemRef,
        ]);
        $dup = $dupStmt->fetch();
        $deepLink = self::reportDeepLink($targetType, $subjectId, $chapterId, $itemRef);
        if ($dup) {
            Http::json([
                'ok' => true,
                'duplicate' => true,
                'reportId' => (int) $dup['id'],
                'status' => $dup['status'],
                'message' => 'You already reported this item. It is being reviewed.',
                'deepLink' => $deepLink,
            ], 200);
        } else {
            $pdo->prepare(
                'INSERT INTO content_reports (reporter_id, target_type, subject_id, chapter_id, item_ref, reason, message)
                 VALUES (:rid, :tt, :sid, :chid, :iref, :reason, :msg)'
            )->execute([
                ':rid' => (int) $user['id'],
                ':tt' => $targetType,
                ':sid' => $subjectId,
                ':chid' => $chapterId,
                ':iref' => $itemRef,
                ':reason' => $reason,
                ':msg' => $message,
            ]);
            $reportId = (int) $pdo->lastInsertId();
            AuditLogger::record($user, 'report.submit', 'report', (string) $reportId, [
                'target_type' => $targetType, 'subject_id' => $subjectId, 'chapter_id' => $chapterId,
            ]);
            Http::json([
                'ok' => true,
                'duplicate' => false,
                'reportId' => $reportId,
                'status' => 'pending',
                'message' => 'Report submitted. Thank you for helping us improve.',
                'deepLink' => $deepLink,
            ], 201);
        }
    }

    /**
     * Build a deep link to the reported content so moderators can jump straight to it.
     */
    private static function reportDeepLink(string $targetType, string $subjectId, int $chapterId, string $itemRef): string
    {
        $base = (string) (Env::get('APP_URL', '') ?? '');
        $base = rtrim($base, '/');
        switch ($targetType) {
            case 'mcq':
                return $base . '/mcq/' . rawurlencode($itemRef) . '?class=' . rawurlencode($subjectId) . '&chapter=' . $chapterId;
            case 'chapter':
                return $base . '/notes?class=' . rawurlencode($subjectId) . '&chapter=' . $chapterId;
            case 'team':
                return $base . '/team/' . rawurlencode($itemRef);
            default:
                return $base . '/notes?class=' . rawurlencode($subjectId) . '&chapter=' . $chapterId;
        }
    }

    public function myReports(): never
    {
        $user = AuthMiddleware::requireUser();
        $status = strtolower(trim((string) ($_GET['status'] ?? '')));
        $sql = 'SELECT r.id, r.target_type, r.subject_id, r.chapter_id, r.item_ref, r.reason, r.message, r.status, r.resolution_note, r.created_at
                FROM content_reports r WHERE r.reporter_id = :rid';
        $params = [':rid' => (int) $user['id']];
        if ($status !== '' && in_array($status, ['pending', 'approved', 'rejected', 'resolved'], true)) {
            $sql .= ' AND r.status = :st';
            $params[':st'] = $status;
        }
        $sql .= ' ORDER BY r.created_at DESC';
        $stmt = Database::pdo()->prepare($sql);
        $stmt->execute($params);
        $rows = $stmt->fetchAll();
        Http::json(['ok' => true, 'count' => count($rows), 'reports' => $rows]);
    }

    public function reports(): never
    {
        RoleMiddleware::requireCan('reports.list');
        $status = strtolower(trim((string) ($_GET['status'] ?? '')));
        $sql = 'SELECT r.id, r.target_type, r.subject_id, r.chapter_id, r.item_ref, r.reason, r.message, r.status, r.resolution_note, r.created_at,
                       u.name AS reporter_name
                FROM content_reports r LEFT JOIN users u ON u.id = r.reporter_id';
        $params = [];
        if (in_array($status, ['pending', 'approved', 'rejected', 'resolved'], true)) {
            $sql .= ' WHERE r.status = :st';
            $params[':st'] = $status;
        }
        $sql .= ' ORDER BY r.created_at DESC LIMIT 100';
        $stmt = Database::pdo()->prepare($sql);
        $stmt->execute($params);
        $rows = $stmt->fetchAll();
        Http::json(['ok' => true, 'count' => count($rows), 'reports' => $rows]);
    }

    public function resolveReport(): never
    {
        $actor = RoleMiddleware::requireCan('reports.resolve');
        $body = Http::jsonBody();
        $id = (int) ($body['reportId'] ?? 0);
        $st = strtolower(trim((string) ($body['status'] ?? 'resolved')));
        $note = substr(trim((string) ($body['note'] ?? '')), 0, 500);
        if ($id <= 0 || !in_array($st, ['approved', 'rejected', 'resolved'], true)) {
            Http::error('Valid reportId and status required.', 422);
        }
        $sql = Database::driver() === 'mysql'
            ? 'UPDATE content_reports SET status = :st, reviewed_by = :uid, resolution_note = :note, resolved_at = NOW() WHERE id = :id'
            : "UPDATE content_reports SET status = :st, reviewed_by = :uid, resolution_note = :note, resolved_at = datetime('now') WHERE id = :id";
        Database::pdo()->prepare($sql)->execute([':st' => $st, ':uid' => (int) $actor['id'], ':note' => $note, ':id' => $id]);
        AuditLogger::record($actor, 'report.resolve', 'report', (string) $id, ['status' => $st], null, $st);
        Http::json(['ok' => true, 'reportId' => $id, 'status' => $st]);
    }

    public function auditLogs(): never
    {
        RoleMiddleware::requireCan('audit.logs');
        $logs = Database::pdo()->query(
            'SELECT l.id, l.actor_user_id, l.actor_role, l.action, l.target_type, l.target_id, l.details_json, l.created_at,
                    u.name AS actor_name
             FROM admin_audit_logs l LEFT JOIN users u ON u.id = l.actor_user_id
             ORDER BY l.created_at DESC LIMIT 100'
        )->fetchAll();
        Http::json(['ok' => true, 'count' => count($logs), 'logs' => $logs]);
    }

    /**
     * GET /api/admin/community/reported
     * Lists non-deleted community messages flagged by students.
     */
    public function reportedCommunity(): never
    {
        RoleMiddleware::requireCan('reports.list');
        $rows = [];
        try {
            $rows = Database::pdo()->query(
                'SELECT cm.id, cm.group_id, cm.user_id, cm.content, cm.report_count, cm.created_at,
                        u.name AS author_name, g.code AS group_code, g.name AS group_name
                 FROM community_messages cm
                 LEFT JOIN users u ON u.id = cm.user_id
                 LEFT JOIN community_groups g ON g.id = cm.group_id
                 WHERE cm.is_deleted = 0 AND cm.report_count > 0
                 ORDER BY cm.report_count DESC, cm.created_at DESC LIMIT 60'
            )->fetchAll();
        } catch (\Throwable $e) {
            \App\Support\RequestLogger::log([], true, 'admin.operations.reportedCommunity: ' . $e->getMessage());
            $rows = [];
        }
        Http::json(['ok' => true, 'count' => count($rows), 'messages' => $rows]);
    }

    /**
     * POST /api/admin/community/action
     * Body: { messageId, action: 'dismiss'|'delete' }
     */
    public function moderateCommunity(): never
    {
        $actor = RoleMiddleware::requireCan('reports.resolve');
        $body = Http::jsonBody();
        $messageId = Http::bodyInt($body, 'messageId');
        $action = strtolower(trim(Http::bodyString($body, 'action')));
        if ($messageId <= 0 || !in_array($action, ['dismiss', 'delete'], true)) {
            Http::error('Valid messageId and action (dismiss|delete) required.', 422);
        }
        $pdo = Database::pdo();
        if ($action === 'delete') {
            $stmt = $pdo->prepare('UPDATE community_messages SET is_deleted = 1 WHERE id = :id');
        } else {
            $stmt = $pdo->prepare('UPDATE community_messages SET report_count = 0 WHERE id = :id');
        }
        $stmt->execute([':id' => $messageId]);
        if ($stmt->rowCount() === 0) {
            Http::error('Community message not found.', 404);
        }
        AuditLogger::record($actor, 'community.' . $action, 'community_message', (string) $messageId, []);
        Http::json(['ok' => true, 'messageId' => $messageId, 'action' => $action]);
    }

    /**
     * Mirror an admin notice into public/uploads/latest_notifications.json so both PHP and Android receive broadcasts.
     *
     * @param array<string, mixed> $notice
     */
    private function mirrorBroadcastNotification(array $notice): void
    {
        try {
            $dir = dirname(__DIR__, 2) . '/public/uploads';
            if (!is_dir($dir)) {
                @mkdir($dir, 0775, true);
            }
            $feedPath = $dir . '/latest_notifications.json';
            $items = [];
            if (is_file($feedPath)) {
                $decoded = json_decode((string) file_get_contents($feedPath), true);
                if (is_array($decoded['items'] ?? null)) {
                    $items = $decoded['items'];
                }
            }
            $entry = [
                'id' => (string) ($notice['id'] ?? ('notice-' . time())),
                'title' => (string) ($notice['titleEn'] ?? $notice['titleHi'] ?? 'Admin Notice'),
                'titleHi' => (string) ($notice['titleHi'] ?? $notice['titleEn'] ?? ''),
                'summary' => (string) ($notice['summaryEn'] ?? ''),
                'url' => (string) ($notice['url'] ?? '/feeds'),
                'source' => 'AbhyasOS Admin',
                'source_id' => 'admin-broadcast',
                'target_exam' => 'all',
                'category' => (string) ($notice['category'] ?? 'Official Update'),
                'priority' => 'high',
                'created_at' => gmdate('c'),
            ];
            array_unshift($items, $entry);
            $items = array_slice($items, 0, 40);
            @file_put_contents($feedPath, json_encode(['ok' => true, 'updated_at' => gmdate('c'), 'items' => $items], JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT));
        } catch (\Throwable $e) {
            // Best-effort broadcast mirror
            \App\Support\RequestLogger::log([], true, $e->getMessage());
        }
    }
}

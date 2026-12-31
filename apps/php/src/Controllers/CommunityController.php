<?php
declare(strict_types=1);

namespace App\Controllers;

use App\Config\Database;
use App\Config\Env;
use App\Middleware\AuthMiddleware;
use App\Middleware\RateLimitMiddleware;
use App\Middleware\RoleMiddleware;
use App\Support\AuditLogger;
use App\Support\Http;
use App\Support\TelegramMediaStorage;
use App\Support\UploadSecurity;

/**
 * Community chat: class-wise anonymous groups + threaded replies + moderation.
 *
 * Image upload priority:
 *   1. Cloudflare R2 (when R2_ACCOUNT_ID, R2_ACCESS_KEY, R2_SECRET_KEY are set)
 *   2. Local disk under public/uploads/ (validated by UploadSecurity + compressed via GD)
 *
 * Endpoints:
 *   GET    /api/v1/community/groups                  — list active groups (filter by class/subject/tier)
 *   POST   /api/v1/community/groups                  — create a new class group (auth required)
 *   PATCH  /api/v1/community/groups/:id              — lock/unlock/deactivate/rename group (staff only)
 *   GET    /api/v1/community/messages                — fetch messages for a group (paginated, anonymous)
 *   POST   /api/v1/community/messages                — post a message (JSON or multipart, auth required)
 *   POST   /api/v1/community/messages/:id/reply      — reply to a specific message (auth required)
 *   POST   /api/v1/community/messages/:id/report     — report a message (auth required)
 *   DELETE /api/v1/community/messages/:id            — soft-delete a message (staff only)
 *   POST   /api/v1/uploads                           — upload an image to local storage (auth required)
 */
final class CommunityController
{
    private const MAX_IMAGE_UPLOAD = 5_000_000; // 5 MB
    private const ALLOWED_IMAGE_MIMES = ['image/jpeg', 'image/png', 'image/webp'];
    private const ALLOWED_TIERS = ['foundation', 'board', 'neet', 'jee'];

    private static bool $r2Initialized = false;
    private static bool $r2Enabled = false;
    private static string $r2AccountId = '';
    private static string $r2AccessKey = '';
    private static string $r2SecretKey = '';
    private static string $r2Bucket = 'abhyasos-community';
    private static string $r2Endpoint = '';
    private static string $r2PublicBaseUrl = '';

    /** Initialize R2 configuration from env vars once. */
    public static function initR2Config(): void
    {
        if (self::$r2Initialized) {
            return;
        }
        self::$r2Initialized = true;
        self::$r2AccountId = trim(Env::get('R2_ACCOUNT_ID', ''));
        self::$r2AccessKey = trim(Env::get('R2_ACCESS_KEY', ''));
        self::$r2SecretKey = trim(Env::get('R2_SECRET_KEY', ''));
        self::$r2Bucket = trim(Env::get('R2_BUCKET', 'abhyasos-community')) ?: 'abhyasos-community';
        self::$r2PublicBaseUrl = rtrim(trim(Env::get('R2_PUBLIC_URL', '')), '/');
        self::$r2Enabled = self::$r2AccountId !== ''
            && self::$r2AccessKey !== ''
            && self::$r2SecretKey !== '';
        if (self::$r2Enabled) {
            self::$r2Endpoint = 'https://' . self::$r2AccountId . '.r2.cloudflarestorage.com';
        }
    }

    /**
     * Upload image with automatic storage selection:
     *   1. Cloudflare R2 (if configured)
     *   2. Multi-Bot Telegram Channel Pool (if configured)
     *   3. Local compressed disk storage fallback
     *
     * @param array<string, mixed> $file
     * @return array{url: string, mime: string, size: int}|null
     */
    private function uploadImageToStorage(array $file): ?array
    {
        self::initR2Config();
        if (self::$r2Enabled) {
            $r2 = $this->uploadToR2($file);
            if ($r2 !== null) {
                return $r2;
            }
        }
        if (TelegramMediaStorage::isEnabled()) {
            $localTmp = $this->uploadLocallyCompressed($file);
            $destPath = Env::baseDir() . '/public' . $localTmp['url'];
            $tg = TelegramMediaStorage::uploadPhoto($destPath, $localTmp['mime']);
            if ($tg !== null) {
                @unlink($destPath); // saved safely on Telegram pool, free server disk
                return ['url' => $tg['url'], 'mime' => $tg['mime'], 'size' => $tg['size']];
            }
            return $localTmp;
        }
        return $this->uploadLocallyCompressed($file);
    }

    /**
     * Upload validated image to Cloudflare R2 using AWS Signature Version 4.
     *
     * @param array<string, mixed> $file
     * @return array{url: string, mime: string, size: int}|null
     */
    private function uploadToR2(array $file): ?array
    {
        if (!function_exists('curl_init')) {
            return null;
        }
        $uploadDir = Env::baseDir() . '/public/uploads';
        if (!is_dir($uploadDir)) {
            @mkdir($uploadDir, 0755, true);
        }
        try {
            $security = new UploadSecurity([
                'uploadDir' => $uploadDir,
                'maxBytes' => self::MAX_IMAGE_UPLOAD,
            ]);
            $validated = $security->validate($file, self::ALLOWED_IMAGE_MIMES);
        } catch (\ValueError) {
            return null;
        }

        $tmpName = (string) $file['tmp_name'];
        $body = @file_get_contents($tmpName);
        if ($body === false || $body === '') {
            return null;
        }

        $mime = $validated['mime'];
        $ext = strtolower(pathinfo($validated['name'], PATHINFO_EXTENSION)) ?: 'jpg';
        $r2Key = 'community/chat_' . bin2hex(random_bytes(8)) . '.' . $ext;
        $host = self::$r2AccountId . '.r2.cloudflarestorage.com';
        $canonicalUri = '/' . rawurlencode(self::$r2Bucket) . '/' . str_replace('%2F', '/', rawurlencode($r2Key));
        $url = self::$r2Endpoint . $canonicalUri;

        $amzDate = gmdate('Ymd\THis\Z');
        $dateStamp = gmdate('Ymd');
        $region = 'auto';
        $service = 's3';
        $payloadHash = hash('sha256', $body);

        $canonicalHeaders = "content-type:{$mime}\n"
            . "host:{$host}\n"
            . "x-amz-content-sha256:{$payloadHash}\n"
            . "x-amz-date:{$amzDate}\n";
        $signedHeaders = 'content-type;host;x-amz-content-sha256;x-amz-date';
        $canonicalRequest = "PUT\n{$canonicalUri}\n\n{$canonicalHeaders}\n{$signedHeaders}\n{$payloadHash}";

        $credentialScope = "{$dateStamp}/{$region}/{$service}/aws4_request";
        $stringToSign = "AWS4-HMAC-SHA256\n{$amzDate}\n{$credentialScope}\n" . hash('sha256', $canonicalRequest);

        $kDate = hash_hmac('sha256', $dateStamp, 'AWS4' . self::$r2SecretKey, true);
        $kRegion = hash_hmac('sha256', $region, $kDate, true);
        $kService = hash_hmac('sha256', $service, $kRegion, true);
        $kSigning = hash_hmac('sha256', 'aws4_request', $kService, true);
        $signature = hash_hmac('sha256', $stringToSign, $kSigning);

        $authHeader = "AWS4-HMAC-SHA256 Credential=" . self::$r2AccessKey
            . "/{$credentialScope}, SignedHeaders={$signedHeaders}, Signature={$signature}";

        $ch = curl_init($url);
        if ($ch === false) {
            return null;
        }
        curl_setopt_array($ch, [
            CURLOPT_CUSTOMREQUEST => 'PUT',
            CURLOPT_POSTFIELDS => $body,
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_TIMEOUT => 15,
            CURLOPT_HTTPHEADER => [
                'Content-Type: ' . $mime,
                'Content-Length: ' . strlen($body),
                'Host: ' . $host,
                'x-amz-content-sha256: ' . $payloadHash,
                'x-amz-date: ' . $amzDate,
                'Authorization: ' . $authHeader,
            ],
        ]);

        curl_exec($ch);
        $httpCode = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);

        if ($httpCode >= 200 && $httpCode < 300) {
            $publicUrl = self::$r2PublicBaseUrl !== ''
                ? self::$r2PublicBaseUrl . '/' . $r2Key
                : $url;
            return [
                'url' => $publicUrl,
                'mime' => $mime,
                'size' => strlen($body),
            ];
        }

        return null;
    }

    /**
     * Validate with UploadSecurity, save to public/uploads/, and compress via GD when available.
     *
     * @param array<string, mixed> $file
     * @return array{url: string, mime: string, size: int}
     * @throws \ValueError on validation failure
     */
    private function uploadLocallyCompressed(array $file): array
    {
        $uploadDir = Env::baseDir() . '/public/uploads';
        if (!is_dir($uploadDir) && !@mkdir($uploadDir, 0755, true) && !is_dir($uploadDir)) {
            throw new \RuntimeException('Unable to create uploads directory.');
        }

        $security = new UploadSecurity([
            'uploadDir' => $uploadDir,
            'maxBytes' => self::MAX_IMAGE_UPLOAD,
        ]);
        $validated = $security->validate($file, self::ALLOWED_IMAGE_MIMES);
        $destPath = $validated['path'];
        $finalName = $validated['name'];
        $mime = $validated['mime'];

        if (!@move_uploaded_file((string) $file['tmp_name'], $destPath)) {
            throw new \RuntimeException('Failed to store uploaded image.');
        }

        // Compress with GD if available (never upscale, preserve aspect ratio).
        $this->compressImageInPlace($destPath, $mime);

        $size = is_file($destPath) ? (int) (filesize($destPath) ?: 0) : $validated['sizeBytes'];
        return [
            'url' => '/uploads/' . $finalName,
            'mime' => $mime,
            'size' => $size,
        ];
    }

    private function compressImageInPlace(string $path, string $mime): void
    {
        if (!extension_loaded('gd')) {
            return;
        }
        $maxWidth = 1080;
        $src = match ($mime) {
            'image/jpeg' => @imagecreatefromjpeg($path),
            'image/png' => @imagecreatefrompng($path),
            'image/webp' => function_exists('imagecreatefromwebp') ? @imagecreatefromwebp($path) : false,
            default => false,
        };
        if ($src === false) {
            return;
        }

        $origW = imagesx($src);
        $origH = imagesy($src);
        $target = $src;

        if ($origW > $maxWidth && $origH > 0) {
            $newW = $maxWidth;
            $newH = max(1, (int) round($origH * ($maxWidth / $origW)));
            $scaled = imagescale($src, $newW, $newH);
            if ($scaled !== false) {
                $target = $scaled;
            }
        }

        match ($mime) {
            'image/jpeg' => @imagejpeg($target, $path, 75),
            'image/png' => @imagepng($target, $path, 7),
            'image/webp' => function_exists('imagewebp') ? @imagewebp($target, $path, 78) : null,
            default => null,
        };
    }

    /** Reject unsafe imageUrl values; allow local /uploads/* paths or configured R2 https URLs. */
    private function sanitizeImageUrl(string $raw): ?string
    {
        $url = trim($raw);
        if ($url === '') {
            return null;
        }
        if (str_contains($url, '..') || str_contains($url, '\\') || str_contains($url, "\0")) {
            return null;
        }
        if (str_starts_with($url, '/uploads/')) {
            $filename = substr($url, strlen('/uploads/'));
            if ($filename !== '' && preg_match('/^[a-zA-Z0-9._-]+$/', $filename) === 1) {
                return '/uploads/' . $filename;
            }
            return null;
        }
        if (preg_match('#^/api/v1/media/tg/[a-zA-Z0-9_-]{1,32}/[a-zA-Z0-9_-]{10,200}$#', $url) === 1) {
            return $url;
        }
        self::initR2Config();
        if (str_starts_with($url, 'https://')) {
            if (self::$r2PublicBaseUrl !== '' && str_starts_with($url, self::$r2PublicBaseUrl . '/')) {
                return $url;
            }
            if (self::$r2Enabled && str_starts_with($url, self::$r2Endpoint . '/')) {
                return $url;
            }
        }
        return null;
    }

    private function isStaff(?array $user): bool
    {
        if ($user === null) {
            return false;
        }
        $role = RoleMiddleware::effectiveRole($user);
        return RoleMiddleware::capabilitiesFor($role) !== [];
    }

    public function listGroups(): never
    {
        RateLimitMiddleware::check('community_list', 60);
        $user = AuthMiddleware::optionalUser();
        $includeInactive = $this->isStaff($user) && ((string) ($_GET['include_inactive'] ?? '') === '1');

        $classId = strtolower(trim((string) ($_GET['class'] ?? '')));
        $subjectId = strtolower(trim((string) ($_GET['subject'] ?? '')));
        $tier = strtolower(trim((string) ($_GET['tier'] ?? '')));

        $clauses = [];
        $params = [];
        if (!$includeInactive) {
            $clauses[] = 'g.is_active = :active';
            $params[':active'] = 1;
        }
        if ($classId !== '') {
            $clauses[] = 'g.class_id = :class_id';
            $params[':class_id'] = substr($classId, 0, 24);
        }
        if ($subjectId !== '') {
            $clauses[] = 'g.subject_id = :subject_id';
            $params[':subject_id'] = substr($subjectId, 0, 64);
        }
        if ($tier !== '') {
            $clauses[] = 'g.tier = :tier';
            $params[':tier'] = substr($tier, 0, 24);
        }

        $whereSql = $clauses !== [] ? 'WHERE ' . implode(' AND ', $clauses) : '';
        $sql = "SELECT g.id, g.code, g.name, g.description, g.class_id, g.subject_id, g.tier,
                       g.is_active, g.is_locked, g.max_members, g.created_at,
                       (SELECT COUNT(*) FROM community_messages m WHERE m.group_id = g.id AND m.is_deleted = 0) AS msg_count
                FROM community_groups g
                {$whereSql}
                ORDER BY g.is_active DESC, g.created_at DESC
                LIMIT 100";

        $pdo = Database::pdo();
        $this->ensureDefaultGroups($pdo);
        $stmt = $pdo->prepare($sql);
        foreach ($params as $key => $val) {
            $stmt->bindValue($key, $val, is_int($val) ? \PDO::PARAM_INT : \PDO::PARAM_STR);
        }
        $stmt->execute();
        $groups = $stmt->fetchAll();

        Http::json([
            'ok' => true,
            'groups' => array_map(static fn (array $g): array => [
                'id' => (int) $g['id'],
                'code' => (string) ($g['code'] ?? ''),
                'name' => (string) $g['name'],
                'description' => (string) ($g['description'] ?? ''),
                'classId' => (string) $g['class_id'],
                'subjectId' => (string) $g['subject_id'],
                'tier' => (string) $g['tier'],
                'isActive' => (bool) $g['is_active'],
                'isLocked' => (bool) ($g['is_locked'] ?? 0),
                'messageCount' => (int) $g['msg_count'],
                'maxMembers' => (int) $g['max_members'],
                'createdAt' => (string) $g['created_at'],
            ], $groups),
        ]);
    }

    public function createGroup(): never
    {
        RateLimitMiddleware::check('community_create', 20);
        $user = AuthMiddleware::requireUser();
        $userId = (int) $user['id'];
        $body = Http::jsonBody();

        $name = trim((string) ($body['name'] ?? ''));
        $description = trim((string) ($body['description'] ?? ''));
        $classId = strtolower(trim((string) ($body['classId'] ?? $body['class'] ?? 'class12')));
        $subjectId = strtolower(trim((string) ($body['subjectId'] ?? $body['subject'] ?? 'physics')));
        $tier = strtolower(trim((string) ($body['tier'] ?? 'board')));

        if (mb_strlen($name) < 2) {
            Http::error('Group name must be at least 2 characters.', 422);
        }
        if (mb_strlen($name) > 120) {
            Http::error('Group name must not exceed 120 characters.', 422);
        }
        if (!in_array($tier, self::ALLOWED_TIERS, true)) {
            $tier = 'board';
        }
        $classId = substr($classId !== '' ? $classId : 'class12', 0, 24);
        $subjectId = substr($subjectId !== '' ? $subjectId : 'physics', 0, 64);
        $description = mb_substr($description, 0, 255);

        $pdo = Database::pdo();
        $check = $pdo->prepare(
            'SELECT id FROM community_groups WHERE name = :name AND class_id = :cid AND subject_id = :sid AND is_active = 1 LIMIT 1'
        );
        $check->execute([':name' => $name, ':cid' => $classId, ':sid' => $subjectId]);
        if ($check->fetchColumn() !== false) {
            Http::error('A group with this name already exists for this class & subject.', 422);
        }

        $code = $this->generateUniqueGroupCode($pdo);
        $pdo->beginTransaction();
        try {
            $ins = $pdo->prepare(
                'INSERT INTO community_groups (code, name, description, class_id, subject_id, tier, owner_user_id, max_members)
                 VALUES (:code, :name, :desc, :cid, :sid, :tier, :owner, :maxm)'
            );
            $ins->execute([
                ':code' => $code,
                ':name' => $name,
                ':desc' => $description !== '' ? $description : null,
                ':cid' => $classId,
                ':sid' => $subjectId,
                ':tier' => $tier,
                ':owner' => $userId,
                ':maxm' => 50,
            ]);
            $groupId = (int) $pdo->lastInsertId();
            $pdo->commit();
        } catch (\Throwable $e) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            throw $e;
        }

        Http::json([
            'ok' => true,
            'group' => [
                'id' => $groupId,
                'code' => $code,
                'name' => $name,
                'description' => $description,
                'classId' => $classId,
                'subjectId' => $subjectId,
                'tier' => $tier,
                'isActive' => true,
                'isLocked' => false,
                'messageCount' => 0,
                'maxMembers' => 50,
            ],
        ], 201);
    }

    /** Staff moderation endpoint: toggle is_active / is_locked or update name/description. */
    public function updateGroup(int $groupId): never
    {
        RateLimitMiddleware::check('community_mod', 30);
        $actor = RoleMiddleware::requireStaff();

        if ($groupId <= 0) {
            Http::error('Group ID required.', 400);
        }
        $body = Http::jsonBody();
        $pdo = Database::pdo();

        $exists = $pdo->prepare('SELECT id FROM community_groups WHERE id = :id LIMIT 1');
        $exists->execute([':id' => $groupId]);
        if ($exists->fetchColumn() === false) {
            Http::error('Group not found.', 404);
        }

        $sets = [];
        $params = [':id' => $groupId];

        if (array_key_exists('name', $body)) {
            $name = trim((string) $body['name']);
            if (mb_strlen($name) < 2 || mb_strlen($name) > 120) {
                Http::error('Group name must be 2–120 characters.', 422);
            }
            $sets[] = 'name = :name';
            $params[':name'] = $name;
        }
        if (array_key_exists('description', $body)) {
            $desc = mb_substr(trim((string) $body['description']), 0, 255);
            $sets[] = 'description = :desc';
            $params[':desc'] = $desc !== '' ? $desc : null;
        }
        if (array_key_exists('isActive', $body)) {
            $sets[] = 'is_active = :is_active';
            $params[':is_active'] = !empty($body['isActive']) ? 1 : 0;
        }
        if (array_key_exists('isLocked', $body)) {
            $sets[] = 'is_locked = :is_locked';
            $params[':is_locked'] = !empty($body['isLocked']) ? 1 : 0;
        }

        if ($sets === []) {
            Http::error('No valid fields supplied to update.', 422);
        }

        $stmt = $pdo->prepare('UPDATE community_groups SET ' . implode(', ', $sets) . ' WHERE id = :id');
        foreach ($params as $key => $val) {
            $stmt->bindValue($key, $val, is_int($val) ? \PDO::PARAM_INT : ($val === null ? \PDO::PARAM_NULL : \PDO::PARAM_STR));
        }
        $stmt->execute();

        $auditDetails = [];
        foreach ($params as $k => $v) {
            if ($k !== ':id') {
                $auditDetails[ltrim($k, ':')] = $v;
            }
        }
        AuditLogger::record($actor, 'community.group_update', 'community_group', (string) $groupId, $auditDetails);

        Http::json(['ok' => true, 'groupId' => $groupId]);
    }

    public function listMessages(): never
    {
        RateLimitMiddleware::check('community_msgs', 60);
        $user = AuthMiddleware::optionalUser();
        $isStaff = $this->isStaff($user);

        $groupId = (int) ($_GET['group'] ?? 0);
        $parentParam = isset($_GET['parent']) ? trim((string) $_GET['parent']) : '';
        $includeDeleted = $isStaff && ((string) ($_GET['include_deleted'] ?? '') === '1');
        $limit = max(1, min((int) ($_GET['limit'] ?? 50), 200));
        $offset = max(0, (int) ($_GET['offset'] ?? 0));

        if ($groupId <= 0) {
            Http::error('Group ID required.', 400);
        }

        $pdo = Database::pdo();
        $gStmt = $pdo->prepare(
            'SELECT id, name, class_id, subject_id, tier, is_active, is_locked
             FROM community_groups WHERE id = :gid LIMIT 1'
        );
        $gStmt->execute([':gid' => $groupId]);
        $group = $gStmt->fetch();
        if (!is_array($group) || (!$isStaff && empty($group['is_active']))) {
            Http::error('Group not found or inactive.', 404);
        }

        $clauses = ['gm.group_id = :gid'];
        $params = [':gid' => $groupId];

        if (!$includeDeleted) {
            $clauses[] = 'gm.is_deleted = 0';
        }
        if ($parentParam !== '' && $parentParam !== 'all') {
            $parentId = (int) $parentParam;
            if ($parentId > 0) {
                $clauses[] = 'gm.parent_message_id = :pid';
                $params[':pid'] = $parentId;
            } else {
                $clauses[] = 'gm.parent_message_id IS NULL';
            }
        } elseif ($parentParam === '') {
            $clauses[] = 'gm.parent_message_id IS NULL';
        }

        $whereSql = implode(' AND ', $clauses);

        $countStmt = $pdo->prepare("SELECT COUNT(*) FROM community_messages gm WHERE {$whereSql}");
        foreach ($params as $k => $v) {
            $countStmt->bindValue($k, $v, \PDO::PARAM_INT);
        }
        $countStmt->execute();
        $total = (int) $countStmt->fetchColumn();

        $viewerId = is_array($user) ? (int) ($user['id'] ?? 0) : 0;
        $sql = "SELECT gm.id, gm.group_id, gm.user_id, gm.parent_message_id,
                       gm.content, gm.image_url, gm.is_deleted, gm.report_count, gm.created_at,
                       (SELECT COUNT(*) FROM community_messages r
                        WHERE r.parent_message_id = gm.id AND r.is_deleted = 0) AS reply_count
                FROM community_messages gm
                WHERE {$whereSql}
                ORDER BY gm.created_at ASC, gm.id ASC
                LIMIT :limit OFFSET :offset";

        $stmt = $pdo->prepare($sql);
        foreach ($params as $k => $v) {
            $stmt->bindValue($k, $v, \PDO::PARAM_INT);
        }
        $stmt->bindValue(':limit', $limit, \PDO::PARAM_INT);
        $stmt->bindValue(':offset', $offset, \PDO::PARAM_INT);
        $stmt->execute();
        $messages = $stmt->fetchAll();

        $anonymousMessages = array_map(static fn (array $m): array => [
            'id' => (int) $m['id'],
            'content' => (string) ($m['content'] ?? ''),
            'imageUrl' => (string) ($m['image_url'] ?? ''),
            'createdAt' => (string) $m['created_at'],
            'parentMessageId' => $m['parent_message_id'] !== null ? (int) $m['parent_message_id'] : null,
            'replyCount' => (int) ($m['reply_count'] ?? 0),
            'isDeleted' => (bool) ($m['is_deleted'] ?? 0),
            'isMine' => $isStaff || ($viewerId > 0 && (int) ($m['user_id'] ?? 0) === $viewerId),
            'reportCount' => $isStaff ? (int) ($m['report_count'] ?? 0) : 0,
            'senderName' => '',
        ], $messages);

        Http::json([
            'ok' => true,
            'group' => [
                'id' => (int) $group['id'],
                'name' => (string) $group['name'],
                'classId' => (string) $group['class_id'],
                'subjectId' => (string) $group['subject_id'],
                'tier' => (string) $group['tier'],
                'isActive' => (bool) $group['is_active'],
                'isLocked' => (bool) ($group['is_locked'] ?? 0),
            ],
            'messages' => $anonymousMessages,
            'total' => $total,
            'limit' => $limit,
            'offset' => $offset,
            'hasMore' => ($offset + count($anonymousMessages)) < $total,
        ]);
    }

    public function postMessage(?int $routeParentId = null): never
    {
        RateLimitMiddleware::check('community_post', 30);
        $user = AuthMiddleware::requireUser();
        $userId = (int) $user['id'];

        $contentType = strtolower(Http::header('Content-Type'));
        $isMultipartOrForm = str_contains($contentType, 'multipart/form-data')
            || str_contains($contentType, 'application/x-www-form-urlencoded');
        $body = $isMultipartOrForm ? $_POST : Http::jsonBody();

        $groupId = (int) ($body['groupId'] ?? $body['group'] ?? 0);
        $content = trim((string) ($body['content'] ?? ''));
        $parentMessageId = $routeParentId !== null && $routeParentId > 0
            ? $routeParentId
            : (int) ($body['parentMessageId'] ?? $body['parent'] ?? 0);

        if ($groupId <= 0) {
            Http::error('Group ID required.', 400);
        }
        if (mb_strlen($content) > 2000) {
            Http::error('Message content must not exceed 2000 characters.', 422);
        }

        // Handle image upload (file upload takes precedence, else sanitized imageUrl).
        $imageUrl = null;
        if (isset($_FILES['image']) && is_array($_FILES['image']) && (int) ($_FILES['image']['error'] ?? UPLOAD_ERR_NO_FILE) === UPLOAD_ERR_OK) {
            try {
                $uploaded = $this->uploadImageToStorage($_FILES['image']);
            } catch (\ValueError $e) {
                Http::error($e->getMessage(), 422);
            }
            if ($uploaded === null) {
                Http::error('Image upload failed. Please try again.', 422);
            }
            $imageUrl = $uploaded['url'];
        } elseif (!empty($body['imageUrl'])) {
            $sanitized = $this->sanitizeImageUrl((string) $body['imageUrl']);
            if ($sanitized === null) {
                Http::error('Invalid image URL.', 422);
            }
            $imageUrl = $sanitized;
        }

        if ($content === '' && $imageUrl === null) {
            Http::error('Message content or an image is required.', 422);
        }
        if ($content !== '') {
            $safetyErr = $this->checkContentSafety($content);
            if ($safetyErr !== null) {
                Http::error($safetyErr, 422);
            }
        }

        $pdo = Database::pdo();
        $gStmt = $pdo->prepare(
            'SELECT id, is_active, is_locked FROM community_groups WHERE id = :gid LIMIT 1'
        );
        $gStmt->execute([':gid' => $groupId]);
        $group = $gStmt->fetch();
        if (!is_array($group) || empty($group['is_active'])) {
            Http::error('Group not found or inactive.', 404);
        }
        if (!empty($group['is_locked']) && !$this->isStaff($user)) {
            Http::error('This group is currently locked by moderators.', 403);
        }

        if ($parentMessageId > 0) {
            $pStmt = $pdo->prepare(
                'SELECT id FROM community_messages WHERE id = :pid AND group_id = :gid AND is_deleted = 0 LIMIT 1'
            );
            $pStmt->execute([':pid' => $parentMessageId, ':gid' => $groupId]);
            if ($pStmt->fetchColumn() === false) {
                Http::error('Parent message not found in this group.', 404);
            }
        }

        $pdo->beginTransaction();
        try {
            $ins = $pdo->prepare(
                'INSERT INTO community_messages (group_id, user_id, parent_message_id, content, image_url)
                 VALUES (:gid, :uid, :pid, :content, :image)'
            );
            $ins->execute([
                ':gid' => $groupId,
                ':uid' => $userId,
                ':pid' => $parentMessageId > 0 ? $parentMessageId : null,
                ':content' => $content,
                ':image' => $imageUrl,
            ]);
            $messageId = (int) $pdo->lastInsertId();
            $pdo->commit();
        } catch (\Throwable $e) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            throw $e;
        }

        Http::json([
            'ok' => true,
            'message' => [
                'id' => $messageId,
                'content' => $content,
                'imageUrl' => (string) ($imageUrl ?? ''),
                'createdAt' => gmdate('Y-m-d H:i:s'),
                'parentMessageId' => $parentMessageId > 0 ? $parentMessageId : null,
                'replyCount' => 0,
                'senderName' => '',
            ],
        ], 201);
    }

    public function postReply(int $parentMessageId): never
    {
        $this->postMessage($parentMessageId);
    }

    /** Report an abusive/spam message so moderators can review it. */
    public function reportMessage(int $messageId): never
    {
        RateLimitMiddleware::check('community_report', 20);
        AuthMiddleware::requireUser();

        if ($messageId <= 0) {
            Http::error('Message ID required.', 400);
        }
        $pdo = Database::pdo();
        $stmt = $pdo->prepare(
            'UPDATE community_messages SET report_count = report_count + 1 WHERE id = :id AND is_deleted = 0'
        );
        $stmt->execute([':id' => $messageId]);
        if ($stmt->rowCount() === 0) {
            Http::error('Message not found.', 404);
        }
        // Auto-hide message after 3+ reports until moderator reviews
        $cntStmt = $pdo->prepare('SELECT report_count FROM community_messages WHERE id = :id LIMIT 1');
        $cntStmt->execute([':id' => $messageId]);
        $reportCount = (int) $cntStmt->fetchColumn();
        $autoHidden = false;
        if ($reportCount >= 3) {
            $hide = $pdo->prepare('UPDATE community_messages SET is_deleted = 1 WHERE id = :id');
            $hide->execute([':id' => $messageId]);
            $autoHidden = true;
        }
        Http::json(['ok' => true, 'messageId' => $messageId, 'reportCount' => $reportCount, 'autoHidden' => $autoHidden]);
    }

    /**
     * Lightweight server-side safety filter for abusive words, phone numbers,
     * and spam/phishing links (EN + Hindi/Hinglish normalized).
     */
    private function checkContentSafety(string $text): ?string
    {
        $raw = mb_strtolower($text, 'UTF-8');
        // Block raw phone numbers / WhatsApp / Telegram spam links
        if (preg_match('/(?:(?:\+?91[\s\-]?)?[6-9]\d{9})\b/', $raw) === 1) {
            return 'Privacy rule: phone numbers are not allowed in anonymous community chat.';
        }
        if (preg_match('/(chat\.whatsapp\.com|wa\.me\/|t\.me\/|telegram\.me\/|bit\.ly\/|tinyurl\.com\/)/i', $raw) === 1) {
            return 'External group invite or shortened spam links are blocked.';
        }
        // Collapse separators & basic leetspeak for profanity check
        $norm = strtr($raw, ['0' => 'o', '1' => 'i', '3' => 'e', '4' => 'a', '@' => 'a', '$' => 's', '!' => 'i']);
        $norm = preg_replace('/[^a-z\x{0900}-\x{097F}\s]/u', '', $norm) ?? $norm;
        $compact = preg_replace('/\s+/', '', $norm) ?? $norm;
        $blockedEn = [
            'fuck', 'bitch', 'asshole', 'bastard', 'slut', 'whore', 'porn', 'nude', 'nudity', 'sexchat',
            'madarchod', 'bhenchod', 'behenchod', 'chutiya', 'bhosdike', 'harami', 'kamina', 'gandu',
            'randi', 'lauda', 'lund', 'kutta',
        ];
        foreach ($blockedEn as $word) {
            if (preg_match('/\b' . preg_quote($word, '/') . '\w*\b/u', $norm) === 1 || (strlen($word) >= 5 && str_contains($compact, $word))) {
                return 'Message blocked by AbhyasOS safety filter (inappropriate language).';
            }
        }
        $blockedHi = ['मादरचोद', 'बहनचोद', 'चूतिया', 'भोसड़ी', 'रंडी', 'गांडू', 'हरामी', 'कमीना'];
        foreach ($blockedHi as $hw) {
            if (str_contains($raw, $hw)) {
                return 'Message blocked by AbhyasOS safety filter (inappropriate language).';
            }
        }
        return null;
    }

    /** Soft-delete a message (owner can delete own message; staff/admin can delete any). */
    public function deleteMessage(int $messageId): never
    {
        RateLimitMiddleware::check('community_mod', 30);
        $actor = AuthMiddleware::requireUser();
        $isStaff = $this->isStaff($actor);

        if ($messageId <= 0) {
            Http::error('Message ID required.', 400);
        }
        $pdo = Database::pdo();
        $chk = $pdo->prepare('SELECT id, user_id FROM community_messages WHERE id = :id AND is_deleted = 0 LIMIT 1');
        $chk->execute([':id' => $messageId]);
        $row = $chk->fetch();
        if (!is_array($row)) {
            Http::error('Message not found.', 404);
        }
        if (!$isStaff && (int) ($row['user_id'] ?? 0) !== (int) ($actor['id'] ?? 0)) {
            Http::error('You can only delete your own messages.', 403);
        }
        $stmt = $pdo->prepare('UPDATE community_messages SET is_deleted = 1 WHERE id = :id');
        $stmt->execute([':id' => $messageId]);
        if ($isStaff) {
            AuditLogger::record($actor, 'community.message_delete', 'community_message', (string) $messageId, ['isDeleted' => true]);
        }
        Http::json(['ok' => true, 'messageId' => $messageId]);
    }

    public function uploadImage(): never
    {
        RateLimitMiddleware::check('upload_image', 20);
        AuthMiddleware::requireUser();

        $file = $_FILES['file'] ?? $_FILES['image'] ?? null;
        if (!is_array($file) || (int) ($file['error'] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_OK) {
            Http::error('No file uploaded.', 400);
        }

        try {
            $result = $this->uploadImageToStorage($file);
            if ($result === null) {
                Http::error('Image upload failed.', 500);
            }
        } catch (\ValueError $e) {
            Http::error($e->getMessage(), 422);
        } catch (\Throwable $e) {
            Http::error('Image upload failed.', 500);
        }

        Http::json([
            'ok' => true,
            'url' => $result['url'],
            'mime' => $result['mime'],
            'size' => $result['size'],
        ], 201);
    }

    /** GET /api/v1/media/tg/{botId}/{fileId} — Token-safe Telegram media proxy */
    public function telegramMedia(string $botId, string $fileId): never
    {
        TelegramMediaStorage::streamMedia($botId, $fileId);
    }

    /** GET /api/admin/telegram/status — Masked multi-bot pool health report */
    public function telegramStatus(): never
    {
        RoleMiddleware::requireStaff();
        Http::json(TelegramMediaStorage::statusReport());
    }

    private function generateUniqueGroupCode(\PDO $pdo): string
    {
        $alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
        for ($attempt = 0; $attempt < 12; $attempt++) {
            $code = '';
            for ($i = 0; $i < 6; $i++) {
                $code .= $alphabet[random_int(0, strlen($alphabet) - 1)];
            }
            $cStmt = $pdo->prepare('SELECT 1 FROM community_groups WHERE code = :code LIMIT 1');
            $cStmt->execute([':code' => $code]);
            if ($cStmt->fetchColumn() === false) {
                return $code;
            }
        }
        return strtoupper(bin2hex(random_bytes(3)));
    }

    /**
     * Idempotently seeds canonical student doubt rooms when community_groups is empty
     * so fresh SQLite/MySQL installs work immediately in both Web Portal and Android preview.
     */
    private function ensureDefaultGroups(\PDO $pdo): void
    {
        try {
            $count = (int) $pdo->query('SELECT COUNT(*) FROM community_groups')->fetchColumn();
            if ($count > 0) {
                return;
            }
            $defaults = [
                ['BSEB10', 'class10', 'science', 'board', 'Class 10 Board Doubts (BSEB/CBSE)', 'Science, Maths, SST & Hindi/English matric doubts.'],
                ['BSEB12S', 'class12', 'physics', 'board', 'Class 12 Science (PCM / PCB)', 'Physics, Chemistry, Biology & Maths inter doubts.'],
                ['BSEB12A', 'class12', 'history', 'board', 'Class 12 Arts & Humanities', 'History, Geography, Political Science & Urdu/Hindi.'],
                ['NEET27', 'class12', 'biology', 'neet', 'NEET UG 2027 Prep Room', 'NCERT Biology, Chemistry & Physics PYQ doubts.'],
                ['JEE27', 'class12', 'mathematics', 'jee', 'JEE Main 2027 Prep Room', 'Numerical solving, Calculus, Mechanics & Organic.'],
                ['FND69', 'class9', 'mathematics', 'foundation', 'Class 6–9 Foundation & JNVST', 'Navodaya, Sainik School, NMMS & Olympiad doubts.'],
            ];
            $ins = $pdo->prepare(
                'INSERT INTO community_groups (code, class_id, subject_id, tier, name, description, owner_user_id, is_active, is_locked, max_members)
                 VALUES (:code, :cid, :sid, :tier, :name, :desc, NULL, 1, 0, 200)'
            );
            foreach ($defaults as [$code, $cid, $sid, $tier, $name, $desc]) {
                $ins->execute([
                    ':code' => $code,
                    ':cid' => $cid,
                    ':sid' => $sid,
                    ':tier' => $tier,
                    ':name' => $name,
                    ':desc' => $desc,
                ]);
            }
        } catch (\Throwable) {
            // Leave silently if table is not yet initialized.
        }
    }
}

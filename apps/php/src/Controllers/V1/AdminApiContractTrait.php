<?php
declare(strict_types=1);

namespace App\Controllers\V1;

use App\Config\Database;
use App\Middleware\AuthMiddleware;
use App\Support\AdminContract;
use App\Support\AuditLogger;
use App\Support\SharedAuth;
use App\Support\Http;
use PDO;

/**
 * Phase 0 — Shared Admin API handlers (/api/v1/admin/*) for AdminApiController.
 */
trait AdminApiContractTrait
{
    // ------------------------------------------------------------------
    // Phase 0 — Shared Admin API handlers (/api/v1/admin/*)
    // ------------------------------------------------------------------

    /** GET /api/v1/admin/contract — machine-readable Phase-0 contract discovery (public). */
    public function adminContract(): never
    {
        Http::json(AdminContract::envelope([
            'basePath' => AdminContract::API_BASE,
            'phase' => '0 — Shared Foundation & Cross-Platform Contract',
            'auth' => [
                'php' => 'Session cookie (CSRF on mutations) or Authorization: Bearer <PHP JWT>',
                'firebase' => 'Authorization: Bearer <verified Firebase ID token>; PHP capabilities only via verified account_links row',
                'identityRule' => 'Typed ids only (php_user:<id>, firebase_uid:<uid>). Email is never used to merge identities.',
            ],
            'errors' => '{ ok: false, error: string, details?: array } — 401 unauthenticated, 403 capability, 404 not found, 409 conflict, 422 validation',
            'pagination' => '{ page, limit, total, totalPages } via meta',
            'revision' => 'Editable resources carry revision = AdminContract::revisionFor(value) (sha256 content hash); send it back to detect stale edits.',
            'endpoints' => [
                ['path' => '/api/v1/admin/contract', 'method' => 'GET', 'auth' => 'public', 'description' => 'This discovery document.'],
                ['path' => '/api/v1/admin/ownership', 'method' => 'GET', 'auth' => 'public', 'description' => 'Canonical data ownership registry (0.2) + migration rules.'],
                ['path' => '/api/v1/admin/schemas', 'method' => 'GET', 'auth' => 'authenticated actor', 'description' => 'Versioned schema registry index (0.5).'],
                ['path' => '/api/v1/admin/schemas/{name}', 'method' => 'GET', 'auth' => 'authenticated actor', 'description' => 'One schema descriptor: builder_layout, theme_tokens, content_workflow, roles, media, chapter, notice, audit_event, account_link, actor.'],
                ['path' => '/api/v1/admin/me', 'method' => 'GET', 'auth' => 'PHP session/JWT or verified Firebase ID token', 'description' => 'Resolved actor: typed id, role, capabilities, can-map (0.4).'],
                ['path' => '/api/v1/admin/audit', 'method' => 'GET', 'auth' => 'requireCan(audit.logs)', 'filters' => ['action', 'source', 'page', 'limit'], 'description' => 'Unified audit envelope read (0.5).'],
                ['path' => '/api/v1/admin/account-links', 'method' => 'GET', 'auth' => 'PHP session/JWT', 'description' => 'List caller PHP user verified Firebase links.'],
                ['path' => '/api/v1/admin/account-links', 'method' => 'POST', 'auth' => 'PHP session/JWT (actor) + verified Firebase ID token in body', 'body' => '{ idToken }', 'description' => 'Create explicit verified link. Never inferred from email.'],
            ],
            'sameReleaseRule' => AdminContract::sameReleaseRule(),
        ]));
    }

    /** GET /api/v1/admin/ownership — canonical owners + additive migration rules (0.2). */
    public function adminOwnership(): never
    {
        Http::json(AdminContract::envelope([
            'ownership' => AdminContract::ownership(),
            'migrationRules' => AdminContract::migrationRules(),
        ]));
    }

    /** GET /api/v1/admin/schemas[/{name}] — versioned schema registry (0.5). */
    public function adminSchemas(string $resource): never
    {
        SharedAuth::requireActor();
        $providers = AdminContract::schemaProviders();
        $name = '';
        if (str_starts_with($resource, 'admin/schemas/')) {
            $name = trim(substr($resource, strlen('admin/schemas/')), '/');
        }
        if ($name === '') {
            $index = [];
            foreach (array_keys($providers) as $key) {
                $index[] = ['name' => $key, 'path' => '/api/v1/admin/schemas/' . $key];
            }
            Http::json(AdminContract::envelope(['schemas' => $index]));
        }
        if (!isset($providers[$name])) {
            Http::error('Unknown schema: ' . $name . '.', 404);
        }
        Http::json(AdminContract::envelope(['schema' => ['name' => $name] + $providers[$name]()]));
    }

    /** GET /api/v1/admin/me — resolved shared actor (0.4). */
    public function adminMe(): never
    {
        $actor = SharedAuth::requireActor();
        Http::json(AdminContract::envelope([
            'actor' => SharedAuth::publicActor($actor),
            'via' => (string) ($actor['via'] ?? ($actor['actorType'] === 'php_user' ? 'php' : 'firebase-unlinked')),
        ]));
    }

    /** GET /api/v1/admin/audit — unified audit envelope (0.5). Filters: ?action, ?source, ?page, ?limit */
    public function adminAudit(): never
    {
        SharedAuth::requireSharedCan('audit.logs');
        $pdo = Database::pdo();
        $action = substr(trim((string) ($_GET['action'] ?? '')), 0, 80);
        $source = strtolower(trim((string) ($_GET['source'] ?? '')));
        if ($source !== '' && !in_array($source, ['php', 'android', 'shared'], true)) {
            Http::error('Invalid source filter. Use php, android, or shared.', 422);
        }
        $where = [];
        $params = [];
        if ($action !== '') {
            $where[] = 'action = :action';
            $params[':action'] = $action;
        }
        [$page, $limit] = $this->pageLimit();
        $params[':limit'] = $limit;
        $params[':offset'] = ($page - 1) * $limit;
        $fragment = $where !== [] ? ' WHERE ' . implode(' AND ', $where) : '';
        $sourceFragment = $source !== '' ? ($fragment === '' ? ' WHERE ' : ' AND ') . 'source = :source' : '';
        if ($source !== '') {
            $params[':source'] = $source;
        }
        $runQuery = static function (PDO $pdo, string $fragment, string $sourceFragment, array $params) use ($page, $limit): array {
            $countStmt = $pdo->prepare('SELECT COUNT(*) FROM admin_audit_logs' . $fragment . $sourceFragment);
            $countStmt->execute(array_filter($params, static fn ($k): bool => $k !== ':limit' && $k !== ':offset', ARRAY_FILTER_USE_KEY));
            $total = (int) $countStmt->fetchColumn();
            $stmt = $pdo->prepare(
                'SELECT id, actor_user_id, actor_role, actor_type, source, action, target_type, target_id, details_json, request_id, created_at
                 FROM admin_audit_logs' . $fragment . $sourceFragment . ' ORDER BY created_at DESC, id DESC LIMIT :limit OFFSET :offset'
            );
            $stmt->execute($params);
            $items = [];
            foreach ($stmt->fetchAll() as $row) {
                $items[] = AuditLogger::normalizeRow($row);
            }
            return ['items' => $items, 'total' => $total];
        };
        try {
            $result = $runQuery($pdo, $fragment, $sourceFragment, $params);
        } catch (\Throwable $e) {
            // Pre-migration DB without actor_type/source columns — log and retry without source.
            \App\Support\RequestLogger::log([], true, 'adminAudit source column missing: ' . $e->getMessage());
            $paramsNoSource = $params;
            unset($paramsNoSource[':source']);
            $result = $runQuery($pdo, $fragment, '', $paramsNoSource);
        }
        Http::json(AdminContract::envelope([
            'items' => $result['items'],
            'meta' => $this->meta($page, $limit, $result['total']),
        ]));
    }

    /** GET /api/v1/admin/account-links — caller PHP user's verified links. */
    public function adminAccountLinksList(): never
    {
        $user = AuthMiddleware::requireUser();
        $stmt = Database::pdo()->prepare(
            'SELECT php_user_id, firebase_uid, email_at_link, status, created_at, verified_at FROM account_links WHERE php_user_id = :uid ORDER BY created_at DESC'
        );
        $stmt->execute([':uid' => (int) $user['id']]);
        $items = [];
        foreach ($stmt->fetchAll() as $row) {
            $items[] = [
                'phpUserId' => (int) $row['php_user_id'],
                'firebaseUid' => (string) $row['firebase_uid'],
                'actorId' => 'firebase_uid:' . (string) $row['firebase_uid'],
                'emailAtLink' => (string) $row['email_at_link'],
                'status' => (string) $row['status'],
                'createdAt' => (string) $row['created_at'],
                'verifiedAt' => (string) $row['verified_at'],
            ];
        }
        Http::json(AdminContract::envelope(['items' => $items]));
    }

    /**
     * POST /api/v1/admin/account-links — explicit verified identity bridge (0.4).
     * Body: { idToken } presented ALONGSIDE the authenticated PHP credential.
     * Both sides are proven in this one request; email equality is never the proof.
     */
    public function adminAccountLinkCreate(): never
    {
        $user = AuthMiddleware::requireUser();
        $body = Http::jsonBody();
        $idToken = trim((string) ($body['idToken'] ?? ''));
        if ($idToken === '') {
            Http::error('idToken (verified Firebase ID token) is required.', 422);
        }
        $identity = SharedAuth::verifyFirebaseIdToken($idToken);
        if ($identity === null) {
            Http::error('Unable to verify Firebase ID token.', 401);
        }

        $pdo = Database::pdo();
        $phpUserId = (int) $user['id'];
        $stmt = $pdo->prepare('SELECT php_user_id, firebase_uid, status FROM account_links WHERE firebase_uid = :uid OR php_user_id = :pid LIMIT 1');
        $stmt->execute([':uid' => $identity['uid'], ':pid' => $phpUserId]);
        $existing = $stmt->fetch();
        if (is_array($existing)) {
            $samePair = (int) $existing['php_user_id'] === $phpUserId
                && (string) $existing['firebase_uid'] === $identity['uid']
                && (string) $existing['status'] === 'verified';
            if ($samePair) {
                Http::json(AdminContract::envelope([
                    'alreadyLinked' => true,
                    'link' => ['phpUserId' => $phpUserId, 'firebaseUid' => $identity['uid'], 'actorId' => 'firebase_uid:' . $identity['uid']],
                ]));
            }
            Http::error('This PHP account or Firebase UID is already linked to a different counterpart. Unlinking is an operator action.', 409);
        }

        $ins = $pdo->prepare(
            "INSERT INTO account_links (php_user_id, firebase_uid, email_at_link, status) VALUES (:pid, :uid, :email, 'verified')"
        );
        $ins->execute([':pid' => $phpUserId, ':uid' => $identity['uid'], ':email' => $identity['email']]);

        $actor = SharedAuth::actorFromPhpUser($user, $identity['uid']);
        AuditLogger::recordShared($actor, 'account.link', 'account_link', $identity['uid'], [
            'emailAtLink' => $identity['email'],
        ], null, 'verified link php_user:' . $phpUserId . ' <-> firebase_uid:' . $identity['uid'], 'shared');

        Http::json(AdminContract::envelope([
            'linked' => true,
            'link' => [
                'phpUserId' => $phpUserId,
                'firebaseUid' => $identity['uid'],
                'actorId' => 'firebase_uid:' . $identity['uid'],
                'emailAtLink' => $identity['email'],
                'status' => 'verified',
            ],
        ]), 201);
    }
}

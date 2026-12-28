<?php
declare(strict_types=1);

namespace App\Support;

use App\Middleware\RoleMiddleware;

/**
 * Phase 0 — Shared Foundation & Cross-Platform Contract (canonical, in code).
 *
 * Single machine-readable source for:
 *  - canonical data ownership per domain (0.2): which store is authoritative,
 *    which store is a working copy / overlay, and who may write it;
 *  - the shared response envelope + error shape (0.3);
 *  - the versioned schema registry (0.5) — descriptors delegate to the existing
 *    per-domain validators (BuilderSchema, ThemeTokens, ContentStatus) so there
 *    is exactly one validator per domain, never a second copy;
 *  - revision/versioning rules for editable resources (0.5).
 *
 * Decisions locked here (see docs/admin-phase0-contract.md):
 *  - No storage migration: existing stores stay in place. New Phase-0 state is
 *    additive only (`users.firebase_uid`, `account_links`, audit
 *    `actor_type`/`source` columns) and preserves every existing row.
 *  - Identities are TYPED (`php_user:<id>` / `firebase_uid:<uid>`) and are never
 *    inferred from a matching email. A Firebase actor gains PHP capabilities
 *    only through an explicit, verified `account_links` row (both credentials
 *    presented in one request — see POST /api/v1/admin/account-links).
 *  - Published study content source of truth is R2 + bundles/index.json,
 *    written only by the Cloudflare Worker. PHP NOTES_DATA_DIR is the working
 *    copy; a local PHP save is NOT proof of publication.
 */
final class AdminContract
{
    public const SCHEMA_VERSION = 1;
    public const API_BASE = '/api/v1/admin';

    /**
     * Canonical ownership registry (0.2).
     *
     * @return array<int, array<string, mixed>>
     */
    public static function ownership(): array
    {
        return [
            [
                'domain' => 'content.published',
                'label' => 'Published study content & bundle catalog',
                'canonicalStore' => 'R2 (notes_data objects) + bundles/index.json',
                'writer' => 'Cloudflare Worker only (services/content-api), Firebase ID token verified',
                'readers' => ['web', 'android', 'php'],
                'note' => 'Published source of truth. PHP save never writes R2 directly.',
            ],
            [
                'domain' => 'content.working_copy',
                'label' => 'Chapter/notes/taxonomy working copy',
                'canonicalStore' => 'PHP NOTES_DATA_DIR JSON (subjects_index, topic_taxonomy, chapter files, practice banks)',
                'writer' => 'PHP CMS via NotesRepository::writeSafeJson (capability chapters.update / chapters.save_notes)',
                'readers' => ['php-admin', 'web'],
                'note' => 'Working/runtime copy that feeds the R2 publish pipeline; not proof of publication.',
            ],
            [
                'domain' => 'media.bytes',
                'label' => 'Uploaded media bytes & ebook metadata',
                'canonicalStore' => 'PHP public/uploads bytes + official_ebooks.json in NOTES_DATA_DIR',
                'writer' => 'PHP CmsController::uploadMedia / saveEbook (media.upload / media.save_ebook)',
                'readers' => ['php-admin', 'web'],
                'note' => 'Android has no media/ebook admin workflow today; capability is PHP-side only.',
            ],
            [
                'domain' => 'notices.official',
                'label' => 'Official notice feeds (BSEB/JEE/NEET)',
                'canonicalStore' => 'PHP NOTES_DATA_DIR feed JSON (bseb_2027_notices.json, jee/neet official feeds)',
                'writer' => 'PHP AdminController feed routes (feeds.update)',
                'readers' => ['web', 'android', 'php'],
                'note' => 'Distinct resource from Firestore broadcast notices; never conflated.',
            ],
            [
                'domain' => 'notices.broadcast',
                'label' => 'Android broadcast notice / live event',
                'canonicalStore' => 'Firestore community_config/broadcast_notice + active_live_event',
                'writer' => 'Android admin (Firestore Rules isAdmin)',
                'readers' => ['android'],
                'note' => 'Firestore-native domain; PHP has no write path.',
            ],
            [
                'domain' => 'identity.php_accounts',
                'label' => 'PHP portal accounts, teams, SQL reports, site settings',
                'canonicalStore' => 'SQLite/MySQL: users, teams, team_members, content_reports, site_settings',
                'writer' => 'PHP admin routes under RoleMiddleware::can()',
                'readers' => ['php-admin', 'web'],
                'note' => 'Numeric users.id. firebase_uid column is observability only, never identity proof.',
            ],
            [
                'domain' => 'identity.firebase_accounts',
                'label' => 'Firebase accounts & app/community state',
                'canonicalStore' => 'Firebase Auth + Firestore users/{uid} and subcollections',
                'writer' => 'Android app/admin via Firestore REST + firestore.rules',
                'readers' => ['android'],
                'note' => 'String UID. Linked to a PHP account only via verified account_links rows.',
            ],
            [
                'domain' => 'identity.account_links',
                'label' => 'PHP <-> Firebase account links',
                'canonicalStore' => 'SQL account_links (php_user_id UNIQUE, firebase_uid UNIQUE, status=verified)',
                'writer' => 'POST /api/v1/admin/account-links (PHP session/JWT + verified Firebase ID token in one request)',
                'readers' => ['shared-api'],
                'note' => 'EXPLICIT and verified only. Email match alone never creates a link.',
            ],
            [
                'domain' => 'roles.capabilities',
                'label' => 'Roles & capabilities (shared decision)',
                'canonicalStore' => 'PHP SQL role_permissions + RoleMiddleware ACTION_RULES (can())',
                'writer' => 'PHP RolesAndSettingsController (super_admin for role edits)',
                'readers' => ['php-admin', 'shared-api', 'android (display only)'],
                'note' => 'ONE decision function: RoleMiddleware::can(). Firestore isAdmin() still gates Firestore-native writes only.',
            ],
            [
                'domain' => 'questions',
                'label' => 'Question bank & MCQ content',
                'canonicalStore' => 'PHP NOTES_DATA_DIR chapter mcqs + practice/neet-jee banks',
                'writer' => 'PHP CMS (chapters.tag_mcq, mcqs.* actions)',
                'readers' => ['web', 'android', 'php-admin'],
                'note' => 'Firestore question_overrides is an Android overlay only, never the canonical bank.',
            ],
            [
                'domain' => 'layout.builder',
                'label' => 'Visual page builder layout',
                'canonicalStore' => 'SQL site_settings.builder_layout (+ builder_layout_revisions)',
                'writer' => 'POST /api/v1/builder validated by BuilderSchema',
                'readers' => ['web', 'php-admin', 'android'],
                'note' => 'Versioned JSON schema; same document rendered on every surface.',
            ],
            [
                'domain' => 'theme.settings',
                'label' => 'Theme design tokens & custom CSS',
                'canonicalStore' => 'SQL site_settings theme_tokens / theme_custom_css (+ revisions)',
                'writer' => 'POST /api/v1/theme/* validated by ThemeTokens/ThemeCss',
                'readers' => ['web', 'php-admin', 'android'],
                'note' => 'Versioned token schema; bundled defaults when unpublished.',
            ],
            [
                'domain' => 'appconfig.firebase',
                'label' => 'Firebase app config (feature controls, auth settings, update router)',
                'canonicalStore' => 'Firestore app_config/* + system_config/*',
                'writer' => 'Android admin via Firestore REST',
                'readers' => ['android'],
                'note' => 'Distinct scope from SQL site_settings; both stay, neither mirrors the other.',
            ],
            [
                'domain' => 'audit',
                'label' => 'Audit trail',
                'canonicalStore' => 'SQL admin_audit_logs (PHP + shared API) AND Firestore admin_audit (Android-native writes)',
                'writer' => 'AuditLogger::recordShared (server-side, redacted) / Android writeAdminAuditEntry',
                'readers' => ['php-admin', 'shared-api'],
                'note' => 'Two physical stores, ONE event envelope (schemaVersion 1, typed actor, source). See auditEventSchema().',
            ],
        ];
    }

    /**
     * Migration plan (0.2): additive-only rules every future migration must obey.
     *
     * @return array<int, string>
     */
    public static function migrationRules(): array
    {
        return [
            'Additive only: new tables/columns are nullable or defaulted; existing rows are never rewritten by a Phase-0 migration.',
            'No store moves: canonical owners above stay in place until a domain-specific phase ships a verified cut-over with rollback.',
            'users.firebase_uid is observational (last verified Firebase login); authority comes only from account_links.status=verified.',
            'Published content cut-over, if ever, goes through the R2 Worker publish path — never a direct PHP-to-R2 write.',
        ];
    }

    /**
     * Shared success/error envelope (0.3). Legacy /api/* and /api/v1/* responses
     * keep their established shape; /api/v1/admin/* always uses this envelope.
     *
     * @param array<string, mixed> $data
     * @return array<string, mixed>
     */
    public static function envelope(array $data, ?string $revision = null): array
    {
        $out = ['ok' => true, 'schemaVersion' => self::SCHEMA_VERSION] + $data;
        if ($revision !== null && $revision !== '') {
            $out['revision'] = $revision;
        }
        return $out;
    }

    /**
     * Revision token for an editable resource (0.5): content hash for
     * file/array-backed resources, so clients can send If-Match-style checks
     * and detect stale edits without a server round-trip per resource type.
     */
    public static function revisionFor(mixed $value): string
    {
        $json = json_encode($value, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_INVALID_UTF8_SUBSTITUTE);
        return 'sha256:' . hash('sha256', $json !== false ? $json : '');
    }

    /**
     * Versioned schema registry (0.5). Each entry delegates to the domain's
     * existing validator/descriptor — this registry never redefines a schema.
     *
     * @return array<string, callable(): array<string, mixed>>
     */
    public static function schemaProviders(): array
    {
        return [
            'builder_layout' => static fn (): array => BuilderSchema::descriptor(),
            'theme_tokens' => static fn (): array => ThemeTokens::descriptor(),
            'content_workflow' => static function (): array {
                return [
                    'version' => ContentStatus::STATUSES,
                    'statuses' => ContentStatus::STATUSES,
                    'transitions' => [
                        'draft' => ['in-review', 'trash'],
                        'in-review' => ['draft', 'approved', 'trash'],
                        'approved' => ['published', 'scheduled', 'trash'],
                        'scheduled' => ['published', 'draft', 'trash'],
                        'published' => ['archived', 'trash'],
                        'archived' => ['published', 'trash'],
                        'trash' => ['draft'],
                    ],
                    'defaultForLegacyRecords' => 'published',
                    'fields' => ['publishStatus', 'publishAt (ISO-8601 UTC)'],
                ];
            },
            'roles' => static function (): array {
                $roles = [];
                foreach (RoleMiddleware::loadRoles() as $key => $meta) {
                    $roles[$key] = [
                        'capabilities' => $meta['capabilities'],
                        'isSystem' => $meta['is_system'],
                    ];
                }
                return [
                    'version' => '1.0.0',
                    'capabilities' => RoleMiddleware::ALL_CAPABILITIES,
                    'actions' => RoleMiddleware::ACTION_RULES,
                    'roles' => $roles,
                    'decisionFunction' => 'RoleMiddleware::can(<actor user array>, <action>)',
                ];
            },
            'media' => static function (): array {
                return [
                    'version' => '1.0.0',
                    'maxBytes' => 5 * 1024 * 1024,
                    'extensions' => ['pdf', 'png', 'jpg', 'jpeg', 'webp'],
                    'storage' => 'public/uploads (served as attachment + nosniff)',
                    'fields' => ['name', 'url', 'sizeBytes', 'mime', 'modifiedAt'],
                ];
            },
            'chapter' => static function (): array {
                return [
                    'version' => '1.0.0',
                    'fields' => [
                        'id' => 'integer chapter id',
                        'subjectId' => 'string',
                        'titleEn/titleHi' => 'bilingual titles',
                        'publishStatus' => 'ContentStatus enum (default published)',
                        'mcqs[]' => 'id, questionEn/questionHi, optionsEn, answerIndex, difficulty, topicId, layer',
                    ],
                    'revision' => 'AdminContract::revisionFor(chapter array) — sha256 content hash',
                ];
            },
            'notice' => static function (): array {
                return [
                    'version' => '1.0.0',
                    'fields' => ['id', 'issuedDate', 'category', 'circularNo', 'titleEn', 'titleHi', 'summaryEn', 'url', 'pdfUrl'],
                    'store' => 'NOTES_DATA_DIR feed JSON; distinct from Firestore broadcast_notice',
                ];
            },
            'audit_event' => static fn (): array => self::auditEventSchema(),
            'account_link' => static function (): array {
                return [
                    'version' => '1.0.0',
                    'fields' => [
                        'phpUserId' => 'integer users.id',
                        'firebaseUid' => 'string Firebase Auth UID (unique)',
                        'emailAtLink' => 'email proven by the Firebase token at link time (informational, never the proof itself)',
                        'status' => 'verified',
                        'createdAt/verifiedAt' => 'datetime',
                    ],
                    'rule' => 'Created only when a PHP credential AND a verified Firebase ID token are presented in the same request. Never by email match.',
                ];
            },
            'actor' => static function (): array {
                return [
                    'version' => '1.0.0',
                    'types' => ['php_user:<int>', 'firebase_uid:<string>'],
                    'fields' => ['actorType', 'actorId (typed)', 'phpUserId (0 when unlinked)', 'firebaseUid', 'email', 'emailVerified', 'role', 'linked', 'capabilities', 'can (action => bool)'],
                    'rule' => 'Email is never used to merge php_user and firebase_uid identities.',
                ];
            },
        ];
    }

    /**
     * The one audit event envelope (0.5) written by BOTH clients:
     * PHP via AuditLogger::recordShared, Android via writeAdminAuditEntry
     * (schemaVersion/source/actorType/requestId fields added there).
     *
     * @return array<string, mixed>
     */
    public static function auditEventSchema(): array
    {
        return [
            'version' => '1.0.0',
            'envelopeVersion' => self::SCHEMA_VERSION,
            'fields' => [
                'schemaVersion' => 'integer 1',
                'source' => 'php | android | shared',
                'actorType' => 'php_user | firebase_uid',
                'actorId' => 'typed id: php_user:<id> or firebase_uid:<uid>',
                'actorRole' => 'effective role at action time',
                'action' => 'string <= 80 chars, e.g. account.link, builder.layout_save',
                'targetType' => 'string <= 48 chars',
                'targetId' => 'string <= 160 chars',
                'before/after' => 'safe summaries, redacted server-side (AuditLogger::SENSITIVE_KEYS)',
                'details' => 'object, sensitive keys redacted',
                'requestId' => 'server-generated correlation id',
                'ipHash' => 'sha256 of client IP (never the raw IP)',
                'createdAt' => 'ISO-8601 UTC',
            ],
            'stores' => 'SQL admin_audit_logs (php/shared) + Firestore admin_audit (android-native actions)',
        ];
    }

    /**
     * Same-release rule (0.6) as data, so tooling/UI can surface it.
     *
     * @return array<string, mixed>
     */
    public static function sameReleaseRule(): array
    {
        return [
            'rule' => 'Every admin feature ships backend/API + PHP interface + Android interface + acceptance checks in ONE release slice.',
            'equivalence' => 'Same operation, same validation, same capability decision (RoleMiddleware::can) on both panels; UI is platform-appropriate but behavior/permissions are equivalent.',
            'exceptions' => 'Firestore-native domains (broadcast, exam rooms) and PHP-file domains (media bytes) may be single-panel when the canonical store itself is single-panel; the shared contract must still describe them (see ownership).',
        ];
    }
}

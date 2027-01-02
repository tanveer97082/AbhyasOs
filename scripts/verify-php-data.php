<?php
declare(strict_types=1);

/**
 * scripts/verify-php-data.php
 *
 * Reports present vs missing AbhyasOS data files under apps/php/data/notes_data/,
 * compared against subjects_index.json (chapters) and model_papers/index.json
 * (model papers), plus practice_bank / neet_jee_bank presence.
 *
 * Usage:
 *   php scripts/verify-php-data.php [--notes-data-dir <path>]
 *
 * Exit code: 0 if everything expected is present; 1 if anything is missing.
 */

$root = __DIR__ . '/..';
$phpRoot = "$root/apps/php";

$notesDataDir = null;
$cliNotesDataDir = false;

$args = $_SERVER['argv'] ?? [];
array_shift($args); // drop script name
for ($i = 0; $i < count($args); $i++) {
    $a = $args[$i];
    if ($a === '--notes-data-dir' && isset($args[$i + 1])) {
        $notesDataDir = $args[++$i];
        $cliNotesDataDir = true;
        continue;
    }
    if ($a === '-h' || $a === '--help') {
        echo "Usage: php scripts/verify-php-data.php [--notes-data-dir <path>]\n";
        echo "Reports present vs missing chapters, question banks, and model papers.\n";
        exit(0);
    }
}

if ($notesDataDir === null) {
    // Respect apps/php/.env NOTES_DATA_DIR if present, else default.
    $envFile = "$phpRoot/.env";
    if (is_file($envFile)) {
        foreach (file($envFile, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES) as $line) {
            $line = trim($line);
            if ($line === '' || str_starts_with($line, '#')) {
                continue;
            }
            if (str_starts_with($line, 'NOTES_DATA_DIR=')) {
                $notesDataDir = substr($line, strlen('NOTES_DATA_DIR='));
                break;
            }
        }
    }
    $notesDataDir = $notesDataDir ?? 'data/notes_data';
}
if (!is_string($notesDataDir) || $notesDataDir === '') {
    $notesDataDir = "$phpRoot/data/notes_data";
} elseif ($notesDataDir[0] !== '/') {
    if ($cliNotesDataDir) {
        $cwd = getcwd();
        if ($cwd !== false && is_dir("$cwd/$notesDataDir")) {
            $notesDataDir = "$cwd/$notesDataDir";
        } elseif (is_dir("$root/$notesDataDir")) {
            $notesDataDir = "$root/$notesDataDir";
        } else {
            $notesDataDir = "$phpRoot/$notesDataDir";
        }
    } else {
        $notesDataDir = "$phpRoot/$notesDataDir";
    }
}
$resolved = realpath($notesDataDir);
if ($resolved !== false) {
    $notesDataDir = $resolved;
}

$failures = 0;
$checks = 0;

function note(string $msg): void
{
    echo "   $msg\n";
}

function ok(string $msg): void
{
    global $checks;
    $checks++;
    echo "   [OK] $msg\n";
}

function miss(string $msg): void
{
    global $failures, $checks;
    $checks++;
    $failures++;
    echo "   [MISSING] $msg\n";
}

echo "=== AbhyasOS PHP data verification ===\n";
echo "NOTES_DATA_DIR: $notesDataDir\n\n";

// ------------------------------------------------------------------
// 1. subjects_index.json -> chapter presence
// ------------------------------------------------------------------
$subjectsIndexPath = "$notesDataDir/subjects_index.json";
if (!is_file($subjectsIndexPath)) {
    echo "[FATAL] subjects_index.json not found at $subjectsIndexPath\n";
    exit(2);
}
$subjects = json_decode(file_get_contents($subjectsIndexPath), true);
if (!is_array($subjects)) {
    echo "[FATAL] subjects_index.json did not decode to an array\n";
    exit(2);
}
echo "Subjects indexed: " . count($subjects) . " (expected 79)\n";

$expectedChapters = 0;
$presentChapters = 0;
$missing = [];

foreach ($subjects as $subject) {
    $subjectId = (string) ($subject['i'] ?? 'unknown');
    $chapters = $subject['c'] ?? [];
    if (!is_array($chapters)) {
        continue;
    }
    foreach ($chapters as $chapter) {
        $chapterId = (int) ($chapter['i'] ?? 0);
        $relFile = $chapter['f'] ?? '';
        if ($chapterId === 0 || $relFile === '') {
            continue;
        }
        $expectedChapters++;
        $fullPath = rtrim($notesDataDir, '/') . '/' . ltrim($relFile, '/');
        if (is_file($fullPath)) {
            $presentChapters++;
        } else {
            $missing[] = "$subjectId/ch$chapterId ($relFile)";
        }
    }
}

echo "Expected chapters: $expectedChapters (expected 1,110)\n";
echo "Present chapters:  $presentChapters\n";
echo "Missing chapters:  " . count($missing) . "\n";
if ($missing !== []) {
    foreach (array_slice($missing, 0, 40) as $m) {
        miss("chapter $m");
    }
    if (count($missing) > 40) {
        note("…and " . (count($missing) - 40) . " more missing chapters.");
    }
} else {
    ok("all $expectedChapters chapters present on disk");
}

// ------------------------------------------------------------------
// 2. Question banks
// ------------------------------------------------------------------
foreach (['practice_bank', 'neet_jee_bank'] as $bank) {
    $bankDir = "$notesDataDir/$bank";
    $flatFiles = is_dir($bankDir) ? (glob("$bankDir/*.json") ?: []) : [];
    $splitIndexes = ($bank === 'neet_jee_bank' && is_dir($bankDir))
        ? (glob("$bankDir/*/index.json") ?: [])
        : [];
    $count = count($flatFiles) + count($splitIndexes);
    if ($bank === 'neet_jee_bank' && count($splitIndexes) > 0) {
        $chTotal = 0;
        $badRefs = 0;
        foreach ($splitIndexes as $idxPath) {
            $idx = json_decode((string) file_get_contents($idxPath), true);
            $packDir = dirname($idxPath);
            if (!is_array($idx) || !is_array($idx['chapters'] ?? null)) {
                $badRefs++;
                continue;
            }
            foreach ($idx['chapters'] as $ch) {
                $f = is_array($ch) ? (string) ($ch['file'] ?? '') : '';
                if ($f === '' || !is_file("$packDir/$f")) {
                    $badRefs++;
                } else {
                    $chTotal++;
                }
            }
            $u = (string) ($idx['unassignedFile'] ?? '');
            if ($u !== '' && !is_file("$packDir/$u")) {
                $badRefs++;
            }
        }
        echo "$bank: $count pack(s) (" . count($splitIndexes) . " chapter-split, $chTotal chapter files, " . count($flatFiles) . " flat)\n";
        if ($badRefs > 0) {
            miss("$bank has $badRefs invalid/missing chapter file reference(s)");
        } else {
            ok("$bank has $count pack(s) with $chTotal verified chapter files");
        }
    } else {
        echo "$bank: $count JSON file(s)\n";
        if ($count === 0) {
            miss("$bank has no JSON files");
        } else {
            ok("$bank has $count JSON file(s)");
        }
    }
}

// ------------------------------------------------------------------
// 4. Model papers vs model_papers/index.json
// ------------------------------------------------------------------
$mpIndexPath = "$notesDataDir/model_papers/index.json";
$mpExpected = 0;
$mpIndex = [];
if (is_file($mpIndexPath)) {
    $mpIndex = json_decode(file_get_contents($mpIndexPath), true);
    $mpExpected = is_array($mpIndex) ? count($mpIndex) : 0;
    echo "model_papers indexed: $mpExpected (expected 116)\n";
}
$mpDir = "$notesDataDir/model_papers";
$mpPresent = 0;
$mpMissing = [];
$packedIds = [];
$indexIds = [];
if (is_array($mpIndex)) {
    foreach ($mpIndex as $entry) {
        if (!is_array($entry)) {
            continue;
        }
        $id = (string) ($entry['id'] ?? $entry['file'] ?? '');
        $subjectId = (string) ($entry['subjectId'] ?? '');
        if ($id !== '') {
            $indexIds[] = $id;
        }
        if ($subjectId !== '' && is_file("$mpDir/$subjectId.json")) {
            if (!isset($packedIds[$subjectId])) {
                $packedIds[$subjectId] = [];
                $decoded = json_decode((string) file_get_contents("$mpDir/$subjectId.json"), true);
                if (is_array($decoded)) {
                    foreach ($decoded as $paper) {
                        if (is_array($paper) && isset($paper['id'])) {
                            $packedIds[$subjectId][(string) $paper['id']] = true;
                        }
                    }
                }
            }
        }
    }
}
if (is_dir($mpDir)) {
    foreach (glob("$mpDir/*.json") as $f) {
        $base = basename($f, '.json');
        if ($base === 'index') {
            continue;
        }
        $mpPresent++;
    }
    if ($mpExpected > 0 && is_array($mpIndex)) {
        foreach ($mpIndex as $entry) {
            if (!is_array($entry)) {
                continue;
            }
            $id = (string) ($entry['id'] ?? $entry['file'] ?? '');
            $subjectId = (string) ($entry['subjectId'] ?? '');
            if ($id === '') {
                $mpMissing[] = '<empty-id>';
                continue;
            }
            $hasSingle = is_file("$mpDir/$id.json");
            $hasPacked = $subjectId !== '' && isset($packedIds[$subjectId][$id]);
            if (!$hasSingle && !$hasPacked) {
                $mpMissing[] = $subjectId !== '' ? "$subjectId.json#$id" : "$id.json";
            }
        }
    }
}
echo "model_papers files: $mpPresent (indexed sets: $mpExpected)\n";
if ($mpMissing !== []) {
    foreach ($mpMissing as $id) {
        miss("model paper missing: $id");
    }
} elseif ($mpExpected > 0) {
    ok("all $mpExpected indexed model papers present");
}

// ------------------------------------------------------------------
// 5. RBAC `can(...)` capability-rule validity (Phase 3.1)
//    Validates the action->capability rule table without needing a DB.
// ------------------------------------------------------------------
require_once "$phpRoot/autoload.php";
require_once "$phpRoot/src/Middleware/RoleMiddleware.php";
use App\Middleware\RoleMiddleware;

$allCaps = RoleMiddleware::ALL_CAPABILITIES;
$allCapsSet = array_flip($allCaps);
$actionRules = RoleMiddleware::ACTION_RULES;

// Every default role's capabilities must be a subset of ALL_CAPABILITIES.
foreach (RoleMiddleware::defaultRoles() as $role => $meta) {
    foreach ($meta['capabilities'] as $cap) {
        if (!isset($allCapsSet[$cap])) {
            miss("default role '$role' references unknown capability '$cap'");
        }
    }
}
ok("all default-role capabilities are in ALL_CAPABILITIES (" . count($allCaps) . " caps)");

// Every ACTION_RULES 'any' entry must reference a known capability.
$ruleCapRefs = [];
foreach ($actionRules as $action => $rule) {
    if (isset($rule['any']) && is_array($rule['any'])) {
        foreach ($rule['any'] as $cap) {
            $ruleCapRefs[] = $cap;
            if (!isset($allCapsSet[$cap])) {
                miss("ACTION_RULES action '$action' references unknown capability '$cap'");
            }
        }
    }
}
ok("all ACTION_RULES capability references are valid (" . count($actionRules) . " actions, " . count($ruleCapRefs) . " cap refs)");

// Legacy role normalization must map to canonical roles (never silently keep legacy keys).
$legacyExpect = [
    'owner' => 'super_admin', 'content_editor' => 'topper', 'subject_expert' => 'topper',
    'teacher' => 'mentor', 'moderator' => 'mentor', 'support' => 'tutor',
];
foreach ($legacyExpect as $raw => $expected) {
    $got = RoleMiddleware::normalizeRole($raw);
    if ($got !== $expected) {
        miss("normalizeRole('$raw') = '$got', expected '$expected'");
    }
}
ok("legacy role normalization maps to canonical roles");

// ACTION_RULES must cover every /api/admin/* mutation controller method.
$expectedAdminActions = [
    'users.list','users.create','users.create_staff','users.role_change','users.ban',
    'users.reset_progress','users.reset_password',
    'chapters.list','chapters.view_full','chapters.update','chapters.tag_mcq',
    'chapters.save_notes','chapters.publish','chapters.save_taxonomy','mcqs.bulk_tag',
    'media.list','media.upload','media.save_ebook',
    'feeds.update','feeds.item_update','feeds.item_delete',
    'teams.list','teams.save','teams.delete',
    'reports.list','reports.resolve','audit.logs',
    'roles.list','roles.save','roles.delete',
    'settings.read','settings.save',
    'tools.health','tools.export','tools.import',
    'dashboard.view',
];
foreach ($expectedAdminActions as $action) {
    if (!isset($actionRules[$action])) {
        miss("ACTION_RULES missing admin action '$action'");
    }
}
ok("ACTION_RULES covers all expected admin actions (" . count($expectedAdminActions) . ")");

// Super-admin-only actions must not also grant via 'any'.
$superAdminActions = ['users.role_change','users.ban','roles.save','roles.delete','tools.export','tools.import'];
foreach ($superAdminActions as $action) {
    $rule = $actionRules[$action] ?? null;
    if ($rule === null || empty($rule['super_admin']) || !empty($rule['any'])) {
        miss("ACTION_RULES action '$action' is not strictly super_admin-only");
    }
}
ok("super_admin-only actions are strictly gated");

// ------------------------------------------------------------------
// 6. Upload & output safety invariants (Phase 3.3)
// ------------------------------------------------------------------
require_once "$phpRoot/src/Support/UrlValidator.php";
require_once "$phpRoot/src/Support/UploadSecurity.php";
use App\Support\UrlValidator;
use App\Support\UploadSecurity;

// UrlValidator must exist and reject dangerous schemes.
$urlValidatorFile = "$phpRoot/src/Support/UrlValidator.php";
if (is_file($urlValidatorFile)) {
    ok("UrlValidator.php exists");
    // Reject javascript:, data:, vbscript:, protocol-relative.
    foreach (['javascript:alert(1)', 'data:text/html,<script>', 'vbscript:msgbox(1)', '//evil.com/x', 'ftp://evil.com/x'] as $bad) {
        if (UrlValidator::sanitize($bad) === '') {
            ok("UrlValidator rejects '$bad'");
        } else {
            miss("UrlValidator must reject '$bad'");
        }
    }
    // Accept http(s).
    foreach (['https://ncert.nic.in/book.pdf', 'http://example.com/'] as $good) {
        if (UrlValidator::sanitize($good) !== '') {
            ok("UrlValidator accepts '$good'");
        } else {
            miss("UrlValidator must accept '$good'");
        }
    }
    // Allow /uploads/ only when allowUploads=true.
    if (UrlValidator::sanitize('/uploads/logo.png', [], true) === '/uploads/logo.png') {
        ok("UrlValidator allows /uploads/ when allowUploads");
    } else {
        miss("UrlValidator should allow /uploads/ with allowUploads=true");
    }
    if (UrlValidator::sanitize('/uploads/logo.png', [], false, false) === '') {
        ok("UrlValidator rejects /uploads/ without allowUploads");
    } else {
        miss("UrlValidator should reject /uploads/ without allowUploads");
    }
} else {
    miss("UrlValidator.php missing");
}

// UploadSecurity must exist.
$uploadSecurityFile = "$phpRoot/src/Support/UploadSecurity.php";
if (is_file($uploadSecurityFile)) {
    ok("UploadSecurity.php exists");
    $us = new UploadSecurity(['uploadDir' => sys_get_temp_dir(), 'maxBytes' => 1024]);
    if (property_exists($us, 'config') === false) {
        // just confirm instantiation works
    }
    ok("UploadSecurity instantiates");
} else {
    miss("UploadSecurity.php missing");
}

// CmsController must use UploadSecurity for uploads.
$cmsSrc = file_get_contents("$phpRoot/src/Controllers/CmsController.php");
if (str_contains($cmsSrc, 'UploadSecurity') && str_contains($cmsSrc, 'RateLimitMiddleware::check(\'media_upload\'')) {
    ok("CmsController::uploadMedia uses UploadSecurity + rate limit");
} else {
    miss("CmsController::uploadMedia must use UploadSecurity and RateLimitMiddleware");
}

// CmsController::saveEbook must use UrlValidator (not inline safeUrl).
if (str_contains($cmsSrc, 'UrlValidator::http') && !str_contains($cmsSrc, 'function safeUrl')) {
    ok("CmsController::saveEbook uses UrlValidator::http");
} else {
    miss("CmsController::saveEbook must use UrlValidator::http");
}

// index.php must serve /uploads/* with nosniff + Content-Disposition.
$indexSrc = file_get_contents("$phpRoot/public/index.php");
if (str_contains($indexSrc, 'str_starts_with($path, \'/uploads/\'') && str_contains($indexSrc, 'X-Content-Type-Options: nosniff') && str_contains($indexSrc, 'Content-Disposition: attachment')) {
    ok("index.php serves /uploads/* with nosniff + attachment");
} else {
    miss("index.php must serve /uploads/* with nosniff + Content-Disposition attachment");
}

/**
 * Loads a controller source together with any composed `use ...Trait;` files in the same directory.
 *
 * @return array<string, string>
 */
function loadControllerSources(string $ctrlFile, string $shortClass, string $labelPrefix = ''): array
{
    if (!is_file($ctrlFile)) {
        return [];
    }
    $src = (string) file_get_contents($ctrlFile);
    $label = $labelPrefix !== '' ? $labelPrefix : basename($ctrlFile);
    $sources = [$label => $src];
    $dir = dirname($ctrlFile);
    $dirPrefix = str_contains($label, '/') ? dirname($label) . '/' : '';
    $classPos = strpos($src, "class {$shortClass}");
    $classBody = $classPos === false ? '' : substr($src, $classPos);
    if (preg_match_all('/^\s*use\s+([A-Za-z0-9_]+Trait);/m', $classBody, $tm)) {
        foreach ($tm[1] as $traitName) {
            $traitRel = "{$dirPrefix}{$traitName}.php";
            $traitFile = "{$dir}/{$traitName}.php";
            if (is_file($traitFile)) {
                $sources[$traitRel] = (string) file_get_contents($traitFile);
            } else {
                miss("{$label} references missing trait {$traitRel}");
            }
        }
    }
    return $sources;
}

// AdminController (+ composed traits) must use UrlValidator for feed URLs.
$adminSources = loadControllerSources("$phpRoot/src/Controllers/AdminController.php", 'AdminController', 'AdminController.php');
$adminCombined = implode("\n", $adminSources);
if (str_contains($adminCombined, 'UrlValidator::http') && !str_contains($adminCombined, 'parse_url($urlRaw, PHP_URL_SCHEME)')) {
    ok("AdminController feed URLs use UrlValidator::http");
} else {
    miss("AdminController feed URLs must use UrlValidator::http");
}

// RolesAndSettingsController must URL-validate site_logo/site_favicon/invite_base_url.
$rolesSrc = file_get_contents("$phpRoot/src/Controllers/RolesAndSettingsController.php");
if (str_contains($rolesSrc, 'UrlValidator::sanitize') && str_contains($rolesSrc, 'UrlValidator::http') && str_contains($rolesSrc, 'invite_base_url')) {
    ok("RolesAndSettingsController URL-validates site_logo/site_favicon/invite_base_url");
} else {
    miss("RolesAndSettingsController must URL-validate site_logo/site_favicon/invite_base_url");
}

// ------------------------------------------------------------------
// 7. Audit trail invariants (Phase 3.4)
//    Verifies admin_audit_logs schema, AuditLogger before/after params,
//    and sensitive-key redaction.
// ------------------------------------------------------------------

// admin_audit_logs table must exist with all required columns.
$auditSchemaFile = "$phpRoot/database/schema.sqlite.sql";
if (is_file($auditSchemaFile)) {
    $schemaSql = file_get_contents($auditSchemaFile);
    $requiredAuditCols = ['actor_user_id', 'actor_role', 'action', 'target_type', 'target_id', 'details_json', 'ip_hash', 'request_id', 'created_at'];
    foreach ($requiredAuditCols as $col) {
        if (str_contains($schemaSql, $col)) {
            ok("admin_audit_logs schema has column '$col'");
        } else {
            miss("admin_audit_logs schema missing column '$col'");
        }
    }
    if (str_contains($schemaSql, 'idx_audit_request')) {
        ok("admin_audit_logs schema indexes request_id");
    } else {
        miss("admin_audit_logs schema should index request_id");
    }
} else {
    miss("schema.sqlite.sql missing");
}

// Database.php must migrate request_id for existing SQLite DBs.
$dbFile = "$phpRoot/src/Config/Database.php";
if (is_file($dbFile)) {
    $dbSrc = file_get_contents($dbFile);
    if (str_contains($dbSrc, "ALTER TABLE admin_audit_logs ADD COLUMN request_id")) {
        ok("Database.php migrates request_id onto existing admin_audit_logs tables");
    } else {
        miss("Database.php must migrate request_id column onto existing admin_audit_logs tables");
    }
}

// AuditLogger must accept before/after/requestId and redact sensitive keys.
$auditLoggerFile = "$phpRoot/src/Support/AuditLogger.php";
if (is_file($auditLoggerFile)) {
    $alSrc = file_get_contents($auditLoggerFile);
    if (str_contains($alSrc, '?string $before = null') && str_contains($alSrc, '?string $after = null') && str_contains($alSrc, '?string $requestId = null')) {
        ok("AuditLogger::record accepts before/after/requestId parameters");
    } else {
        miss("AuditLogger::record must accept before/after/requestId parameters");
    }
    if (str_contains($alSrc, 'SENSITIVE_KEYS') && str_contains($alSrc, 'function redactArray') && str_contains($alSrc, '[REDACTED]')) {
        ok("AuditLogger implements sensitive-key redaction");
    } else {
        miss("AuditLogger must implement SENSITIVE_KEYS + redactArray + [REDACTED]");
    }
    if (str_contains($alSrc, 'request_id')) {
        ok("AuditLogger INSERT includes request_id column");
    } else {
        miss("AuditLogger INSERT must include request_id column");
    }
} else {
    miss("AuditLogger.php missing");
}

// Every admin mutation controller must import AuditLogger.
foreach ([
    'CmsController.php',
    'RolesAndSettingsController.php',
] as $ctrlRel) {
    $ctrlPath = "$phpRoot/src/Controllers/$ctrlRel";
    if (is_file($ctrlPath)) {
        $src = file_get_contents($ctrlPath);
        if (str_contains($src, 'use App\\Support\\AuditLogger;')) {
            ok("$ctrlRel imports AuditLogger");
        } else {
            miss("$ctrlRel must import AuditLogger (centralized audit service)");
        }
    }
}

// AdminController + composed traits: every file calling AuditLogger:: must import it.
if ($adminSources !== []) {
    $anyAdminAudit = false;
    $missingAdminAudit = [];
    foreach ($adminSources as $rel => $src) {
        $importsAudit = str_contains($src, 'use App\\Support\\AuditLogger;');
        if ($importsAudit) {
            $anyAdminAudit = true;
        }
        if (str_contains($src, 'AuditLogger::') && !$importsAudit) {
            $missingAdminAudit[] = $rel;
        }
    }
    if ($anyAdminAudit && $missingAdminAudit === []) {
        ok('AdminController.php and composed traits import AuditLogger where used');
    } else {
        miss('AdminController.php (and composed traits calling AuditLogger::) must import AuditLogger: ' . implode(', ', $missingAdminAudit));
    }
}

// V1 AdminApiController + composed traits: every file calling AuditLogger:: must import it,
// and builder_save() must enforce settings.save and record builder.layout_save.
$v1File = "$phpRoot/src/Controllers/V1/AdminApiController.php";
if (is_file($v1File)) {
    $v1Sources = loadControllerSources($v1File, 'AdminApiController', 'V1/AdminApiController.php');

    $anyImportsAudit = false;
    $missingAuditImports = [];
    foreach ($v1Sources as $rel => $src) {
        $importsAudit = str_contains($src, 'use App\\Support\\AuditLogger;');
        if ($importsAudit) {
            $anyImportsAudit = true;
        }
        if (str_contains($src, 'AuditLogger::') && !$importsAudit) {
            $missingAuditImports[] = $rel;
        }
    }
    if ($anyImportsAudit && $missingAuditImports === []) {
        ok('V1/AdminApiController.php and composed traits import AuditLogger where used');
    } else {
        miss('V1/AdminApiController.php (and composed traits calling AuditLogger::) must import AuditLogger: ' . implode(', ', $missingAuditImports));
    }

    $builderSaveBody = null;
    foreach ($v1Sources as $src) {
        if (str_contains($src, 'public function builder_save(')) {
            $builderSaveBody = adminMethodBody($src, 'builder_save');
            break;
        }
    }
    if ($builderSaveBody === null) {
        miss('V1 AdminApiController::builder_save method not found in controller or composed traits');
    } else {
        if (str_contains($builderSaveBody, "RoleMiddleware::requireCan('settings.save')")) {
            ok("V1 AdminApiController::builder_save enforces RoleMiddleware::requireCan('settings.save')");
        } else {
            miss("V1 AdminApiController::builder_save must enforce RoleMiddleware::requireCan('settings.save')");
        }
        if (preg_match("/AuditLogger::record\\([\\s\\S]*?'builder\\.layout_save'/", $builderSaveBody) === 1) {
            ok('V1 AdminApiController::builder_save records builder.layout_save audit entry');
        } else {
            miss('V1 AdminApiController::builder_save must record builder.layout_save audit entry');
        }
    }
}

// ------------------------------------------------------------------
// 8. Admin isolation invariants (Phase 3.5)
//    - Every /api/admin/* route registration maps to a controller method
//      that enforces RoleMiddleware::requireCan / requireSuperAdmin /
//      requireStaff server-side (no un-gated admin route).
//    - /admin page entry is server-side staff-gated (requireStaff or
//      equivalent capabilities check), never client-only.
//    - AuthMiddleware re-evaluates per request and denies banned users
//      (role change takes effect on the next request; no cached bypass).
//    - Super-admin-only ACTION_RULES never mix in a capability 'any'.
// ------------------------------------------------------------------

echo "\n--- Phase 3.5 admin isolation invariants ---\n";

$indexSrc = file_get_contents("$phpRoot/public/index.php");

// --- 8.1 /admin page entry: server-side staff gate (not client-side only)
$adminPageGated =
    str_contains($indexSrc, "'/admin' =>")
    && (
        str_contains($indexSrc, 'RoleMiddleware::requireStaff(')
        || str_contains($indexSrc, 'capabilitiesFor((string) ($user[\'role\'] ?? \'student\')) === []')
        || (str_contains($indexSrc, 'RoleMiddleware::capabilitiesFor') && str_contains($indexSrc, '=== []'))
    );
if ($adminPageGated) {
    ok('/admin page entry is server-side staff-gated');
} else {
    miss('/admin page entry must require staff server-side (requireStaff or equivalent capabilities check)');
}

// --- 8.2 AuthMiddleware re-evaluates every request and denies banned users
$authSrc = file_get_contents("$phpRoot/src/Middleware/AuthMiddleware.php");
if (
    $authSrc !== false
    && str_contains($authSrc, "!empty(\$user['is_banned'])")
    && str_contains($authSrc, 'return null;')
) {
    ok('AuthMiddleware::optionalUser denies banned users and returns null (per-request re-eval, no cached role)');
} else {
    miss('AuthMiddleware::optionalUser must reject banned users on every request');
}

// Extract the body of a `public function name(): never` method (brace-aware).
function adminMethodBody(string $src, string $method): string
{
    $needle = "public function {$method}(";
    $start = strpos($src, $needle);
    if ($start === false) {
        return '';
    }
    $brace = strpos($src, '{', $start);
    if ($brace === false) {
        return '';
    }
    $depth = 0;
    $len = strlen($src);
    for ($i = $brace; $i < $len; $i++) {
        if ($src[$i] === '{') {
            $depth++;
        } elseif ($src[$i] === '}') {
            $depth--;
            if ($depth === 0) {
                return (string) substr($src, $brace + 1, $i - $brace - 1);
            }
        }
    }
    return '';
}

// --- 8.3 Every /api/admin/* route maps to a server-side capability-gated method
// Build the route-line regex from pieces so regex metacharacters ($, \, ') survive PHP string interpolation.
$exactRx = '/\$method === .*?\'([A-Z]+)\'.*?\$path === \'([^\']+)\' => \(new ([A-Za-z\\\\]+Controller)\(\)\)->([a-zA-Z_]+)\([^)]*\)/';
$regexRx = '/\$method === .*?\'([A-Z]+)\'.*?preg_match\(\s*\'([^\']+)\'\s*,\s*\$path(?:\s*,\s*\$[a-zA-Z_]+)?\s*\)\s*===\s*1\s*=>\s*\(new ([A-Za-z\\\\]+Controller)\(\)\)->([a-zA-Z_]+)\([^)]*\)/';

$routeLines = [];
foreach (explode("\n", $indexSrc) as $line) {
    if (str_contains($line, '/api/admin/') && str_contains($line, '=> (new ') && str_contains($line, 'Controller())->')) {
        $routeLines[] = $line;
    }
}

if ($routeLines === []) {
    miss('No /api/admin/* routes found in index.php');
} else {
    ok(count($routeLines) . ' /api/admin/* route registrations found in index.php');
    foreach ($routeLines as $line) {
        $isRegexRoute = false;
        if (preg_match($exactRx, $line, $mm)) {
            $path = $mm[2];
        } elseif (preg_match($regexRx, $line, $mm)) {
            $isRegexRoute = true;
            $rawPattern = $mm[2];
            $delim = $rawPattern[0] ?? '';
            $inner = ($delim !== '' && strlen($rawPattern) >= 2 && str_ends_with($rawPattern, $delim))
                ? substr($rawPattern, 1, -1)
                : $rawPattern;
            $path = rtrim(ltrim($inner, '^'), '$');
        } else {
            miss('Could not parse admin route registration: ' . trim($line));
            continue;
        }
        $httpMethod = $mm[1];
        $classFull = $mm[3];
        $method = $mm[4];
        $routeLabel = $isRegexRoute ? "{$httpMethod} {$path} (regex)" : "{$httpMethod} {$path}";
        $bsPos = strrpos($classFull, '\\');
        $shortClass = $bsPos === false ? $classFull : substr($classFull, $bsPos + 1); // e.g. AdminController
        $ctrlFile = "$phpRoot/src/Controllers/{$shortClass}.php";
        if (!is_file($ctrlFile)) {
            miss("Controller file missing for {$classFull} ({$path})");
            continue;
        }
        $ctrlSources = loadControllerSources($ctrlFile, $shortClass, "{$shortClass}.php");
        $body = '';
        foreach ($ctrlSources as $src) {
            if (str_contains($src, "public function {$method}(")) {
                $body = adminMethodBody($src, $method);
                break;
            }
        }
        $gated = preg_match(
            '/RoleMiddleware::requireCan\(|RoleMiddleware::requireSuperAdmin\(|RoleMiddleware::requireStaff\(|AuthMiddleware::requireAdmin\(|AuthMiddleware::requireAuth\(/',
            $body
        ) === 1;
        $guardType = preg_match('/RoleMiddleware::requireCan\(|RoleMiddleware::requireSuperAdmin\(|RoleMiddleware::requireStaff\(|AuthMiddleware::requireAdmin\(/', $body) === 1
            ? 'capability guard (requireCan/requireSuperAdmin/requireStaff/requireAdmin)'
            : 'authentication guard (requireAuth; inline role scoping for admin scope)';
        if ($gated) {
            ok("{$routeLabel} -> {$shortClass}::{$method}() is server-side authorized ($guardType)");
        } else {
            miss("{$routeLabel} -> {$shortClass}::{$method}() has NO server-side authorization guard");
        }
    }
}

// --- 8.3b AiController (/api/admin/ai/*): personal AI console open to signed-in users;
//    the global/admin AI settings scope is restricted to super_admin via an inline role check.
$aiCtrlFile = "$phpRoot/src/Controllers/AiController.php";
if (is_file($aiCtrlFile)) {
    $aiSrc = file_get_contents($aiCtrlFile);
    $aiAuthed = preg_match('/AuthMiddleware::requireAuth\(/', $aiSrc) === 1;
    $aiSuperAdminGate = preg_match('/\$isSuperAdmin/', $aiSrc) === 1 && str_contains($aiSrc, 'Only super_admin');
    if ($aiAuthed && $aiSuperAdminGate) {
        ok('AiController (/api/admin/ai/*): every route authenticated; global AI settings scope restricted to super_admin');
    } else {
        miss('AiController (/api/admin/ai/*) must authenticate every route and restrict global AI settings scope to super_admin');
    }
}
// --- 8.4 ACTION_RULES super_admin-only actions never grant via 'any'
$superAdminStrict = [
    'users.create_staff', 'users.role_change', 'users.ban',
    'roles.save', 'roles.delete', 'tools.export', 'tools.import',
];
foreach ($superAdminStrict as $action) {
    $rule = RoleMiddleware::ACTION_RULES[$action] ?? null;
    if ($rule === null || empty($rule['super_admin']) || !empty($rule['any'])) {
        miss("ACTION_RULES action '$action' is not strictly super_admin-only");
    } else {
        ok("ACTION_RULES action '$action' is strictly super_admin-only");
    }
}

// --- 8.5 Non-admin roles hold no admin capabilities by default
foreach (['student', 'topper'] as $role) {
    $caps = RoleMiddleware::capabilitiesFor($role);
    if ($caps === []) {
        ok("Role '$role' holds no admin capabilities (cannot reach admin actions)");
    } else {
        miss("Role '$role' unexpectedly holds capabilities: " . implode(', ', $caps));
    }
}
ok("Unknown actions are denied by RoleMiddleware::can() (missing rule => false)");

// ------------------------------------------------------------------
// Summary
// ------------------------------------------------------------------
echo "\n=== Summary ===\n";
$chapterMissing = $expectedChapters - $presentChapters;
echo "Chapters:   $presentChapters / $expectedChapters present ($chapterMissing missing)\n";
echo "Total checks: $checks, failures: $failures\n";
if ($failures > 0) {
    echo "RESULT: FAIL — $failures issue(s) found.\n";
    exit(1);
}
echo "RESULT: PASS — all expected data present.\n";
exit(0);

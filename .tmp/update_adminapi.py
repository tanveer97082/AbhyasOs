import re

path = '/data/user/0/ai.antigem/files/home/AbhyasOs/apps/php/src/Controllers/V1/AdminApiController.php'
with open(path) as f:
    content = f.read()

# 1. Add import for IdempotencyHelper
old_imports = "use App\\Support\\ThemeTokens;\nuse InvalidArgumentException;\nuse PDO;"
new_imports = "use App\\Support\\ThemeTokens;\nuse App\\Support\\IdempotencyHelper;\nuse InvalidArgumentException;\nuse PDO;"
content = content.replace(old_imports, new_imports, 1)

# 2. Add deploy/version route in dispatch - after jobs route
old_route = "            $resource === 'jobs' => $this->jobs(),\n            $resource === 'backup/trigger'"
new_route = "            $resource === 'jobs' => $this->jobs(),\n            $resource === 'deploy/version' => $this->deployVersion(),\n            $resource === 'backup/trigger'"
content = content.replace(old_route, new_route, 1)

# 3. Add feature flag check on health endpoint
old_health = "    public function health(): never\n    {\n        $checkedAt = (new DateTime('now', new DateTimeZone('UTC')))->format(DateTimeInterface::ATOM);"
new_health = "    public function health(): never\n    {\n        // Phase 10.5: feature-flag gating — ff_health_endpoint defaults off.\n        if (!$this->isFeatureFlagEnabled('ff_health_endpoint')) {\n            Http::error('Endpoint not available.', 404);\n        }\n        $checkedAt = (new DateTime('now', new DateTimeZone('UTC')))->format(DateTimeInterface::ATOM);"
content = content.replace(old_health, new_health, 1)

# 4. Add feature flag check on backup endpoints
old_backup_status = "    public function backupStatus(): never\n    {\n        AuthMiddleware::requireUser();"
new_backup_status = "    public function backupStatus(): never\n    {\n        // Phase 10.5: feature-flag gating — ff_backup_endpoint defaults off.\n        if (!$this->isFeatureFlagEnabled('ff_backup_endpoint')) {\n            Http::error('Endpoint not available.', 404);\n        }\n        AuthMiddleware::requireUser();"
content = content.replace(old_backup_status, new_backup_status, 1)

old_backup_trigger = "    public function backupTrigger(): never\n    {\n        AuthMiddleware::requireUser();"
new_backup_trigger = "    public function backupTrigger(): never\n    {\n        // Phase 10.5: feature-flag gating — ff_backup_endpoint defaults off.\n        if (!$this->isFeatureFlagEnabled('ff_backup_endpoint')) {\n            Http::error('Endpoint not available.', 404);\n        }\n        AuthMiddleware::requireUser();"
content = content.replace(old_backup_trigger, new_backup_trigger, 1)

# 5. Add idempotency to themeTokensSave
old_theme_save = "    public function themeTokensSave(): never\n    {\n        $actor = RoleMiddleware::requireCan('settings.save');\n        $pdo = Database::pdo();\n        $body = Http::jsonBody();"
new_theme_save = "    public function themeTokensSave(): never\n    {\n        $actor = RoleMiddleware::requireCan('settings.save');\n        $pdo = Database::pdo();\n        // Phase 10.5: idempotency — Idempotency-Key header deduplication.\n        $idempotency = IdempotencyHelper::check(IdempotencyHelper::requestKey());\n        if ($idempotency['processed'] && $idempotency['response'] !== null) {\n            IdempotencyHelper::replay($idempotency['response']);\n        }\n        $body = Http::jsonBody();"
content = content.replace(old_theme_save, new_theme_save, 1)

# 6. Add record call at end of themeTokensSave before Http::json return
old_theme_save_end = "        Http::json([\n            'ok' => true,\n            'source' => 'draft',\n            'version' => $clean['version'] ?? ThemeTokens::CURRENT_VERSION,\n            'groups' => $clean['groups'] ?? [],\n        ]);\n    }"
new_theme_save_end = "        $response = [\n            'ok' => true,\n            'source' => 'draft',\n            'version' => $clean['version'] ?? ThemeTokens::CURRENT_VERSION,\n            'groups' => $clean['groups'] ?? [],\n        ];\n        // Record idempotency result for replay protection.\n        $key = IdempotencyHelper::requestKey();\n        if ($key !== null) {\n            IdempotencyHelper::record($key, 200, $response);\n        }\n        Http::json($response);\n    }"
content = content.replace(old_theme_save_end, new_theme_save_end, 1)

# 7. Add deployVersion + isFeatureFlagEnabled helper methods before pageLimit
old_page_limit = "    /**\n     * @return array{0: int, 1: int}\n     */\n    private function pageLimit(): array"

new_methods = """    /**
     * GET /api/v1/deploy/version — deploy version + DB version preflight.
     * Returns { deployVersion, dbVersion, ready: bool }. No auth (readiness probe).
     */
    public function deployVersion(): never
    {
        $pdo = Database::pdo();
        $ready = true;
        $dbVersion = null;

        // Preflight: verify site_settings schema / required tables exist.
        try {
            $stmt = $pdo->prepare('SELECT COUNT(*) FROM site_settings');
            $stmt->execute();
            $stmt->fetchColumn();
        } catch (\\Throwable) {
            $ready = false;
        }

        // Read deploy_version + db_version from site_settings.
        $map = $this->readSiteSettingsMap($pdo, ['deploy_version', 'db_version']);
        $deployVersion = $map['deploy_version'] ?? null;
        $dbVersion = $map['db_version'] ?? null;

        Http::json([
            'ok' => $ready,
            'deployVersion' => $deployVersion,
            'dbVersion' => $dbVersion,
            'ready' => $ready,
        ]);
    }

    /**
     * Phase 10.5: Read a feature flag from site_settings. Defaults off (false)
     * when the flag key is missing — fail closed.
     *
     * @param string $flagKey e.g. 'ff_health_endpoint', 'ff_backup_endpoint'
     * @return bool
     */
    private function isFeatureFlagEnabled(string $flagKey): bool
    {
        $pdo = Database::pdo();
        $map = $this->readSiteSettingsMap($pdo, [$flagKey]);
        $val = $map[$flagKey] ?? '';
        return strtolower((string) $val) === '1';
    }

    /**
     * @return array{0: int, 1: int}
     */
    private function pageLimit(): array"""

content = content.replace(old_page_limit, new_methods, 1)

with open(path, 'w') as f:
    f.write(content)

print("AdminApiController.php updated successfully")

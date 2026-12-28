<?php
declare(strict_types=1);

namespace App\Middleware;

use App\Config\Database;
use App\Support\Http;

/**
 * WordPress-style dynamic RBAC engine supporting 8 built-in roles,
 * 8 granular capabilities, and unlimited custom roles stored in `role_permissions`.
 */
final class RoleMiddleware
{
    public const ALL_CAPABILITIES = [
        'manage_options',
        'edit_chapters',
        'publish_chapters',
        'manage_mcqs',
        'manage_users',
        'moderate_reports',
        'manage_teams',
        'view_analytics',
        'chapters.review_assign',
        'chapters.review_approve',
        'chapters.schedule_publish',
        'chapters.unpublish',
        'content.bilingual',
        'mcqs.qa_report',
        'mcqs.qa_review',
        'content.import',
        'content.import_rollback',
        'content.provenance',
        'search.perform',
    ];

    /** Legacy PHP role keys kept only for normalizing old DB rows; never loaded as active roles. */
    public const LEGACY_ROLE_MAP = [
        'owner'          => 'super_admin',
        'content_editor' => 'topper',
        'subject_expert' => 'topper',
        'teacher'        => 'mentor',
        'moderator'      => 'mentor',
        'support'        => 'tutor',
    ];

    /**
     * Canonical action -> required capability rules (single source of truth for PHP routes,
     * controllers, and admin UI visibility).
     *
     * `any` means at least one listed capability; `super_admin` restricts to platform ownership.
     *
     * @var array<string, array{any?: array<int, string>, super_admin?: bool}>
     */
    public const ACTION_RULES = [
        'dashboard.view'         => ['any' => self::ALL_CAPABILITIES],
        'users.list'             => ['any' => ['manage_users']],
        'users.create'           => ['any' => ['manage_users']],
        'users.create_staff'     => ['super_admin' => true],
        'users.role_change'      => ['super_admin' => true],
        'users.ban'              => ['super_admin' => true],
        'users.reset_progress'   => ['any' => ['manage_users']],
        'users.reset_password'   => ['any' => ['manage_users']],
        'chapters.list'          => ['any' => ['edit_chapters', 'publish_chapters', 'manage_mcqs']],
        'chapters.view_full'     => ['any' => ['edit_chapters', 'publish_chapters', 'manage_mcqs']],
        'chapters.update'        => ['any' => ['edit_chapters']],
        'chapters.tag_mcq'       => ['any' => ['manage_mcqs']],
        'chapters.save_notes'    => ['any' => ['edit_chapters', 'publish_chapters']],
        'chapters.publish'       => ['any' => ['publish_chapters']],
        'chapters.transition_edit' => ['any' => ['edit_chapters', 'publish_chapters']],
        'chapters.transition_publish' => ['any' => ['publish_chapters']],
        'chapters.save_taxonomy' => ['any' => ['edit_chapters']],
        'content.checks'         => ['any' => ['edit_chapters', 'publish_chapters', 'manage_mcqs']],
        'chapters.review_assign' => ['any' => ['edit_chapters', 'publish_chapters']],
        'chapters.review_approve'=> ['any' => ['publish_chapters']],
        'chapters.schedule_publish'=> ['any' => ['publish_chapters']],
        'chapters.unpublish'     => ['any' => ['edit_chapters', 'publish_chapters']],
        'content.bilingual'      => ['any' => ['edit_chapters', 'publish_chapters', 'manage_mcqs']],
        'content.checks'         => ['any' => ['edit_chapters', 'publish_chapters', 'manage_mcqs']],
        'mcqs.bulk_tag'          => ['any' => ['manage_mcqs']],
        'mcqs.qa_report'         => ['any' => ['manage_mcqs', 'edit_chapters', 'publish_chapters']],
        'mcqs.qa_review'         => ['any' => ['publish_chapters', 'manage_mcqs']],
        'content.import'         => ['any' => ['publish_chapters', 'manage_mcqs', 'edit_chapters']],
        'content.import_rollback'=> ['any' => ['publish_chapters']],
        'content.provenance'     => ['any' => ['manage_mcqs', 'edit_chapters', 'publish_chapters']],
        'search.perform'         => ['any' => ['edit_chapters', 'publish_chapters', 'manage_mcqs', 'manage_users']],
        'media.list'             => ['any' => ['edit_chapters', 'publish_chapters']],
        'media.upload'           => ['any' => ['edit_chapters', 'publish_chapters']],
        'media.save_ebook'       => ['any' => ['edit_chapters', 'publish_chapters']],
        'feeds.update'           => ['any' => ['edit_chapters', 'publish_chapters', 'manage_options']],
        'feeds.item_update'      => ['any' => ['edit_chapters', 'publish_chapters', 'manage_options']],
        'feeds.item_delete'      => ['any' => ['edit_chapters', 'publish_chapters', 'manage_options']],
        'teams.list'             => ['any' => ['manage_teams']],
        'teams.save'             => ['any' => ['manage_teams']],
        'teams.delete'           => ['any' => ['manage_teams']],
        'reports.list'           => ['any' => ['moderate_reports']],
        'reports.resolve'        => ['any' => ['moderate_reports']],
        'audit.logs'             => ['any' => ['manage_options', 'manage_users']],
        'roles.list'             => ['any' => ['manage_users', 'manage_options']],
        'roles.save'             => ['super_admin' => true],
        'roles.delete'           => ['super_admin' => true],
        'settings.read'          => ['any' => ['manage_options']],
        'settings.save'          => ['any' => ['manage_options']],
        'tools.health'           => ['any' => ['manage_options', 'view_analytics']],
        'tools.export'           => ['super_admin' => true],
        'tools.import'           => ['super_admin' => true],
        'content.import'         => ['any' => ['edit_chapters', 'publish_chapters', 'manage_mcqs']],
        'content.import_rollback'=> ['any' => ['publish_chapters', 'manage_options']],
        'content.provenance'     => ['any' => ['edit_chapters', 'publish_chapters', 'manage_mcqs', 'view_analytics']],
        'search.perform'         => ['any' => ['manage_options', 'edit_chapters', 'publish_chapters', 'manage_mcqs']],
    ];

    /**
     * Built-in roles — single shared system with Android app.
     *
     * Canonical roles (same on Android + PHP website):
     *   super_admin, admin, tutor, mentor, tester, topper, student
     *
     * Legacy PHP role names are mapped in normalizeRole() so existing DB rows keep working.
     *
     * @return array<string, array{display_name: string, description: string, capabilities: array<int, string>}>
     */
    public static function defaultRoles(): array
    {
        return [
            'super_admin' => [
                'display_name' => 'Super Admin (Owner)',
                'description' => 'Full platform ownership, system settings, backups, and custom role builder.',
                'capabilities' => self::ALL_CAPABILITIES,
            ],
            'admin' => [
                'display_name' => 'Admin (Operations)',
                'description' => 'Operations management for users, analytics, feeds, teams, and site options.',
                'capabilities' => ['manage_options', 'manage_users', 'manage_teams', 'view_analytics', 'moderate_reports', 'publish_chapters'],
            ],
            'tutor' => [
                'display_name' => 'Tutor (Helpdesk)',
                'description' => 'Views user profiles, resets progress/passwords, and checks read-only logs.',
                'capabilities' => ['manage_users', 'view_analytics'],
            ],
            'mentor' => [
                'display_name' => 'Mentor (Batch Lead)',
                'description' => 'Manages team tests and views student/batch analytics.',
                'capabilities' => ['manage_teams', 'view_analytics', 'moderate_reports'],
            ],
            'tester' => [
                'display_name' => 'QA Tester',
                'description' => 'Quality assurance role for testing platform features.',
                'capabilities' => ['moderate_reports'],
            ],
            'topper' => [
                'display_name' => 'Topper / Educator',
                'description' => 'Recognized high-performing student, no admin capabilities.',
                'capabilities' => [],
            ],
            'student' => [
                'display_name' => 'Student',
                'description' => 'Standard learning portal user with no /admin access.',
                'capabilities' => [],
            ],
        ];
    }

    public static function normalizeRole(string $raw): string
    {
        $role = strtolower(trim($raw));

        // Map legacy PHP role names to the shared canonical Android roles.
        if (isset(self::LEGACY_ROLE_MAP[$role])) {
            return self::LEGACY_ROLE_MAP[$role];
        }

        return preg_match('/^[a-z0-9_]{2,48}$/', $role) === 1 ? $role : 'student';
    }

    /**
     * Loads all roles and capability arrays from `role_permissions` (with safe defaults fallback).
     *
     * @return array<string, array{role_key: string, display_name: string, description: string, capabilities: array<int, string>, is_system: bool}>
     */
    public static function loadRoles(): array
    {
        $result = [];
        try {
            $rows = Database::pdo()->query(
                'SELECT role_key, display_name, description, capabilities_json, is_system FROM role_permissions ORDER BY is_system DESC, role_key ASC'
            )->fetchAll();
            foreach ($rows as $row) {
                $rawKey = strtolower(trim((string) $row['role_key']));
                // Legacy seeded role rows are normalized away; ignore their stale capability arrays.
                if (isset(self::LEGACY_ROLE_MAP[$rawKey])) {
                    continue;
                }
                $key = self::normalizeRole($rawKey);
                $caps = json_decode((string) ($row['capabilities_json'] ?? '[]'), true);
                $validCaps = is_array($caps)
                    ? array_values(array_intersect(self::ALL_CAPABILITIES, $caps))
                    : [];
                $result[$key] = [
                    'role_key' => $key,
                    'display_name' => (string) $row['display_name'],
                    'description' => (string) $row['description'],
                    'capabilities' => $validCaps,
                    'is_system' => ((int) ($row['is_system'] ?? 0)) === 1,
                ];
            }
        } catch (\Throwable) {
            // Fallback to built-in matrix if DB table is not initialized yet
        }

        // Ensure canonical system roles always exist even when an older DB only has legacy rows.
        foreach (self::defaultRoles() as $k => $meta) {
            if (!isset($result[$k])) {
                $result[$k] = [
                    'role_key' => $k,
                    'display_name' => $meta['display_name'],
                    'description' => $meta['description'],
                    'capabilities' => $meta['capabilities'],
                    'is_system' => true,
                ];
            }
        }

        return $result;
    }

    /**
     * @return array<int, string>
     */
    public static function capabilitiesFor(string $rawRole): array
    {
        $role = self::normalizeRole($rawRole);
        if ($role === 'super_admin') {
            return self::ALL_CAPABILITIES;
        }
        $roles = self::loadRoles();
        return $roles[$role]['capabilities'] ?? [];
    }

    /**
     * Maps capabilities to allowed wp-admin sidebar section keys.
     *
     * @return array<int, string>
     */
    public static function permissionsFor(string $rawRole): array
    {
        $caps = self::capabilitiesFor($rawRole);
        if ($caps === []) {
            return [];
        }
        $tabs = ['dashboard', 'ai'];
        if (in_array('edit_chapters', $caps, true) || in_array('publish_chapters', $caps, true)) {
            $tabs[] = 'chapters';
            $tabs[] = 'media';
            $tabs[] = 'feeds';
        }
        if (in_array('manage_mcqs', $caps, true)) {
            $tabs[] = 'mcqs';
        }
        if (in_array('mcqs.qa_report', $caps, true) || in_array('manage_mcqs', $caps, true)
            || in_array('edit_chapters', $caps, true) || in_array('publish_chapters', $caps, true)) {
            $tabs[] = 'mcq-qa-report';
        }
        if (in_array('manage_teams', $caps, true)) {
            $tabs[] = 'teams';
        }
        if (in_array('manage_users', $caps, true)) {
            $tabs[] = 'users';
        }
        if (in_array('moderate_reports', $caps, true)) {
            $tabs[] = 'reports';
        }
        if (in_array('content.bilingual', $caps, true) || in_array('edit_chapters', $caps, true) || in_array('publish_chapters', $caps, true)) {
            $tabs[] = 'bilingual-report';
        }
        if (in_array('content.import', $caps, true) || in_array('content.provenance', $caps, true) || in_array('content.import_rollback', $caps, true)) {
            $tabs[] = 'import-provenance';
        }
        if (in_array('manage_options', $caps, true)) {
            $tabs[] = 'appearance';
            $tabs[] = 'tools';
            $tabs[] = 'settings';
        }
        return array_values(array_unique($tabs));
    }

    public static function hasCapability(array $user, string $capability): bool
    {
        $role = self::normalizeRole((string) ($user['role'] ?? 'student'));
        if ($role === 'super_admin') {
            return true;
        }
        return in_array($capability, self::capabilitiesFor($role), true);
    }

    /**
     * Central `can(...)` decision for a canonical admin action.
     *
     * @param array<string, mixed> $user
     */
    public static function can(array $user, string $action): bool
    {
        $rule = self::ACTION_RULES[$action] ?? null;
        if ($rule === null) {
            return false;
        }
        $role = self::normalizeRole((string) ($user['role'] ?? 'student'));
        if (!empty($rule['super_admin'])) {
            return $role === 'super_admin';
        }
        foreach ($rule['any'] ?? [] as $capability) {
            if (self::hasCapability($user, $capability)) {
                return true;
            }
        }
        return false;
    }

    /**
     * @return array<string, bool>
     */
    public static function canMapFor(string $rawRole): array
    {
        $user = ['role' => self::normalizeRole($rawRole)];
        $map = [];
        foreach (array_keys(self::ACTION_RULES) as $action) {
            $map[$action] = self::can($user, $action);
        }
        return $map;
    }

    /**
     * Enforces a canonical action rule against the authenticated PHP session/JWT actor.
     *
     * @return array<string, mixed>
     */
    public static function requireCan(string $action): array
    {
        $user = AuthMiddleware::requireUser();
        $user['role'] = self::normalizeRole((string) ($user['role'] ?? 'student'));
        if (!self::can($user, $action)) {
            Http::error("Missing required capability for action: {$action}.", 403);
        }
        return $user;
    }

    /**
     * @return array<string, mixed>
     */
    public static function requireCapability(string $capability): array
    {
        $user = AuthMiddleware::requireUser();
        $user['role'] = self::normalizeRole((string) ($user['role'] ?? 'student'));
        if (!self::hasCapability($user, $capability)) {
            Http::error("Missing required capability: {$capability}.", 403);
        }
        return $user;
    }

    /**
     * @param array<int, string> $capabilities
     * @return array<string, mixed>
     */
    public static function requireAnyCapability(array $capabilities): array
    {
        $user = AuthMiddleware::requireUser();
        $user['role'] = self::normalizeRole((string) ($user['role'] ?? 'student'));
        foreach ($capabilities as $cap) {
            if (self::hasCapability($user, $cap)) {
                return $user;
            }
        }
        Http::error('Insufficient permissions for this action.', 403);
    }

    /**
     * @param array<int, string> $allowedRoles
     * @return array<string, mixed>
     */
    public static function requireRole(array $allowedRoles): array
    {
        $user = AuthMiddleware::requireUser();
        $role = self::normalizeRole((string) ($user['role'] ?? 'student'));
        $user['role'] = $role;
        if (!in_array($role, $allowedRoles, true)) {
            Http::error('Insufficient role permissions.', 403);
        }
        return $user;
    }

    /**
     * Allows any role that holds at least one admin capability (excludes standard students).
     *
     * @return array<string, mixed>
     */
    public static function requireStaff(): array
    {
        $user = AuthMiddleware::requireUser();
        $role = self::normalizeRole((string) ($user['role'] ?? 'student'));
        $user['role'] = $role;
        if (self::capabilitiesFor($role) === []) {
            Http::error('Admin dashboard access requires a staff role.', 403);
        }
        return $user;
    }

    /**
     * @return array<string, mixed>
     */
    public static function requireSuperAdmin(): array
    {
        return self::requireRole(['super_admin']);
    }
}

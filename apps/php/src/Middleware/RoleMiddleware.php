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
    ];

    /**
     * Built-in 8-role matrix (seeded into `role_permissions` on boot).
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
            'content_editor' => [
                'display_name' => 'Content Editor (CMS)',
                'description' => 'Creates, edits, and publishes chapters, notes, taxonomy, and MCQ tags.',
                'capabilities' => ['edit_chapters', 'publish_chapters', 'manage_mcqs'],
            ],
            'subject_expert' => [
                'display_name' => 'Subject Expert (Reviewer)',
                'description' => 'Reviews and verifies chapter notes and NEET/JEE/Board MCQs.',
                'capabilities' => ['edit_chapters', 'manage_mcqs', 'view_analytics'],
            ],
            'teacher' => [
                'display_name' => 'Teacher (Batch Lead)',
                'description' => 'Manages team tests and views student/batch analytics.',
                'capabilities' => ['manage_teams', 'view_analytics', 'moderate_reports'],
            ],
            'moderator' => [
                'display_name' => 'Moderator (Community)',
                'description' => 'Reviews flagged questions, mistake reports, and team moderation.',
                'capabilities' => ['moderate_reports', 'manage_teams'],
            ],
            'support' => [
                'display_name' => 'Support (Helpdesk)',
                'description' => 'Views user profiles, resets progress/passwords, and checks read-only logs.',
                'capabilities' => ['manage_users', 'view_analytics'],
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
                $caps = json_decode((string) ($row['capabilities_json'] ?? '[]'), true);
                $validCaps = is_array($caps)
                    ? array_values(array_intersect(self::ALL_CAPABILITIES, $caps))
                    : [];
                $key = self::normalizeRole((string) $row['role_key']);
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

        if ($result === []) {
            foreach (self::defaultRoles() as $k => $meta) {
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
        $tabs = ['dashboard'];
        if (in_array('edit_chapters', $caps, true) || in_array('publish_chapters', $caps, true)) {
            $tabs[] = 'chapters';
            $tabs[] = 'media';
            $tabs[] = 'feeds';
        }
        if (in_array('manage_mcqs', $caps, true)) {
            $tabs[] = 'mcqs';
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
        if (in_array('manage_options', $caps, true)) {
            $tabs[] = 'appearance';
            $tabs[] = 'tools';
            $tabs[] = 'settings';
        } elseif (self::normalizeRole($rawRole) === 'support') {
            $tabs[] = 'tools';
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

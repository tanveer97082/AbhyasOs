<?php
declare(strict_types=1);

namespace App\Support;

/**
 * Single source of truth for chapter/notice content lifecycle (2.2).
 *
 * Legacy records without a status default to `published` for transition
 * purposes (back-compat; no migration of stored files).
 */
final class ContentStatus
{
    public const STATUSES = ['draft', 'in-review', 'approved', 'published', 'scheduled', 'archived', 'trash'];

    /** @var array<string, array<string, string>> from => to => required capability tier */
    private const TRANSITIONS = [
        'draft'     => ['in-review' => 'edit', 'trash' => 'edit'],
        'in-review' => ['draft' => 'edit', 'approved' => 'publish', 'trash' => 'edit'],
        'approved'  => ['published' => 'publish', 'scheduled' => 'publish', 'trash' => 'edit'],
        'scheduled' => ['published' => 'publish', 'draft' => 'publish', 'trash' => 'edit'],
        'published' => ['archived' => 'publish', 'trash' => 'edit'],
        'archived'  => ['published' => 'publish', 'trash' => 'edit'],
        'trash'     => ['draft' => 'edit'],
    ];

    public static function isValid(mixed $status): bool
    {
        return is_string($status) && in_array(strtolower(trim($status)), self::STATUSES, true);
    }

    public static function normalizeStatus(mixed $status): ?string
    {
        if (!is_string($status)) {
            return null;
        }
        $clean = strtolower(trim($status));
        return in_array($clean, self::STATUSES, true) ? $clean : null;
    }

    /**
     * Current effective status of a stored record; missing/invalid -> published.
     *
     * @param array<string, mixed> $record
     */
    public static function currentStatus(array $record): string
    {
        return self::normalizeStatus($record['publishStatus'] ?? $record['status'] ?? null) ?? 'published';
    }

    public static function isValidTransition(string $from, string $to): bool
    {
        $from = self::normalizeStatus($from) ?? 'published';
        $toNorm = self::normalizeStatus($to);
        if ($toNorm === null) {
            return false;
        }
        if ($from === $toNorm) {
            return true; // no-op save, not a transition
        }
        return isset(self::TRANSITIONS[$from][$toNorm]);
    }

    public static function canTransition(string $from, string $to): bool
    {
        return self::isValidTransition($from, $to);
    }

    /** @return 'edit'|'publish'|null null for same-state no-op saves */
    public static function requiredCapability(string $from, string $to): ?string
    {
        $fromNorm = self::normalizeStatus($from) ?? 'published';
        $toNorm = self::normalizeStatus($to);
        if ($toNorm === null || $fromNorm === $toNorm) {
            return null;
        }
        return self::TRANSITIONS[$fromNorm][$toNorm] ?? null;
    }

    /**
     * RoleMiddleware ACTION_RULES key for a transition tier (null for no-op).
     * 'edit' allows edit_chapters or publish_chapters (same holders as chapters.save_notes).
     */
    public static function requiredAction(string $from, string $to): ?string
    {
        return match (self::requiredCapability($from, $to)) {
            'edit' => 'chapters.transition_edit',
            'publish' => 'chapters.transition_publish',
            default => null,
        };
    }

    /** Parses ISO-8601 / datetime-local input to UTC `Y-m-d\TH:i:s\Z`, or null. Naive values are read as UTC. */
    public static function parsePublishAt(string $raw): ?string
    {
        $raw = trim($raw);
        if ($raw === '') {
            return null;
        }
        try {
            $dt = new \DateTimeImmutable($raw, new \DateTimeZone('UTC'));
        } catch (\Throwable $e) {
            \App\Support\RequestLogger::log([], true, 'ContentStatus.parsePublishAt: ' . $e->getMessage());
            return null;
        }
        return $dt->setTimezone(new \DateTimeZone('UTC'))->format('Y-m-d\TH:i:s\Z');
    }

    public static function isFuturePublishAt(?string $normalized, ?int $nowTs = null): bool
    {
        if ($normalized === null || $normalized === '') {
            return false;
        }
        $ts = strtotime($normalized);
        return $ts !== false && $ts > ($nowTs ?? time());
    }
}

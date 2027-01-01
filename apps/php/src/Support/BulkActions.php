<?php
declare(strict_types=1);

namespace App\Support;

use App\Config\Env;
use App\Middleware\RoleMiddleware;
use App\Support\AuditLogger;
use App\Support\ContentStatus;
use App\Support\NotesRepository;
use App\Support\Http;

/**
 * Final class providing bulk operation helpers for chapters, MCQs, media, notices, and users.
 * All methods gate via RoleMiddleware::requireCan() at the controller level;
 * this class focuses on the business logic & atomic JSON writes.
 */
final class BulkActions
{
	/** @var array{foundation: int, board: int, neet: int, jee: int} */
	private static $tierLevelMap = [
		'foundation' => 1,
		'board' => 2,
		'neet' => 3,
		'jee' => 4,
	];

	/** @var array{foundation: string, board: string, neet: string, jee: string} */
	private static $tierLayerMap = [
		'foundation' => 'L1',
		'board' => 'L2',
		'neet' => 'L3',
		'jee' => 'L4',
	];

	/**
	 * Validates chapter exists, applies up to 200 MCQ tags,
	 * returns per-chapter result summary.
	 *
	 * @return array{ok, updatedCount, chapterId, subject, class, subjectId}|array{error}
	 */
	public static function tagMCQsChapter(string $class, string $subject, int $chapterId, array $mcqTags): array
	{
		$actor = RoleMiddleware::requireCan('mcqs.bulk_tag');
		$repo = new NotesRepository();

		$rel = $repo->chapterRelativePath($class, $subject, $chapterId);
		if ($rel === null) {
			return ['error' => "Unknown chapter mapping: {$class}/{$subject}/{$chapterId}", 'ok' => false];
		}

		$chapter = $repo->readSafeJson($rel);
		if ($chapter === null || !is_array($chapter['mcqs'] ?? null)) {
			return ['error' => 'Chapter MCQs not found on disk.', 'ok' => false];
		}

		// Cap tags at 200 (same as existing controller logic)
		$tags = array_slice($mcqTags, 0, 200);
		if ($tags === []) {
			return ['error' => 'No MCQ tags provided.', 'ok' => false];
		}

		$layerMap = ['foundation' => 1, 'board' => 2, 'neet' => 3, 'jee' => 4];
		$levelMap = ['foundation' => 'L1', 'board' => 'L2', 'neet' => 'L3', 'jee' => 'L4'];

		$tagMap = [];
		foreach ($tags as $t) {
			if (is_array($t) && !empty($t['mcqId'])) {
				$tagMap[(string) $t['mcqId']] = $t;
			}
		}

		$updatedCount = 0;
		foreach ($chapter['mcqs'] as &$mcq) {
			$id = (string) ($mcq['id'] ?? '');
			if (!isset($tagMap[$id])) {
				continue;
			}
			$entry = $tagMap[$id];
			if (!empty($entry['topicId'])) {
				$mcq['topicId'] = substr(trim((string) $entry['topicId']), 0, 120);
			}
			$tier = strtolower(trim((string) ($entry['tier'] ?? '')));
			if ($tier !== '' && isset($layerMap[$tier])) {
				$mcq['tier'] = $tier;
				$mcq['layer'] = $layerMap[$tier];
				$mcq['level'] = $levelMap[$tier];
			}
			$updatedCount++;
		}
		unset($mcq);

		if (!$repo->writeSafeJson($rel, $chapter)) {
			return ['error' => 'Failed to write tagged MCQs.', 'ok' => false];
		}

		// Note: AuditLogger::record is called by the controller; we keep it here for consistency
		// but the controller handles the actual recording to avoid duplication.

		return [
			'ok' => true,
			'updatedCount' => $updatedCount,
			'chapterId' => $chapterId,
			'subject' => $subject,
			'class' => $class,
			'subjectId' => $repo->resolveSubjectId($class, $subject),
		];
	}

	/**
	 * Validates notices exist (from bseb_2027_notices.json),
	 * applies topicIds and tier to each notice's MCQ tags,
	 * returns per-notice results.
	 *
	 * @return array{noticeId, ok, error?, topicId, tier, updated}[]
	 */
	public static function bulkTagNotices(string $noticeIds, array $topicIds, string $tier): array
	{
		$actor = RoleMiddleware::requireCan('notice.bulk_tag');
		$repo = new NotesRepository();

		$allowedTiers = ['foundation', 'board', 'neet', 'jee'];
		$cleanTier = strtolower(trim($tier));
		if (!in_array($cleanTier, $allowedTiers, true)) {
			return ['error' => "Invalid tier '{$tier}'. Allowed: " . implode(', ', $allowedTiers), 'ok' => false];
		}

		// Parse comma-separated notice IDs
		$idArray = array_map('trim', explode(',', $noticeIds));
		$idArray = array_filter($idArray, fn (string $id): bool => $id !== '');

		if ($idArray === []) {
			return ['error' => 'No notice IDs provided.', 'ok' => false];
		}

		// Validate topicIds is a non-empty array
		if (!is_array($topicIds) || count($topicIds) === 0) {
			return ['error' => 'Valid topicIds array required.', 'ok' => false];
		}

		// Read notices file
		$noticesPath = 'bseb_2027_notices.json';
		$notices = $repo->readSafeJson($noticesPath);
		if ($notices === null || !is_array($notices)) {
			return ['error' => "Notices file {$noticesPath} not found or invalid.", 'ok' => false];
		}

		$layerMap = ['foundation' => 1, 'board' => 2, 'neet' => 3, 'jee' => 4];
		$levelMap = ['foundation' => 'L1', 'board' => 'L2', 'neet' => 'L3', 'jee' => 'L4'];

		$topicId = substr(trim((string) ($topicIds[0] ?? '')), 0, 120);
		$results = [];

		foreach ($idArray as $noticeId) {
			$found = false;
			foreach ($notices as &$notice) {
				if (!is_array($notice) || (string) ($notice['id'] ?? '') !== $noticeId) {
					continue;
				}
				$found = true;

				// Apply topicId and tier to the notice's MCQ tags field (if present)
				$updated = 0;
				if (isset($notice['mcqs']) && is_array($notice['mcqs'])) {
					foreach ($notice['mcqs'] as &$mcq) {
						if (!is_array($mcq)) {
							continue;
						}
						$mcq['topicId'] = $topicId;
						$mcq['tier'] = $cleanTier;
						$mcq['layer'] = $layerMap[$cleanTier] ?? 0;
						$mcq['level'] = $levelMap[$cleanTier] ?? 'L1';
						$updated++;
					}
					unset($mcq);
					$notice['updatedCount'] = $updated;
				} else {
					// No MCQs field; just record that we tagged the notice with topicId/tier
					$notice['topicId'] = $topicId;
					$notice['tier'] = $cleanTier;
					$notice['updatedCount'] = 0;
				}

				// Update metadata
				$notice['updatedAt'] = gmdate('Y-m-d\TH:i:s\Z');
				$notice['editedBy'] = (int) ($actor['id'] ?? 0);

				// Re-index: find and replace the modified notice, or unshift if not found
				$key = array_search($noticeId, array_column($notices, 'id', 'id'));
				if ($key !== false) {
					$notices[$key] = $notice;
				} else {
					array_unshift($notices, $notice);
				}

				$results[] = [
					'noticeId' => $noticeId,
					'ok' => true,
					'topicId' => $topicId,
					'tier' => $cleanTier,
					'updated' => $notice['updatedCount'] ?? 0,
				];
				break;
			}
			unset($notice);

			if (!$found) {
				$results[] = [
					'noticeId' => $noticeId,
					'ok' => false,
					'error' => "Notice {$noticeId} not found.",
				];
			}
		}

		if (!$repo->writeSafeJson($noticesPath, $notices)) {
			return ['error' => 'Failed to write tagged notices.', 'ok' => false];
		}

		AuditLogger::record($actor, 'feed.notice_bulk_tag', 'notices', implode(',', $idArray), [
			'count' => count($idArray),
			'tier' => $cleanTier,
		]);

		return $results;
	}

	/**
	 * Given comma-separated filenames, validates each exists in UPLOAD_DIR,
	 * changes their status/metadata by storing a JSON sidecar {$filename}.meta.json
	 * with {status:$targetStatus}. Returns per-file results.
	 */
	public static function bulkMoveMedia(string $filenameList, string $targetStatus): array
	{
		$actor = RoleMiddleware::requireCan('media.bulk_move');
		$repo = new NotesRepository();
		$uploadDir = Env::baseDir() . '/public/uploads';

		$filenames = array_map('trim', explode(',', $filenameList));
		$results = [];

		// Realpath-confinement: resolve upload dir once for containment check
		$realUploadDir = realpath($uploadDir);
		if ($realUploadDir === false || !is_dir($realUploadDir)) {
			$realUploadDir = $uploadDir;
		}

		foreach ($filenames as $filename) {
			if ($filename === '') {
				$results[] = [
					'filename' => $filename,
					'ok' => false,
					'error' => 'Empty filename skipped.',
				];
				continue;
			}

			// Reject path traversal: no directory separators, no null bytes, no '..' segments
			if (str_contains($filename, '/') || str_contains($filename, '\\') || str_contains($filename, "\0")
				|| str_contains($filename, '..') || preg_match('/^[A-Za-z0-9._-]+$/', $filename) !== 1) {
				$results[] = [
					'filename' => $filename,
					'ok' => false,
					'error' => 'Invalid filename: only base names allowed (no path traversal).',
				];
				continue;
			}

			$filePath = $realUploadDir . DIRECTORY_SEPARATOR . $filename;
			if (!file_exists($filePath) && !is_file($filePath)) {
				$results[] = [
					'filename' => $filename,
					'ok' => false,
					'error' => "File {$filename} not found in uploads directory.",
				];
				continue;
			}

			// Realpath-confinement check: resolved path must stay inside upload dir
			$realFilePath = realpath($filePath);
			if ($realFilePath === false || str_starts_with($realFilePath, $realUploadDir . DIRECTORY_SEPARATOR) === false) {
				$results[] = [
					'filename' => $filename,
					'ok' => false,
					'error' => 'File path escapes upload directory.',
				];
				continue;
			}

			// Write sidecar meta file
			$metaPath = $realUploadDir . DIRECTORY_SEPARATOR . $filename . '.meta.json';
			$realMetaPath = realpath($metaPath);
			if ($realMetaPath === false || str_starts_with($realMetaPath, $realUploadDir . DIRECTORY_SEPARATOR) === false) {
				$results[] = [
					'filename' => $filename,
					'ok' => false,
					'error' => 'Meta file path escapes upload directory.',
				];
				continue;
			}
			$metaEncoded = json_encode(['status' => $targetStatus], JSON_UNESCAPED_UNICODE);
			if (file_put_contents($realMetaPath, $metaEncoded, LOCK_EX) === false) {
				$results[] = [
					'filename' => $filename,
					'ok' => false,
					'error' => "Failed to write sidecar meta for {$filename}.",
				];
				continue;
			}

			$results[] = [
				'filename' => $filename,
				'ok' => true,
			];
		}

		AuditLogger::record($actor, 'media.bulk_move', 'media', implode(',', $filenames), [
			'count' => count($filenames),
			'targetStatus' => $targetStatus,
		]);

		return $results;
	}

	/**
	 * Given class, subject, chapter IDs, and updates array,
	 * validates transitions via ContentStatus, gates by capability,
	 * applies updates, returns per-chapter results.
	 *
	 * Each update entry may contain optional fields:
	 *   titleEnglish, titleHindi, overview, publishStatus, status
	 * Default current status to published if absent.
	 */
	public static function bulkUpdateChapters(string $class, string $subject, array $chapterIds, array $updates): array
	{
		$actor = RoleMiddleware::requireCan('chapters.bulk_update');
		$repo = new NotesRepository();

		$layerMap = ['foundation' => 1, 'board' => 2, 'neet' => 3, 'jee' => 4];
		$levelMap = ['foundation' => 'L1', 'board' => 'L2', 'neet' => 'L3', 'jee' => 'L4'];

		$results = [];

		foreach ($chapterIds as $chapterId) {
			$rel = $repo->chapterRelativePath($class, $subject, $chapterId);
			if ($rel === null) {
				$results[] = [
					'chapterId' => $chapterId,
					'ok' => false,
					'error' => "Chapter {$class}/{$subject}/{$chapterId} not found.",
				];
				continue;
			}

			$chapter = $repo->readSafeJson($rel);
			if ($chapter === null) {
				$results[] = [
					'chapterId' => $chapterId,
					'ok' => false,
					'error' => "Chapter JSON not found at {$rel}.",
				];
				continue;
			}

			$fromStatus = ContentStatus::currentStatus($chapter);
			$toStatus = $fromStatus;

			// Apply title updates
			if (isset($updates['titleEnglish']) && is_string($updates['titleEnglish'])) {
				$chapter['titleEnglish'] = trim($updates['titleEnglish']);
			}
			if (isset($updates['titleHindi']) && is_string($updates['titleHindi'])) {
				$chapter['titleHindi'] = trim($updates['titleHindi']);
			}
			if (isset($updates['overview']) && is_string($updates['overview'])) {
				$chapter['overview'] = trim($updates['overview']);
			}

			// Handle status/publishStatus with transition validation
			$requestedStatus = $updates['publishStatus'] ?? $updates['status'] ?? null;
			if ($requestedStatus !== null) {
				$requestedStatus = ContentStatus::normalizeStatus($requestedStatus);
				if ($requestedStatus === null) {
					$results[] = [
						'chapterId' => $chapterId,
						'ok' => false,
						'error' => "Invalid status. Allowed: " . implode(', ', ContentStatus::STATUSES) . ".",
					];
					continue;
				}
				$toStatus = $requestedStatus;

				// Validate transition
				if ($toStatus !== $fromStatus) {
					if (!ContentStatus::isValidTransition($fromStatus, $toStatus)) {
						$results[] = [
							'chapterId' => $chapterId,
							'ok' => false,
							'error' => "Invalid status transition: {$fromStatus} -> {$toStatus}.",
						];
						continue;
					}
					// Gate by capability
					$requiredAction = ContentStatus::requiredAction($fromStatus, $toStatus);
					if ($requiredAction !== null && !RoleMiddleware::can($actor, $requiredAction)) {
						$results[] = [
							'chapterId' => $chapterId,
							'ok' => false,
							'error' => "Transition {$fromStatus} -> {$toStatus} requires action {$requiredAction}.",
						];
						continue;
					}
				}
				$chapter['publishStatus'] = $toStatus;
				// Clean up 'status' key if present
				unset($chapter['status']);
		 } elseif (!isset($chapter['publishStatus'])) {
				// Default current status to published if absent
				$chapter['publishStatus'] = 'published';
			}

			// Update metadata
			$existingVersion = isset($chapter['version']) && is_numeric($chapter['version'])
				? (int) $chapter['version']
				: 0;
			$chapter['version'] = max(1, $existingVersion + 1);
			$chapter['updatedAt'] = gmdate('Y-m-d\TH:i:s\Z');
			$chapter['editedBy'] = (int) ($actor['id'] ?? 0);
			$chapter['revisionId'] = Http::uuidV4();

			if (!$repo->writeSafeJson($rel, $chapter)) {
				$results[] = [
					'chapterId' => $chapterId,
					'ok' => false,
					'error' => "Failed to write chapter {$rel}.",
				];
				continue;
			}

			$results[] = [
				'chapterId' => $chapterId,
				'ok' => true,
				'status' => $chapter['publishStatus'] ?? 'published',
				'publishAt' => $chapter['publishAt'] ?? null,
				'version' => $chapter['version'],
				'revisionId' => $chapter['revisionId'],
			];
		}

		return $results;
	}

	/**
	 * Soft-deletes chapters: sets publishStatus=trash, adds trash timestamp.
	 * Does NOT physically delete files. Returns per-chapter results.
	 * 
	 * Note: Requires class and subject context to locate chapters.
	 * The caller (CmsController endpoint) should pass class+subject
	 * alongside chapterIds, or the method will attempt lookup from
	 * subjects_index.json using chapter IDs alone.
	 */
	public static function bulkDeleteChapters(array $chapterIds, string $class = '', string $subject = ''): array
	{
		// We need class and subject to locate chapters.
		// If class+subject are provided, resolve directly via chapterRelativePath;
		// otherwise fall back to scanning subjects_index.json.
		$actor = RoleMiddleware::requireCan('chapters.bulk_delete');
		$repo = new NotesRepository();

		// Build a map of chapterId -> [relPath, class, subject]
		$chapterMap = [];
		if ($class !== '' && $subject !== '') {
			foreach ($chapterIds as $chapterId) {
				$cid = (int) $chapterId;
				$rel = $repo->chapterRelativePath($class, $subject, $cid);
				if ($rel !== null) {
					$chapterMap[$cid] = [
						'rel' => $rel,
						'subject' => $subject,
						'class' => $class,
					];
				}
			}
		} else {
			$subjectsIndex = $repo->subjectsIndex();
			$chapterIdSet = array_flip(array_map('intval', $chapterIds));
			foreach ($subjectsIndex as $subjectEntry) {
				if (!is_array($subjectEntry) || !isset($subjectEntry['c'])) {
					continue;
				}
				foreach ($subjectEntry['c'] as $ch) {
					if (!is_array($ch)) {
						continue;
					}
					$cid = (int) ($ch['i'] ?? 0);
					if (isset($chapterIdSet[$cid]) && isset($ch['f']) && is_string($ch['f'])) {
						$chapterMap[$cid] = [
							'rel' => $ch['f'],
							'subject' => $subjectEntry['i'] ?? 'unknown',
							'class' => $subjectEntry['cls'] ?? 'class12',
						];
					}
				}
			}
		}

		$results = [];

		foreach ($chapterIds as $chapterId) {
			$cid = (int) $chapterId;
			if (!isset($chapterMap[$cid])) {
				$results[] = [
					'chapterId' => $chapterId,
					'ok' => false,
					'error' => "Chapter {$chapterId} not found in subjects index.",
				];
				continue;
			}

			$info = $chapterMap[$cid];
			$rel = $info['rel'];
			$fullPath = $repo->resolveSafeFilePath($rel);

			$chapter = $repo->readSafeJson($rel);
			if ($chapter === null) {
				$results[] = [
					'chapterId' => $chapterId,
					'ok' => false,
					'error' => "Chapter JSON not found at {$rel}.",
				];
				continue;
			}

			// Soft-delete: set publishStatus=trash, add trash timestamp
			$chapter['publishStatus'] = 'trash';
			$chapter['trashedAt'] = gmdate('Y-m-d\TH:i:s\Z');
			$chapter['deletedBy'] = (int) ($actor['id'] ?? 0);

			// Update metadata
			$existingVersion = isset($chapter['version']) && is_numeric($chapter['version'])
				? (int) $chapter['version']
				: 0;
			$chapter['version'] = max(1, $existingVersion + 1);
			$chapter['updatedAt'] = gmdate('Y-m-d\TH:i:s\Z');
			$chapter['revisionId'] = Http::uuidV4();

			if (!$repo->writeSafeJson($rel, $chapter)) {
				$results[] = [
					'chapterId' => $chapterId,
					'ok' => false,
					'error' => "Failed to soft-delete chapter {$rel}.",
				];
				continue;
			}

			$results[] = [
				'chapterId' => $chapterId,
				'ok' => true,
				'publishStatus' => 'trash',
				'trashedAt' => $chapter['trashedAt'] ?? null,
				'version' => $chapter['version'],
			];
		}

		return $results;
	}
}
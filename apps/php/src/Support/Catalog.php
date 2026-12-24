<?php
declare(strict_types=1);

namespace App\Support;

/**
 * Single source of truth for AbhyasOS class / exam tracks and their subjects.
 *
 * Tracks (10):
 *   class6, class7, class8, class9, class10, class11, class11cbse,
 *   class12, class12cbse, neet_jee
 *
 * Subject lists are derived from data/notes_data/subjects_index.json so the
 * catalogue stays in sync with the actual indexed content, and every class
 * selector across the portal can render from one place.
 */
final class Catalog
{
    public const CLASSES = [
        'class6'      => ['label' => 'Class 6',      'labelHi' => 'कक्षा 6',      'suffix' => '6'],
        'class7'      => ['label' => 'Class 7',      'labelHi' => 'कक्षा 7',      'suffix' => '7'],
        'class8'      => ['label' => 'Class 8',      'labelHi' => 'कक्षा 8',      'suffix' => '8'],
        'class9'      => ['label' => 'Class 9',      'labelHi' => 'कक्षा 9',      'suffix' => '9'],
        'class10'     => ['label' => 'Class 10',     'labelHi' => 'कक्षा 10',     'suffix' => '10'],
        'class11'     => ['label' => 'Class 11 BSEB','labelHi' => 'कक्षा 11 BSEB','suffix' => 'bseb11'],
        'class11cbse' => ['label' => 'Class 11 CBSE','labelHi' => 'कक्षा 11 CBSE','suffix' => 'cb11'],
        'class12'     => ['label' => 'Class 12 BSEB','labelHi' => 'कक्षा 12 BSEB','suffix' => null],
        'class12cbse' => ['label' => 'Class 12 CBSE','labelHi' => 'कक्षा 12 CBSE','suffix' => 'cb12'],
        'neet_jee'    => ['label' => 'NEET / JEE',   'labelHi' => 'NEET / JEE',   'suffix' => 'pcbm'],
    ];

    private static ?array $subjectIdsByClass = null;

    public static function all(): array
    {
        $out = [];
        foreach (self::CLASSES as $id => $meta) {
            $out[] = [
                'id' => $id,
                'label' => $meta['label'],
                'labelHi' => $meta['labelHi'],
            ];
        }
        return $out;
    }

    public static function label(string $class, bool $hindi = false): string
    {
        $meta = self::CLASSES[$class] ?? null;
        if ($meta === null) {
            return $class;
        }
        return $hindi ? $meta['labelHi'] : $meta['label'];
    }

    public static function isValid(string $class): bool
    {
        return isset(self::CLASSES[$class]);
    }

    /**
     * Returns subject IDs for a class track, derived from subjects_index.json.
     * Result is statically cached.
     *
     * @return array<int, string>
     */
    public static function subjectIds(string $class): array
    {
        if (!isset(self::CLASSES[$class])) {
            return [];
        }
        if (self::$subjectIdsByClass === null) {
            self::$subjectIdsByClass = [];
        }
        if (isset(self::$subjectIdsByClass[$class])) {
            return self::$subjectIdsByClass[$class];
        }

        $index = (new NotesRepository())->subjectsIndex();
        $suffix = self::CLASSES[$class]['suffix'] ?? null;
        $result = [];

        foreach ($index as $row) {
            $id = (string) ($row['i'] ?? '');
            if ($id === '') {
                continue;
            }
            if ($class === 'neet_jee') {
                // Physics, Chemistry, Biology, Mathematics for Class 11 + 12
                // (exact class-12 ids, plus cb11 / bseb11 / cb12 variants).
                if (preg_match('/^(physics|chemistry|mathematics|biology)(cb12|cb11|bseb11)?$/', $id) === 1) {
                    $result[] = $id;
                }
                continue;
            }
            if ($suffix === null) {
                // class12: exact subject id with no class suffix.
                if (preg_match('/^(physics|chemistry|mathematics|biology|hindi|english|urdu)$/', $id) === 1) {
                    $result[] = $id;
                }
                continue;
            }
            if (str_ends_with($id, $suffix)) {
                $result[] = $id;
            }
        }

        sort($result);
        self::$subjectIdsByClass[$class] = $result;
        return $result;
    }
}

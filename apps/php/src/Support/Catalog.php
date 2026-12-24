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
            if ($class === 'class11') {
                if (
                    str_ends_with($id, 'bseb11') ||
                    in_array($id, ['history11', 'politicalscience11', 'economics11'], true)
                ) {
                    $result[] = $id;
                }
                continue;
            }
            if ($suffix === null) {
                // class12: exact subject id with no class suffix, plus Class 12 Humanities.
                if (
                    preg_match('/^(physics|chemistry|mathematics|biology|hindi|english|urdu)$/', $id) === 1 ||
                    in_array($id, ['history12', 'politicalscience12', 'economics12'], true)
                ) {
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

    public static function classForSubject(string $subjectId): string
    {
        $id = strtolower(trim($subjectId));
        if ($id === '') {
            return 'class12';
        }
        if (str_ends_with($id, 'cb11')) {
            return 'class11cbse';
        }
        if (str_ends_with($id, 'cb12')) {
            return 'class12cbse';
        }
        if (str_ends_with($id, 'bseb11') || str_ends_with($id, '11')) {
            return 'class11';
        }
        if (str_ends_with($id, '10')) {
            return 'class10';
        }
        if (str_ends_with($id, '9')) {
            return 'class9';
        }
        if (str_ends_with($id, '8')) {
            return 'class8';
        }
        if (str_ends_with($id, '7')) {
            return 'class7';
        }
        if (str_ends_with($id, '6')) {
            return 'class6';
        }
        return 'class12';
    }

    /**
     * All 38 official districts of Bihar for student profile selection.
     *
     * @return array<int, string>
     */
    public static function biharDistricts(): array
    {
        return [
            'Patna', 'Gaya', 'Muzaffarpur', 'Bhagalpur', 'Darbhanga', 'Purnia', 'Begusarai',
            'Saran (Chhapra)', 'Nalanda', 'Rohtas', 'Vaishali', 'Samastipur', 'Katihar',
            'East Champaran', 'West Champaran', 'Siwan', 'Gopalganj', 'Madhubani', 'Saharsa',
            'Munger', 'Bhojpur (Ara)', 'Buxar', 'Aurangabad', 'Nawada', 'Jamui', 'Jehanabad',
            'Kaimur (Bhabua)', 'Kishanganj', 'Araria', 'Supaul', 'Madhepura', 'Sitamarhi',
            'Sheohar', 'Lakhisarai', 'Sheikhpura', 'Banka', 'Khagaria', 'Arwal',
        ];
    }

    /**
     * Preset student avatar badges matching apps/web/src/ui/studentAvatars.ts.
     *
     * @return array<int, array{id: string, labelEn: string, labelHi: string, bgA: string, bgB: string, fg: string, glyph: string}>
     */
    public static function studentAvatars(): array
    {
        return [
            [
                'id' => 'scholar',
                'labelEn' => 'Scholar',
                'labelHi' => 'विद्वान',
                'bgA' => '#0F4C5C',
                'bgB' => '#14B8A6',
                'fg' => '#FFFFFF',
                'glyph' => '<path d="M12 6l12 6-12 6L0 12 12 6zm-7 9.2V20c0 1.8 3.1 3.5 7 3.5s7-1.7 7-3.5v-4.8l-7 3.5-7-3.5z" transform="translate(8 7) scale(0.92)"/>',
            ],
            [
                'id' => 'bio',
                'labelEn' => 'Bio Med',
                'labelHi' => 'बायो मेड',
                'bgA' => '#065F46',
                'bgB' => '#10B981',
                'fg' => '#FFFFFF',
                'glyph' => '<path d="M7 4c4 3 6 5 10 8M17 4c-4 3-6 5-10 8M7 12c4 3 6 5 10 8M17 12c-4 3-6 5-10 8M8.5 7h7M8.5 15h7" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" fill="none" transform="translate(8 8)"/>',
            ],
            [
                'id' => 'physics',
                'labelEn' => 'Physics',
                'labelHi' => 'भौतिकी',
                'bgA' => '#0C4A6E',
                'bgB' => '#38BDF8',
                'fg' => '#FFFFFF',
                'glyph' => '<g transform="translate(20 20)"><circle r="2.8" fill="currentColor"/><ellipse rx="11" ry="4.4" fill="none" stroke="currentColor" stroke-width="1.7" transform="rotate(30)"/><ellipse rx="11" ry="4.4" fill="none" stroke="currentColor" stroke-width="1.7" transform="rotate(-30)"/><ellipse rx="11" ry="4.4" fill="none" stroke="currentColor" stroke-width="1.7" transform="rotate(90)"/></g>',
            ],
            [
                'id' => 'chem',
                'labelEn' => 'Chem Lab',
                'labelHi' => 'रसायन',
                'bgA' => '#4C1D95',
                'bgB' => '#8B5CF6',
                'fg' => '#FFFFFF',
                'glyph' => '<path d="M10 3h4v5l5.5 9.2A2.2 2.2 0 0 1 17.6 20.5H6.4a2.2 2.2 0 0 1-1.9-3.3L10 8V3zm-2 11.5h8" stroke="currentColor" stroke-width="2" stroke-linejoin="round" fill="none" transform="translate(8 8)"/>',
            ],
            [
                'id' => 'math',
                'labelEn' => 'Math Ace',
                'labelHi' => 'गणितज्ञ',
                'bgA' => '#92400E',
                'bgB' => '#F59E0B',
                'fg' => '#FFFFFF',
                'glyph' => '<text x="20" y="26" text-anchor="middle" fill="currentColor" font-size="18" font-weight="900" font-family="Georgia,serif">π</text>',
            ],
            [
                'id' => 'rocket',
                'labelEn' => 'Rank 1',
                'labelHi' => 'रैंक 1',
                'bgA' => '#9F1239',
                'bgB' => '#FB7185',
                'fg' => '#FFFFFF',
                'glyph' => '<path d="M12 2c4.2 2.4 6.5 6.8 6.5 11.2L15 16.5H9L5.5 13.2C5.5 8.8 7.8 4.4 12 2zm0 5.5a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM9 19l3 3 3-3H9z" fill="currentColor" transform="translate(8 8)"/>',
            ],
            [
                'id' => 'book',
                'labelEn' => 'Reader',
                'labelHi' => 'अध्येता',
                'bgA' => '#1E3A8A',
                'bgB' => '#60A5FA',
                'fg' => '#FFFFFF',
                'glyph' => '<path d="M3 5.5A2.5 2.5 0 0 1 5.5 3H11v16H5.5A2.5 2.5 0 0 0 3 21V5.5zm18 0A2.5 2.5 0 0 0 18.5 3H13v16h5.5a2.5 2.5 0 0 1 2.5 2V5.5z" fill="currentColor" transform="translate(8 8)"/>',
            ],
            [
                'id' => 'owl',
                'labelEn' => 'Night Owl',
                'labelHi' => 'नाइट आउल',
                'bgA' => '#1F2937',
                'bgB' => '#FBBF24',
                'fg' => '#FFFFFF',
                'glyph' => '<path d="M16.5 13.5A7.5 7.5 0 0 1 8.5 3.5a7.5 7.5 0 1 0 11 9.5 6.2 6.2 0 0 1-3 .5z" fill="currentColor" transform="translate(9 8)"/>',
            ],
        ];
    }
}

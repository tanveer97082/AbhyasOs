<?php
declare(strict_types=1);

namespace App\Controllers;

use App\Support\Http;
use App\Support\NotesRepository;

/**
 * Renders modular PHP templates (`views/*.php`) with zero frontend build step.
 */
final class PageController
{
    public function render(string $page): never
    {
        Http::securityHeaders(true);
        $allowed = ['dashboard', 'notes', 'flashcards', 'revision', 'cbt', 'analytics', 'feeds', 'team', 'admin'];
        $activePage = in_array($page, $allowed, true) ? $page : 'dashboard';

        $notes = new NotesRepository();
        $subjects = $notes->subjectsIndex();
        $teamCode = strtoupper(preg_replace('/[^A-Z0-9]/', '', strtoupper((string) ($_GET['team'] ?? ''))) ?? '');

        $pageTitle = match ($activePage) {
            'notes' => 'Notes Reader — AbhyasOS',
            'flashcards' => 'Flashcards & Formula Pocket — AbhyasOS',
            'revision' => 'Quick Revision & Mistake Book — AbhyasOS',
            'cbt' => 'CBT Exam Studio — AbhyasOS',
            'analytics' => 'Test History & Analytics — AbhyasOS',
            'feeds' => 'Official Notices & Ebooks — AbhyasOS',
            'team' => 'Team Hub — AbhyasOS',
            'admin' => 'Admin Console — AbhyasOS',
            default => 'Dashboard — AbhyasOS',
        };

        $viewsDir = dirname(__DIR__, 2) . '/views';
        if ($activePage === 'admin') {
            require $viewsDir . '/admin.php';
            exit;
        }
        $contentView = $viewsDir . '/' . $activePage . '.php';

        require $viewsDir . '/layout.php';
        exit;
    }
}

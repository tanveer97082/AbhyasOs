<?php
declare(strict_types=1);

use App\Support\Catalog;
use App\Support\Http;
use App\Support\SessionService;
?>
<section class="section">
  <div class="section-head">
    <div>
      <h1>Quick Revision &amp; Mistake Book</h1>
    </div>
    <button type="button" id="revRefreshBtn" class="btn btn-sm">Refresh Revision</button>
  </div>

  <p id="revStatus" class="status" role="status"></p>

  <div id="revAuthGate" class="card stack" hidden style="margin-bottom:16px; border:1px dashed var(--brand); background:var(--brand-soft);">
    <div class="actions" style="justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px;">
      <div>
        <strong id="revGateTitle">Sign in to sync your Mistake Book &amp; Pinned Topics</strong>
        <p class="muted" id="revGateDesc" style="margin:4px 0 0;">Save weak topics, review CBT mistakes, and keep chapter bookmarks synced across devices.</p>
      </div>
      <div class="actions">
        <button type="button" id="revSignInBtn" class="btn btn-primary btn-sm">Sign In</button>
        <a href="/cbt" id="revGateCbtLink" class="btn btn-ghost btn-sm">Start CBT Mock</a>
      </div>
    </div>
  </div>

  <!-- Phase 3A — Header selector bar (Class / Subject / Chapter + offline hint) -->
  <div class="card filter-bar rev-studio-header" id="revStudioHeader">
    <label class="field">
      <span id="revClassLabel">Class</span>
<?php $ssrClassVal = (string) ($ssrClass ?? 'class12'); $isSsrAuthed = !empty($ssrUser); ?>
      <select id="revClass" data-class-sync>
        <?php foreach (Catalog::all() as $cls): ?>
          <option value="<?= Http::esc($cls['id']) ?>"<?= $cls['id'] === $ssrClassVal ? ' selected' : '' ?>>
            <?= Http::esc($cls['label']) ?>
          </option>
        <?php endforeach; ?>
      </select>
    </label>
    <label class="field">
      <span id="revSubjectSelLabel">Subject</span>
      <select id="revSubjectSel">
        <option value="">Select subject…</option>
      </select>
    </label>
    <label class="field">
      <span id="revChapterLabel">Chapter</span>
      <select id="revChapterSelect">
        <option value="1">Chapter 1</option>
      </select>
      <input type="hidden" id="revChapterId" value="1" />
    </label>
    <button type="button" id="revLoadChapterBtn" class="btn btn-primary">Load Chapter</button>
    <span id="revOfflineHint" class="offline-hint" title="Offline-ready">📱 Offline · deck cached in browser</span>
  </div>
  <p id="revStudioStatus" class="status" role="status"></p>

  <!-- Phase 3A — Tabbed mode strip: all 13 Quick Revision Studio modules -->
  <div class="rev-mode-strip" id="revModeStrip" role="tablist" aria-label="Quick Revision Studio modes">
    <button type="button" class="rev-mode-btn is-active" data-rev-mode="chapter_quiz" aria-selected="true" tabindex="0">
      <span class="rev-mode-icon">✓</span><span class="rev-mode-label">10-Q Chapter Quiz</span>
    </button>
    <button type="button" class="rev-mode-btn" data-rev-mode="mistakes" aria-selected="false" tabindex="-1">
      <span class="rev-mode-icon">📕</span><span class="rev-mode-label">Mistakes</span><span class="rev-badge" id="revBadgeMistakes"><?= $isSsrAuthed ? '…' : '0' ?></span>
    </button>
    <button type="button" class="rev-mode-btn" data-rev-mode="weak_topics" aria-selected="false" tabindex="-1">
      <span class="rev-mode-icon">🎯</span><span class="rev-mode-label">Weak Topics</span><span class="rev-badge" id="revBadgeWeakTopics"><?= $isSsrAuthed ? '…' : '0' ?></span>
    </button>
    <button type="button" class="rev-mode-btn" data-rev-mode="due_today" aria-selected="false" tabindex="-1">
      <span class="rev-mode-icon">⏰</span><span class="rev-mode-label">Due Today</span><span class="rev-badge" id="revBadgeDueToday">…</span>
    </button>
    <button type="button" class="rev-mode-btn" data-rev-mode="flashcards" aria-selected="false" tabindex="-1">
      <span class="rev-mode-icon">🃏</span><span class="rev-mode-label">Flashcards</span>
    </button>
    <button type="button" class="rev-mode-btn" data-rev-mode="diagram_quiz" aria-selected="false" tabindex="-1" data-rev-conditional="1">
      <span class="rev-mode-icon">🔬</span><span class="rev-mode-label">Diagram Quiz</span>
    </button>
    <button type="button" class="rev-mode-btn" data-rev-mode="last_hour" aria-selected="false" tabindex="-1">
      <span class="rev-mode-icon">⚡</span><span class="rev-mode-label">Last-Hour Sheet</span>
    </button>
    <button type="button" class="rev-mode-btn" data-rev-mode="rapid_sheet" aria-selected="false" tabindex="-1">
      <span class="rev-mode-icon">📄</span><span class="rev-mode-label">5-Min Sheet</span>
    </button>
    <button type="button" class="rev-mode-btn" data-rev-mode="sprint" aria-selected="false" tabindex="-1">
      <span class="rev-mode-icon">🔥</span><span class="rev-mode-label">10-Q Sprint</span>
    </button>
    <button type="button" class="rev-mode-btn" data-rev-mode="true_false" aria-selected="false" tabindex="-1">
      <span class="rev-mode-icon">✓/✕</span><span class="rev-mode-label">True/False</span>
    </button>
    <button type="button" class="rev-mode-btn" data-rev-mode="fill_blank" aria-selected="false" tabindex="-1">
      <span class="rev-mode-icon">✎</span><span class="rev-mode-label">Fill Blanks</span>
    </button>
    <button type="button" class="rev-mode-btn" data-rev-mode="autoplay" aria-selected="false" tabindex="-1">
      <span class="rev-mode-icon">▶</span><span class="rev-mode-label">Auto / Audio</span>
    </button>
    <button type="button" class="rev-mode-btn" data-rev-mode="match" aria-selected="false" tabindex="-1">
      <span class="rev-mode-icon">🔗</span><span class="rev-mode-label">Match Pairs</span>
    </button>
  </div>

  <!-- Phase 3A–3C — Studio panels (one visible at a time; Mistake Book panel moved here) -->
  <div id="revStudioPanels" class="rev-studio-panels">

    <div id="revPanel-chapter_quiz" class="rev-panel" hidden>
      <h2 class="rev-panel-title" id="revPanelChapterQuizTitle">10-Q Chapter Quiz</h2>
      <div id="revQuizStatus" class="status" role="status"></div>
      <div id="revQuizDeck" class="rev-quiz-deck"><p class="muted">Loading chapter questions…</p></div>
    </div>

    <div id="revPanel-due_today" class="rev-panel" hidden>
      <h2 class="rev-panel-title" id="revPanelDueTodayTitle">Due Today</h2>
      <div id="revDueStatus" class="status" role="status"></div>
      <div id="revDueList" class="stack"></div>
    </div>

    <div id="revPanel-flashcards" class="rev-panel" hidden>
      <h2 class="rev-panel-title" id="revPanelFlashcardsTitle">Flashcards</h2>
      <div id="revFcStatus" class="status" role="status"></div>
      <div id="revFcStage" class="fc-stage section" hidden>
        <div id="revFcCard" class="fc-card" tabindex="0" role="button" aria-label="Flip flashcard">
          <div class="fc-inner">
            <div class="fc-face fc-front">
              <span id="revFcCardMeta" class="badge">Definition</span>
              <h2 id="revFcFrontText"></h2>
              <p class="muted">Tap or press Enter to reveal answer</p>
            </div>
            <div class="fc-face fc-back">
              <span id="revFcBackMeta" class="badge">Answer</span>
              <p id="revFcBackText" class="fc-answer"></p>
            </div>
          </div>
        </div>
        <div class="actions fc-controls no-print">
          <button type="button" id="revFcPrevBtn" class="btn btn-ghost">Previous</button>
          <button type="button" id="revFcFlipBtn" class="btn">Flip Card</button>
          <button type="button" id="revFcMasterBtn" class="btn btn-primary">Mark as Mastered</button>
          <button type="button" id="revFcNextBtn" class="btn btn-ghost">Next</button>
        </div>
      </div>
      <div id="revFcPocket" class="section stack"></div>
      <div class="actions" style="margin-top:10px;">
        <button type="button" id="revFcLoadBtn" class="btn btn-primary">Load Deck</button>
      </div>
    </div>

    <div id="revPanel-diagram_quiz" class="rev-panel" hidden>
      <h2 class="rev-panel-title" id="revPanelDiagramTitle">Diagram Quiz</h2>
      <div id="revDiagramStatus" class="status" role="status"></div>
      <div id="revDiagramPanel" class="rev-diagram-card"></div>
    </div>

    <div id="revPanel-last_hour" class="rev-panel" hidden>
      <h2 class="rev-panel-title" id="revPanelLastHourTitle">Last-Hour Sheet</h2>
      <div id="revLastHourStatus" class="status" role="status"></div>
      <div id="revLastHour" class="rev-sheet"></div>
    </div>

    <div id="revPanel-weak_topics" class="rev-panel" hidden>
      <h2 class="rev-panel-title" id="revPanelWeakTitle">Weak Topics</h2>
      <div id="revWeakStatus" class="status" role="status"></div>
      <div id="revWeakList" class="stack"></div>
    </div>

    <div id="revPanel-rapid_sheet" class="rev-panel" hidden>
      <h2 class="rev-panel-title" id="revPanelRapidTitle">5-Min Sheet</h2>
      <div id="revRapidStatus" class="status" role="status"></div>
      <div id="revRapidSheet" class="rev-sheet"></div>
    </div>

    <div id="revPanel-sprint" class="rev-panel" hidden>
      <h2 class="rev-panel-title" id="revPanelSprintTitle">10-Q Sprint</h2>
      <div id="revSprintStatus" class="status" role="status"></div>
      <div id="revSprintDeck" class="rev-quiz-deck"></div>
      <div id="revSprintTimer" class="timer"></div>
    </div>

    <div id="revPanel-true_false" class="rev-panel" hidden>
      <h2 class="rev-panel-title" id="revPanelTfTitle">True/False</h2>
      <div id="revTfStatus" class="status" role="status"></div>
      <div id="revTfDeck" class="rev-quiz-deck"></div>
    </div>

    <div id="revPanel-fill_blank" class="rev-panel" hidden>
      <h2 class="rev-panel-title" id="revPanelFbTitle">Fill Blanks</h2>
      <div id="revFbStatus" class="status" role="status"></div>
      <div id="revFbDeck" class="rev-quiz-deck"></div>
    </div>

    <div id="revPanel-autoplay" class="rev-panel" hidden>
      <h2 class="rev-panel-title" id="revPanelAutoplayTitle">Auto / Audio</h2>
      <div id="revAutoStatus" class="status" role="status"></div>
      <div class="rev-autoplay-controls">
        <button type="button" id="revAutoToggle" class="btn btn-primary">▶ Auto-Play</button>
        <button type="button" id="revAudioToggle" class="btn btn-sm">🔊 Read Aloud</button>
        <div class="seg-group">
          <button type="button" class="seg-btn active" data-rev-tts-rate="1">1×</button>
          <button type="button" class="seg-btn" data-rev-tts-rate="1.25">1.25×</button>
          <button type="button" class="seg-btn" data-rev-tts-rate="1.5">1.5×</button>
        </div>
      </div>
      <div id="revAutoDeck" class="stack"></div>
    </div>

    <div id="revPanel-match" class="rev-panel" hidden>
      <h2 class="rev-panel-title" id="revPanelMatchTitle">Match Pairs</h2>
      <div id="revMatchStatus" class="status" role="status"></div>
      <div id="revMatchBoard" class="rev-match-board"></div>
    </div>

    <div id="revPanel-mistakes" class="rev-panel" hidden>
      <h2 id="revMistakesHeading">Mistake Book (Wrong &amp; Skipped Topics)</h2>
      <div id="revMistakesList" class="stack">Sign in above to load topics where you missed questions in CBT tests.</div>
    </div>

  </div>

  <!-- Unchanged: Pin a Topic + Pinned Topics -->
  <div class="grid-2">
    <div class="card stack" id="revPinCard">
      <h2 id="revPinHeading">Pin a Topic for Fast Recall</h2>
      <div id="pinFormGuestNote" class="stack" hidden>
        <p class="muted" id="pinFormGuestMsg">Sign in above to pin topics to your personal recall list.</p>
      </div>
      <form id="pinTopicForm" class="stack">
      <input type="hidden" name="csrf_token" value="<?= Http::esc(SessionService::csrfToken()) ?>">
        <div class="grid-2">
          <label class="field">
            <span id="revSubjectLabel">Subject</span>
            <select name="subjectId" id="revSubject">
              <option value="physics">Physics</option>
              <option value="chemistry">Chemistry</option>
              <option value="biology">Biology</option>
              <option value="mathematics">Mathematics</option>
            </select>
          </label>
          <label class="field">
            <span id="revTopicPickerLabel">Topic</span>
            <select id="revTopicSelect" aria-label="Select topic">
              <option value="">Loading topics…</option>
            </select>
          </label>
        </div>
        <label class="field">
          <span id="revTopicIdLabel">Topic ID (searchable)</span>
          <input type="text" id="revTopicIdInput" name="topicId" list="revTopicList" required maxlength="120" placeholder="Search or enter topic ID (e.g. physics-1-t2)" autocomplete="off" />
          <datalist id="revTopicList"></datalist>
        </label>
        <label class="field">
          <span id="revTitleLabel">Display Title</span>
          <input type="text" id="revTitleInput" name="title" required maxlength="255" placeholder="Coulomb's Law &amp; Superposition" />
        </label>
        <button type="submit" id="revPinSubmitBtn" class="btn btn-primary btn-sm">Pin Topic</button>
      </form>
    </div>

    <div class="card stack">
      <h2 id="revPinnedHeading">Pinned Topics</h2>
      <div id="revPinnedList" class="stack">
        <p class="muted">Sign in to view and sync pinned topics.</p>
      </div>
    </div>
  </div>

  <!-- Unchanged: Saved Bookmarks -->
  <div id="bookmarks" class="card stack section">
    <h2 id="revBookmarksHeading">Saved Bookmarks</h2>
    <div id="revBookmarksList" class="stack">Sign in above to view your saved chapter bookmarks.</div>
  </div>
</section>

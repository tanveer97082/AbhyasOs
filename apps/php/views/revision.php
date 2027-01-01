<?php
declare(strict_types=1);

use App\Support\Catalog;
use App\Support\Http;
use App\Support\SessionService;
?>
<section class="section">
  <div class="section-head">
    <div>
      <h1 data-i18n="revTitle">Quick Revision &amp; Mistake Book</h1>
    </div>
    <button type="button" id="revRefreshBtn" class="btn btn-sm" data-i18n="revBtnRefresh">Refresh Revision</button>
  </div>

  <p id="revStatus" class="status alert alert-secondary" role="status"></p>

  <div id="revAuthGate" class="card stack" hidden style="margin-bottom:16px; border:1px dashed var(--brand); background:var(--brand-soft);">
    <div class="actions" style="justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px;">
      <div>
        <strong id="revGateTitle">Sign in to sync your Mistake Book &amp; Pinned Topics</strong>
        <p class="muted" id="revGateDesc" style="margin:4px 0 0;" data-i18n="revGateDesc">Save weak topics, review CBT mistakes, and keep chapter bookmarks synced across devices.</p>
      </div>
      <div class="actions">
        <button type="button" id="revSignInBtn" class="btn btn-primary btn-sm" data-i18n="revBtnSignIn">Sign In</button>
        <a href="/cbt" id="revGateCbtLink" class="btn btn-outline-secondary btn-sm" data-i18n="revLinkStartCbt">Start CBT Mock</a>
      </div>
    </div>
  </div>

  <!-- Phase 3A — Header selector bar (Class / Subject / Chapter + offline hint) -->
  <div class="card filter-bar rev-studio-header" id="revStudioHeader">
    <label class="field">
      <span id="revClassLabel" data-i18n="revLblClass">Class</span>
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
      <span id="revSubjectSelLabel" data-i18n="revLblSubject">Subject</span>
      <select id="revSubjectSel">
        <option value="" data-i18n="revSelectSubject">Select subject…</option>
      </select>
    </label>
    <label class="field">
      <span id="revChapterLabel" data-i18n="revLblChapter">Chapter</span>
      <select id="revChapterSelect">
        <option value="1" data-i18n="revChapter1">Chapter 1</option>
      </select>
      <input type="hidden" id="revChapterId" value="1" />
    </label>
    <button type="button" id="revLoadChapterBtn" class="btn btn-primary" data-i18n="revBtnLoadChapter">Load Chapter</button>
    <span id="revOfflineHint" class="offline-hint" title="Offline-ready" data-i18n="revOfflineHint">📱 Offline · deck cached in browser</span>
  </div>
  <p id="revStudioStatus" class="status alert alert-secondary" role="status"></p>

  <!-- Phase 3A — Tabbed mode strip: all 13 Quick Revision Studio modules -->
  <div class="rev-mode-strip" id="revModeStrip" role="tablist" aria-label="Quick Revision Studio modes">
    <button type="button" class="rev-mode-btn is-active" data-rev-mode="chapter_quiz" aria-selected="true" tabindex="0">
      <span class="rev-mode-icon">✓</span><span class="rev-mode-label" data-i18n="revModeChapterQuiz">10-Q Chapter Quiz</span>
    </button>
    <button type="button" class="rev-mode-btn" data-rev-mode="mistakes" aria-selected="false" tabindex="-1">
      <span class="rev-mode-icon">📕</span><span class="rev-mode-label" data-i18n="revModeMistakes">Mistakes</span><span class="rev-badge" id="revBadgeMistakes"><?= $isSsrAuthed ? '…' : '0' ?></span>
    </button>
    <button type="button" class="rev-mode-btn" data-rev-mode="weak_topics" aria-selected="false" tabindex="-1">
      <span class="rev-mode-icon">🎯</span><span class="rev-mode-label" data-i18n="revModeWeakTopics">Weak Topics</span><span class="rev-badge" id="revBadgeWeakTopics"><?= $isSsrAuthed ? '…' : '0' ?></span>
    </button>
    <button type="button" class="rev-mode-btn" data-rev-mode="due_today" aria-selected="false" tabindex="-1">
      <span class="rev-mode-icon">⏰</span><span class="rev-mode-label" data-i18n="revModeDueToday">Due Today</span><span class="rev-badge" id="revBadgeDueToday">…</span>
    </button>
    <button type="button" class="rev-mode-btn" data-rev-mode="flashcards" aria-selected="false" tabindex="-1">
      <span class="rev-mode-icon">🃏</span><span class="rev-mode-label" data-i18n="revModeFlashcards">Flashcards</span>
    </button>
    <button type="button" class="rev-mode-btn" data-rev-mode="diagram_quiz" aria-selected="false" tabindex="-1" data-rev-conditional="1">
      <span class="rev-mode-icon">🔬</span><span class="rev-mode-label" data-i18n="revModeDiagramQuiz">Diagram Quiz</span>
    </button>
    <button type="button" class="rev-mode-btn" data-rev-mode="last_hour" aria-selected="false" tabindex="-1">
      <span class="rev-mode-icon">⚡</span><span class="rev-mode-label" data-i18n="revModeLastHour">Last-Hour Sheet</span>
    </button>
    <button type="button" class="rev-mode-btn" data-rev-mode="rapid_sheet" aria-selected="false" tabindex="-1">
      <span class="rev-mode-icon">📄</span><span class="rev-mode-label" data-i18n="revModeFiveMinSheet">5-Min Sheet</span>
    </button>
    <button type="button" class="rev-mode-btn" data-rev-mode="sprint" aria-selected="false" tabindex="-1">
      <span class="rev-mode-icon">🔥</span><span class="rev-mode-label" data-i18n="revModeSprint">10-Q Sprint</span>
    </button>
    <button type="button" class="rev-mode-btn" data-rev-mode="true_false" aria-selected="false" tabindex="-1">
      <span class="rev-mode-icon">✓/✕</span><span class="rev-mode-label" data-i18n="revModeTrueFalse">True/False</span>
    </button>
    <button type="button" class="rev-mode-btn" data-rev-mode="fill_blank" aria-selected="false" tabindex="-1">
      <span class="rev-mode-icon">✎</span><span class="rev-mode-label" data-i18n="revModeFillBlanks">Fill Blanks</span>
    </button>
    <button type="button" class="rev-mode-btn" data-rev-mode="autoplay" aria-selected="false" tabindex="-1">
      <span class="rev-mode-icon">▶</span><span class="rev-mode-label" data-i18n="revModeAutoAudio">Auto / Audio</span>
    </button>
    <button type="button" class="rev-mode-btn" data-rev-mode="match" aria-selected="false" tabindex="-1">
      <span class="rev-mode-icon">🔗</span><span class="rev-mode-label" data-i18n="revModeMatchPairs">Match Pairs</span>
    </button>
  </div>

  <!-- Phase 3A–3C — Studio panels (one visible at a time; Mistake Book panel moved here) -->
  <div id="revStudioPanels" class="rev-studio-panels">

    <div id="revPanel-chapter_quiz" class="rev-panel" hidden>
      <h2 class="rev-panel-title" id="revPanelChapterQuizTitle" data-i18n="revPanelChapterQuiz">10-Q Chapter Quiz</h2>
      <div id="revQuizStatus" class="status alert alert-secondary" role="status"></div>
      <div id="revQuizDeck" class="rev-quiz-deck"><p class="muted" data-i18n="revQuizLoading">Loading chapter questions…</p></div>
    </div>

    <div id="revPanel-due_today" class="rev-panel" hidden>
      <h2 class="rev-panel-title" id="revPanelDueTodayTitle" data-i18n="revPanelDueToday">Due Today</h2>
      <div id="revDueStatus" class="status alert alert-secondary" role="status"></div>
      <div id="revDueList" class="stack"></div>
    </div>

    <div id="revPanel-flashcards" class="rev-panel" hidden>
      <h2 class="rev-panel-title" id="revPanelFlashcardsTitle" data-i18n="revPanelFlashcards">Flashcards</h2>
      <div id="revFcStatus" class="status alert alert-secondary" role="status"></div>
      <div id="revFcStage" class="fc-stage section" hidden>
        <div id="revFcCard" class="fc-card" tabindex="0" role="button" aria-label="Flip flashcard">
          <div class="fc-inner">
            <div class="fc-face fc-front">
              <span id="revFcCardMeta" class="badge" data-i18n="revFcMetaDefinition">Definition</span>
              <h2 id="revFcFrontText"></h2>
              <p class="muted" data-i18n="revFcTapReveal">Tap or press Enter to reveal answer</p>
            </div>
            <div class="fc-face fc-back">
              <span id="revFcBackMeta" class="badge" data-i18n="revFcMetaAnswer">Answer</span>
              <p id="revFcBackText" class="fc-answer"></p>
            </div>
          </div>
        </div>
        <div class="actions fc-controls no-print">
          <button type="button" id="revFcPrevBtn" class="btn btn-outline-secondary" data-i18n="revFcBtnPrevious">Previous</button>
          <button type="button" id="revFcFlipBtn" class="btn" data-i18n="revFcBtnFlip">Flip Card</button>
          <button type="button" id="revFcMasterBtn" class="btn btn-primary" data-i18n="revFcBtnMastered">Mark as Mastered</button>
          <button type="button" id="revFcNextBtn" class="btn btn-outline-secondary" data-i18n="revFcBtnNext">Next</button>
        </div>
      </div>
      <div id="revFcPocket" class="section stack"></div>
      <div class="actions" style="margin-top:10px;">
        <button type="button" id="revFcLoadBtn" class="btn btn-primary" data-i18n="revFcBtnLoadDeck">Load Deck</button>
      </div>
    </div>

    <div id="revPanel-diagram_quiz" class="rev-panel" hidden>
      <h2 class="rev-panel-title" id="revPanelDiagramTitle" data-i18n="revPanelDiagramQuiz">Diagram Quiz</h2>
      <div id="revDiagramStatus" class="status alert alert-secondary" role="status"></div>
      <div id="revDiagramPanel" class="rev-diagram-card"></div>
    </div>

    <div id="revPanel-last_hour" class="rev-panel" hidden>
      <h2 class="rev-panel-title" id="revPanelLastHourTitle" data-i18n="revPanelLastHour">Last-Hour Sheet</h2>
      <div id="revLastHourStatus" class="status alert alert-secondary" role="status"></div>
      <div id="revLastHour" class="rev-sheet"></div>
    </div>

    <div id="revPanel-weak_topics" class="rev-panel" hidden>
      <h2 class="rev-panel-title" id="revPanelWeakTitle" data-i18n="revPanelWeakTopics">Weak Topics</h2>
      <div id="revWeakStatus" class="status alert alert-secondary" role="status"></div>
      <div id="revWeakList" class="stack"></div>
    </div>

    <div id="revPanel-rapid_sheet" class="rev-panel" hidden>
      <h2 class="rev-panel-title" id="revPanelRapidTitle" data-i18n="revPanelRapidSheet">5-Min Sheet</h2>
      <div id="revRapidStatus" class="status alert alert-secondary" role="status"></div>
      <div id="revRapidSheet" class="rev-sheet"></div>
    </div>

    <div id="revPanel-sprint" class="rev-panel" hidden>
      <h2 class="rev-panel-title" id="revPanelSprintTitle" data-i18n="revPanelSprint">10-Q Sprint</h2>
      <div id="revSprintStatus" class="status alert alert-secondary" role="status"></div>
      <div id="revSprintDeck" class="rev-quiz-deck"></div>
      <div id="revSprintTimer" class="timer"></div>
    </div>

    <div id="revPanel-true_false" class="rev-panel" hidden>
      <h2 class="rev-panel-title" id="revPanelTfTitle" data-i18n="revPanelTrueFalse">True/False</h2>
      <div id="revTfStatus" class="status alert alert-secondary" role="status"></div>
      <div id="revTfDeck" class="rev-quiz-deck"></div>
    </div>

    <div id="revPanel-fill_blank" class="rev-panel" hidden>
      <h2 class="rev-panel-title" id="revPanelFbTitle" data-i18n="revPanelFillBlanks">Fill Blanks</h2>
      <div id="revFbStatus" class="status alert alert-secondary" role="status"></div>
      <div id="revFbDeck" class="rev-quiz-deck"></div>
    </div>

    <div id="revPanel-autoplay" class="rev-panel" hidden>
      <h2 class="rev-panel-title" id="revPanelAutoplayTitle" data-i18n="revPanelAutoplay">Auto / Audio</h2>
      <div id="revAutoStatus" class="status alert alert-secondary" role="status"></div>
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
      <h2 class="rev-panel-title" id="revPanelMatchTitle" data-i18n="revPanelMatchPairs">Match Pairs</h2>
      <div id="revMatchStatus" class="status alert alert-secondary" role="status"></div>
      <div id="revMatchBoard" class="rev-match-board"></div>
    </div>

    <div id="revPanel-mistakes" class="rev-panel" hidden>
      <h2 id="revMistakesHeading" data-i18n="revMistakesHeading">Mistake Book (Wrong &amp; Skipped Topics)</h2>
      <div id="revMistakesList" class="stack" data-i18n="revMistakesEmpty">Sign in above to load topics where you missed questions in CBT tests.</div>
    </div>

  </div>

  <!-- Unchanged: Pin a Topic + Pinned Topics -->
  <div class="grid-2">
    <div class="card stack" id="revPinCard">
      <h2 id="revPinHeading" data-i18n="revPinHeading">Pin a Topic for Fast Recall</h2>
      <div id="pinFormGuestNote" class="stack" hidden>
        <p class="muted" id="pinFormGuestMsg" data-i18n="revPinGuestMsg">Sign in above to pin topics to your personal recall list.</p>
      </div>
      <form id="pinTopicForm" class="stack" method="post" action="/api/revision/bookmark">
      <input type="hidden" name="csrf_token" value="<?= Http::esc(SessionService::csrfToken()) ?>">
        <div class="grid-2">
          <label class="field">
            <span id="revSubjectLabel" data-i18n="revPinLblSubject">Subject</span>
            <select name="subjectId" id="revSubject">
              <option value="physics" data-i18n="revSubjectPhysics">Physics</option>
              <option value="chemistry" data-i18n="revSubjectChemistry">Chemistry</option>
              <option value="biology" data-i18n="revSubjectBiology">Biology</option>
              <option value="mathematics" data-i18n="revSubjectMathematics">Mathematics</option>
            </select>
          </label>
          <label class="field">
            <span id="revTopicPickerLabel" data-i18n="revPinLblTopic">Topic</span>
            <select id="revTopicSelect" aria-label="Select topic">
              <option value="" data-i18n="revTopicLoading">Loading topics…</option>
            </select>
          </label>
        </div>
        <label class="field">
          <span id="revTopicIdLabel" data-i18n="revPinLblTopicId">Topic ID (searchable)</span>
          <input type="text" id="revTopicIdInput" name="topicId" list="revTopicList" required maxlength="120" placeholder="Search or enter topic ID (e.g. physics-1-t2)" autocomplete="off" />
          <datalist id="revTopicList"></datalist>
        </label>
        <label class="field">
          <span id="revTitleLabel" data-i18n="revPinLblTitle">Display Title</span>
          <input type="text" id="revTitleInput" name="title" required maxlength="255" placeholder="Coulomb's Law &amp; Superposition" />
        </label>
        <button type="submit" id="revPinSubmitBtn" class="btn btn-primary btn-sm" data-i18n="revBtnPinTopic">Pin Topic</button>
      </form>
    </div>

    <div class="card stack">
      <h2 id="revPinnedHeading" data-i18n="revPinnedHeading">Pinned Topics</h2>
      <div id="revPinnedList" class="stack">
        <p class="muted" data-i18n="revPinnedEmpty">Sign in to view and sync pinned topics.</p>
      </div>
    </div>
  </div>

  <!-- Unchanged: Saved Bookmarks -->
  <div id="bookmarks" class="card stack section">
    <h2 id="revBookmarksHeading" data-i18n="revBookmarksHeading">Saved Bookmarks</h2>
    <div id="revBookmarksList" class="stack" data-i18n="revBookmarksEmpty">Sign in above to view your saved chapter bookmarks.</div>
  </div>
</section>

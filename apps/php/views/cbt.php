<?php
declare(strict_types=1);

use App\Support\Catalog;
use App\Support\Http;
use App\Support\NotesRepository;
use App\Support\SessionService;

/** @var string $teamCode */
$ssrClassVal = (string) ($ssrClass ?? 'class12');
$defaultClassIds = array_flip(Catalog::subjectIds($ssrClassVal));
$defaultSubjects = [];
foreach ((new NotesRepository())->subjectsIndex() as $row) {
    if (is_array($row) && isset($row['i']) && isset($defaultClassIds[(string) $row['i']])) {
        $defaultSubjects[] = $row;
    }
}
?>
<section class="section cbt-page-section">
  <div class="section-head">
    <div>
      <h1 data-i18n="cbtTitle">CBT Exam Studio</h1>
    </div>
    <div class="toolbar no-print">
      <button type="button" id="cbtToggleSetupBtn" class="btn btn-sm btn-outline-secondary" hidden aria-expanded="false" aria-controls="cbtSetupForm" data-i18n="cbtBtnChangeSettings">Change Test Settings</button>
    </div>
  </div>

  <div class="cbt-presets-bar no-print" id="cbtPresetsBar" role="group" aria-label="Quick Exam Presets">
    <button type="button" class="btn btn-sm btn-outline-secondary" data-cbt-preset="bseb50" data-i18n="cbtPresetBseb50">BSEB 50% Choice (50/100)</button>
    <button type="button" class="btn btn-sm btn-outline-secondary" data-cbt-preset="board100" data-i18n="cbtPresetBoard100">Full 100Q Board Mock</button>
    <button type="button" class="btn btn-sm btn-outline-secondary" data-cbt-preset="neet" data-i18n="cbtPresetNeet">NEET UG (+4/-1)</button>
    <button type="button" class="btn btn-sm btn-outline-secondary" data-cbt-preset="jee" data-i18n="cbtPresetJee">JEE Main (+4/-1)</button>
    <button type="button" class="btn btn-sm btn-outline-secondary" data-cbt-preset="jee_adv" data-i18n="cbtPresetJeeAdv">JEE Advanced (+4/-1)</button>
  </div>

  <form id="cbtSetupForm" class="card filter-bar" method="post" action="/api/quiz/generate">
  <input type="hidden" name="csrf_token" value="<?= Http::esc(SessionService::csrfToken()) ?>">
    <label class="field field-compact">
      <span data-cbt-i18n="lblClass">Class</span>
      <select name="class" id="cbtClass" data-class-sync>
        <?php foreach (Catalog::all() as $cls): ?>
          <option value="<?= Http::esc($cls['id']) ?>"<?= $cls['id'] === $ssrClassVal ? ' selected' : '' ?>>
            <?= Http::esc($cls['label']) ?>
          </option>
        <?php endforeach; ?>
      </select>
    </label>
    <label class="field field-wide">
      <span data-cbt-i18n="lblSubject">Subject</span>
      <select name="subject" id="cbtSubject">
        <?php if ($defaultSubjects === []): ?>
          <option value="" data-i18n="cbtSelectSubject">Select subject…</option>
        <?php else: ?>
          <?php foreach ($defaultSubjects as $s): ?>
            <option value="<?= Http::esc((string) $s['i']) ?>"><?= Http::esc((string) ($s['e'] ?? $s['h'] ?? $s['i'])) ?></option>
          <?php endforeach; ?>
        <?php endif; ?>
      </select>
    </label>
    <label class="field field-wide">
      <span data-cbt-i18n="lblChapter">Chapter</span>
      <select id="cbtChapter" name="chapterSelect">
        <option value="" data-i18n="cbtAllCustom">All / Custom</option>
      </select>
    </label>
    <label class="field">
      <span data-cbt-i18n="lblChapterIds">Chapter IDs (comma)</span>
      <input type="text" name="chapterIds" value="1" placeholder="1,2,3" />
    </label>
    <label class="field">
      <span data-cbt-i18n="lblTopicIds">Topic IDs (optional)</span>
      <input type="text" name="topicIds" placeholder="physics-1-t2" />
    </label>
    <label class="field">
      <span data-cbt-i18n="lblTier">Tier</span>
      <select name="tier" id="cbtTier">
        <option value="board" data-i18n="cbtTierBoard">Board (+1 / 0)</option>
        <option value="foundation" data-i18n="cbtTierFoundation">Foundation (+1 / 0)</option>
        <option value="neet" data-i18n="cbtTierNeet">NEET (+4 / -1)</option>
        <option value="jee" data-i18n="cbtTierJee">JEE (+4 / -1)</option>
        <option value="jee_adv" data-i18n="cbtTierJeeAdv">JEE Advanced (+4 / -1)</option>
      </select>
    </label>
    <label class="field">
      <span data-cbt-i18n="lblCount">Count</span>
      <input type="number" name="count" id="cbtCount" min="1" max="100" value="10" />
    </label>
    <label class="field field-compact" style="flex-direction:row; align-items:center; gap:6px; padding-top:18px; cursor:pointer;">
      <input type="checkbox" name="bsebChoice" id="cbtBsebChoice" value="1" />
      <span data-cbt-i18n="lblBsebChoice" style="font-size:12.5px; white-space:nowrap;">BSEB 50% Choice</span>
    </label>
    <label class="field">
      <span data-cbt-i18n="lblTeamCode">Team Code (optional)</span>
      <input type="text" name="teamCode" maxlength="12" value="<?= Http::esc($teamCode) ?>" placeholder="ABC123" />
    </label>
    <button type="submit" id="cbtGenerateBtn" class="btn btn-primary" data-i18n="cbtBtnGenerate">Generate Test</button>
  </form>

  <p id="cbtStatus" class="status alert alert-secondary" role="status"></p>

  <div id="cbtActiveBar" class="cbt-sticky-bar no-print" hidden>
    <div class="cbt-sticky-meta">
      <span id="cbtStickyProgress" class="cbt-sticky-progress" data-i18n="cbtProgressLabel">Q 1 / 1</span>
      <span id="cbtStickyAnswered" class="muted cbt-sticky-answered" data-i18n="cbtAnsweredLabel">0 answered</span>
    </div>
    <div class="cbt-sticky-actions">
      <button type="button" id="cbtOmrToggleBtn" class="btn btn-sm btn-outline-secondary" aria-expanded="false" aria-controls="cbtOmrSheet" data-i18n="cbtBtnOmrSheet">OMR Sheet</button>
      <button type="button" id="cbtPrintOmrBtn" class="btn btn-sm btn-outline-secondary" data-i18n="cbtBtnPrintOmr">Print OMR</button>
      <button type="button" id="cbtMobilePalToggle" class="btn btn-sm cbt-pal-fab" aria-expanded="false" aria-controls="cbtPaletteAside" data-i18n="cbtBtnQuestionGrid">Question Grid (0/0)</button>
      <div id="cbtTimer" class="timer" hidden>00:00</div>
    </div>
  </div>

  <div id="cbtOmrSheet" class="card stack cbt-omr-sheet" hidden>
    <div class="cbt-omr-head">
      <div>
        <h3 style="margin:0;" data-i18n="cbtOmrTitle">OMR Bubble Sheet Simulator</h3>
        <p class="muted" id="cbtOmrMeta" style="margin:2px 0 0; font-size:12px;" data-i18n="cbtOmrDesc">Darken A / B / C / D bubbles — synced live with your CBT test.</p>
      </div>
      <div class="actions no-print">
        <button type="button" id="cbtOmrPrintInner" class="btn btn-sm btn-primary" data-i18n="cbtBtnPrintA4Omr">Print A4 OMR</button>
        <button type="button" id="cbtOmrCloseBtn" class="btn btn-sm btn-outline-secondary" data-i18n="cbtBtnHideOmr">Hide OMR</button>
      </div>
    </div>
    <div id="cbtOmrGrid" class="cbt-omr-grid"></div>
  </div>

  <div id="cbtWorkspace" hidden class="cbt-layout">
    <div class="card stack">
      <div class="cbt-q-head">
        <span id="cbtQMeta" class="muted" data-i18n="cbtQuestionLabel">Question 1</span>
      </div>
      <div id="cbtPaperBanner" class="status alert alert-secondary" hidden></div>
      <h2 id="cbtQuestionText"></h2>
      <div id="cbtOptions" class="stack"></div>
      <div class="cbt-action-bar no-print">
        <div class="actions cbt-nav-actions">
          <button type="button" id="cbtPrevBtn" class="btn btn-outline-secondary" data-i18n="cbtBtnPrevious">Previous</button>
          <button type="button" id="cbtClearBtn" class="btn btn-outline-secondary" data-i18n="cbtBtnClear">Clear</button>
          <button type="button" id="cbtReviewBtn" class="btn btn-outline-secondary" title="Mark for Review" data-i18n="cbtBtnReview">★ Review</button>
          <button type="button" id="cbtPauseBtn" class="btn btn-outline-secondary" title="Pause / Resume" data-i18n="cbtBtnPause">⏸ Pause</button>
          <button type="button" id="cbtNextBtn" class="btn" data-i18n="cbtBtnNext">Next</button>
        </div>
        <div class="cbt-submit-actions">
          <button type="button" id="cbtSubmitBtn" class="btn btn-primary" data-i18n="cbtBtnSubmit">Submit Test</button>
        </div>
      </div>
    </div>
    <div id="cbtPalBackdrop" class="cbt-pal-backdrop no-print" hidden aria-hidden="true"></div>
    <aside id="cbtPaletteAside" class="card stack cbt-palette-aside no-print" aria-label="Question Palette">
      <div class="cbt-palette-head">
        <h3 id="cbtPaletteTitle" data-i18n="cbtPaletteTitle">Question Palette</h3>
        <button type="button" id="cbtPalCloseBtn" class="icon-btn cbt-pal-close" aria-label="Close Question Grid">
          <?= portalSvg('x', 'ui-svg ui-svg-sm') ?>
        </button>
      </div>
      <div id="cbtPalCounts" class="cbt-pal-legend"></div>
      <div id="cbtPalette" class="palette-grid"></div>
    </aside>
  </div>

  <div id="cbtResult" hidden class="card stack"></div>

  <!-- Pause / Resume overlay -->
  <div id="cbtPauseOverlay" hidden class="cbt-pause-overlay" role="dialog" aria-modal="true" aria-labelledby="cbtPauseTitle">
    <div class="cbt-pause-card card stack">
      <h2 id="cbtPauseTitle" data-i18n="cbtPauseTitle">Test Paused</h2>
      <p class="muted" id="cbtPauseMsg" data-i18n="cbtPauseMsg">Your timer is stopped. Resume when you are ready to continue.</p>
      <div class="actions no-print" style="justify-content:center; gap:8px; margin-top:12px;">
        <button type="button" id="cbtResumeBtn" class="btn btn-primary" data-i18n="cbtBtnResume">Resume Test</button>
        <button type="button" id="cbtSubmitPausedBtn" class="btn btn-outline-secondary" data-i18n="cbtBtnSubmitScore">Submit &amp; Score</button>
      </div>
    </div>
  </div>

  <!-- CBT Submit / Resume Confirmation Modal -->
  <div id="cbtConfirmModal" class="modal no-print" hidden role="dialog" aria-modal="true" aria-labelledby="cbtConfirmTitle">
    <div class="modal-card stack">
      <div class="modal-head">
        <h2 id="cbtConfirmTitle" data-i18n="cbtConfirmTitle">Submit Test?</h2>
        <button type="button" id="cbtConfirmCloseBtn" class="icon-btn" aria-label="Close">
          <?= portalSvg('x', 'ui-svg ui-svg-sm') ?>
        </button>
      </div>
      <p id="cbtConfirmMessage" class="muted" style="margin:0;"></p>
      <div id="cbtConfirmStats" class="cbt-confirm-stats"></div>
      <div class="actions" style="justify-content:flex-end; margin-top:8px;">
        <button type="button" id="cbtConfirmCancelBtn" class="btn btn-outline-secondary" data-i18n="cbtBtnContinueTest">Continue Test</button>
        <button type="button" id="cbtConfirmOkBtn" class="btn btn-primary" data-i18n="cbtBtnConfirmSubmit">Submit Test</button>
      </div>
    </div>
  </div>

  <!-- Subjective Paper View (printable) -->
  <div id="cbtSubjectiveModal" hidden class="cbt-subjective-modal" role="dialog" aria-modal="true" aria-labelledby="cbtSubjTitle">
    <div class="cbt-subjective-backdrop"></div>
    <div class="cbt-subjective-panel card stack">
      <div class="cbt-subjective-head">
        <h2 id="cbtSubjTitle" data-i18n="cbtSubjTitle">Subjective Paper</h2>
        <button type="button" id="cbtSubjClose" class="btn btn-outline-secondary btn-sm" data-i18n="cbtBtnSubjClose">Close</button>
        <button type="button" id="cbtSubjPrint" class="btn btn-primary btn-sm" data-i18n="cbtBtnSubjPrint">Print</button>
      </div>
      <div id="cbtSubjContent" class="cbt-subjective-content stack"></div>
    </div>
  </div>

  <div id="cbtPapersSection" class="card stack section no-print">
    <div class="section-head">
      <div>
        <h2 id="cbtPapersTitle" data-i18n="cbtPapersTitle">Official Model Papers &amp; Exam Packs</h2>
        <p class="muted" id="cbtPapersSubtitle" data-i18n="cbtPapersSubtitle">Browse BSEB 2027 blueprint sets and launch matching timed CBT mocks.</p>
      </div>
      <div class="toolbar">
        <input type="text" id="papersSearchInput" class="form-select form-select-sm" placeholder="Filter subject..." aria-label="Filter model papers" />
        <a class="btn btn-outline-secondary btn-sm" id="cbtViewAnalyticsLink" href="/analytics" data-i18n="cbtLinkViewAnalytics">View Analytics</a>
      </div>
    </div>
    <p id="papersStatus" class="status alert alert-secondary" role="status"></p>
    <div id="cbtPapersGrid" class="subject-grid"></div>
  </div>

  <div id="cbtPyqSection" class="card stack section no-print">
    <div class="section-head">
      <div>
        <h2 id="cbtPyqTitle" data-i18n="cbtPyqTitle">PYQ &amp; Exam Track Packs</h2>
        <p class="muted" id="cbtPyqSubtitle" data-i18n="cbtPyqSubtitle">Launch curated previous-year question banks for competitive, JNVST, and Class 6–10 entrance tracks.</p>
      </div>
    </div>
    <div class="tabs tabs-4" role="tablist" aria-label="PYQ Packs">
      <button type="button" class="tab is-active" data-pyq-pack="competitive" role="tab" aria-selected="true" tabindex="0" data-i18n="cbtPyqCompetitive">Competitive PYQs</button>
      <button type="button" class="tab" data-pyq-pack="jnvst" role="tab" aria-selected="false" tabindex="-1" data-i18n="cbtPyqJnvst">JNVST PYQs</button>
      <button type="button" class="tab" data-pyq-pack="under10" role="tab" aria-selected="false" tabindex="-1" data-i18n="cbtPyqClass6to10">Class 6–10 PYQs</button>
      <button type="button" class="tab" data-pyq-pack="exam-track" role="tab" aria-selected="false" tabindex="-1" data-i18n="cbtPyqExamTracks">Exam Tracks</button>
    </div>
    <p id="cbtPyqStatus" class="status alert alert-secondary" role="status"></p>
    <div id="cbtPyqGrid" class="subject-grid"></div>
  </div>
</section>

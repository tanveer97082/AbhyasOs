<?php
declare(strict_types=1);
?>
<style>
  .exams-cat-rail {
    display: flex;
    gap: 8px;
    overflow-x: auto;
    padding: 2px 0 8px;
    scrollbar-width: thin;
  }
  .exams-cat-pill {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 8px 13px;
    border-radius: 999px;
    border: 1px solid var(--border-strong);
    background: var(--surface);
    color: var(--ink-2);
    font: inherit;
    font-size: 13px;
    font-weight: 600;
    white-space: nowrap;
    flex-shrink: 0;
    cursor: pointer;
    transition: border-color 140ms ease, background 140ms ease, color 140ms ease;
  }
  .exams-cat-pill:hover {
    border-color: var(--brand);
    color: var(--ink);
  }
  .exams-cat-pill.is-active {
    background: var(--brand);
    border-color: var(--brand);
    color: var(--brand-ink);
  }
  .exams-card {
    display: flex;
    flex-direction: column;
    gap: 10px;
    cursor: pointer;
    text-align: left;
    width: 100%;
    font: inherit;
    color: inherit;
  }
  .exams-card:hover {
    border-color: var(--brand);
    transform: translateY(-2px);
  }
  .exams-card-head {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 8px;
    flex-wrap: wrap;
  }
  .exams-card-title {
    margin: 0;
    font-size: 1.02rem;
    line-height: 1.32;
    font-weight: 700;
    color: var(--ink);
  }
  .exams-card-meta {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    margin-top: auto;
    padding-top: 6px;
    border-top: 1px solid var(--border);
    font-size: 12px;
    color: var(--muted);
  }
  .exams-cd-badge {
    display: inline-flex;
    align-items: center;
    padding: 3px 9px;
    border-radius: 999px;
    font-size: 11.5px;
    font-weight: 700;
    font-variant-numeric: tabular-nums;
    background: var(--brand-soft);
    color: var(--brand);
    white-space: nowrap;
  }
  .exams-cd-badge.is-soon {
    background: var(--warn-soft);
    color: var(--warn);
  }
  .exams-cd-badge.is-past {
    background: var(--elev);
    color: var(--muted);
  }
  .exams-tier-badge {
    display: inline-flex;
    align-items: center;
    padding: 2px 8px;
    border-radius: 6px;
    font-size: 11px;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.03em;
    background: var(--elev);
    color: var(--ink-2);
    border: 1px solid var(--border);
  }
  .exams-drawer-backdrop {
    position: fixed;
    inset: 0;
    z-index: 90;
    background: rgba(9, 9, 11, 0.58);
    display: flex;
    justify-content: flex-end;
  }
  .exams-drawer-panel {
    width: min(860px, 100%);
    height: 100%;
    background: var(--surface);
    border-left: 1px solid var(--border);
    box-shadow: var(--shadow-md);
    display: flex;
    flex-direction: column;
    overflow: hidden;
  }
  .exams-drawer-head {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 12px;
    padding: 16px 20px;
    border-bottom: 1px solid var(--border);
    background: var(--surface);
  }
  .exams-drawer-head h2 {
    margin: 4px 0 2px;
    font-size: 1.2rem;
    line-height: 1.3;
  }
  .exams-drawer-sub {
    padding: 12px 20px 0;
    border-bottom: 1px solid var(--border);
    background: var(--elev);
  }
  .exams-drawer-body {
    flex: 1;
    overflow-y: auto;
    padding: 18px 20px 32px;
  }
  .exams-subj-rail {
    display: flex;
    gap: 6px;
    overflow-x: auto;
    padding-bottom: 10px;
    scrollbar-width: thin;
  }
  .exams-ch-grid {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    margin-bottom: 14px;
  }
  .exams-ch-btn {
    padding: 6px 10px;
    border-radius: 8px;
    border: 1px solid var(--border);
    background: var(--elev);
    color: var(--ink-2);
    font: inherit;
    font-size: 12.5px;
    font-weight: 600;
    cursor: pointer;
  }
  .exams-ch-btn.is-active {
    background: var(--brand);
    border-color: var(--brand);
    color: var(--brand-ink);
  }
  .exams-mcq-card {
    padding: 14px 16px;
    border-radius: 12px;
    border: 1px solid var(--border);
    background: var(--surface);
    display: flex;
    flex-direction: column;
    gap: 10px;
  }
  .exams-mcq-opts {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 8px;
  }
  .exams-mcq-exp {
    padding: 10px 12px;
    border-radius: 8px;
    background: var(--elev);
    border-inline-start: 3px solid var(--brand);
    font-size: 13px;
    color: var(--ink-2);
  }
  .exams-rev-list {
    margin: 0;
    padding-inline-start: 20px;
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  .exams-formula-chip {
    display: block;
    padding: 9px 12px;
    border-radius: 8px;
    background: var(--elev);
    border: 1px solid var(--border);
    font-family: "JetBrains Mono", monospace;
    font-size: 13px;
    overflow-x: auto;
  }
  @media (max-width: 680px) {
    .exams-mcq-opts {
      grid-template-columns: minmax(0, 1fr);
    }
    .exams-drawer-panel {
      width: 100%;
    }
  }
</style>

<section class="section" id="examsHubPage">
  <div class="section-head">
    <div>
      <h1 id="examsPageTitle" data-i18n="examsTitle">Entrance &amp; Board Exams</h1>
      <p class="muted" id="examsPageSubtitle" style="margin:4px 0 0;" data-i18n="examsSubtitle">Browse all 26 exams with live 2027 countdowns, chapter-wise notes, PYQs, practice tests, and revision sheets.</p>
    </div>
    <span class="badge is-ok" id="examsCountBadge" data-i18n="examsCountBadge">26 Exams</span>
  </div>

  <!-- Category / Tier / Board tabs -->
  <div id="examsCategoryTabs" class="exams-cat-rail" role="tablist" aria-label="Exam categories"></div>

  <!-- Filters bar -->
  <div class="card filter-bar" style="margin-top:8px; padding:14px 16px;">
    <label class="field field-wide">
      <span id="examsSearchLabel" data-i18n="examsLblSearch">Search exams</span>
      <input type="search" id="examsSearchInput" placeholder="e.g. JNVST, Sainik, Madarsa, ICSE, AMU, NTSE" autocomplete="off" />
    </label>
    <label class="field field-compact">
      <span id="examsClassLabel" data-i18n="examsLblClass">Class</span>
      <select id="examsClassFilter">
        <option value="" data-i18n="examsAllClasses">All Classes</option>
        <option value="1" data-i18n="examsClass1">Class 1</option>
        <option value="5" data-i18n="examsClass5">Class 5</option>
        <option value="6" data-i18n="examsClass6">Class 6</option>
        <option value="7" data-i18n="examsClass7">Class 7</option>
        <option value="8" data-i18n="examsClass8">Class 8</option>
        <option value="9" data-i18n="examsClass9">Class 9</option>
        <option value="10" data-i18n="examsClass10">Class 10</option>
        <option value="11" data-i18n="examsClass11">Class 11</option>
        <option value="12" data-i18n="examsClass12">Class 12</option>
        <option value="13" data-i18n="examsClass13">Class 13–15 (Kamil)</option>
      </select>
    </label>
    <label class="field field-compact">
      <span id="examsSortLabel" data-i18n="examsLblSort">Sort</span>
      <select id="examsSortSelect">
        <option value="date" data-i18n="examsSortDate">Soonest exam date</option>
        <option value="title" data-i18n="examsSortTitle">Name (A–Z)</option>
        <option value="notes" data-i18n="examsSortNotes">Most chapters</option>
      </select>
    </label>
  </div>

  <div id="examsStatus" class="status alert alert-secondary" role="status" aria-live="polite"></div>

  <!-- Cards Grid -->
  <div id="examsGrid" class="subject-grid" style="margin-top:12px;"></div>
</section>

<!-- Slide-over Exam Detail Drawer -->
<div id="examDrawerBackdrop" class="exams-drawer-backdrop" hidden aria-hidden="true">
  <aside id="examDrawerPanel" class="exams-drawer-panel" role="dialog" aria-modal="true" aria-labelledby="examDrawerTitle">
    <div class="exams-drawer-head">
      <div style="min-width:0; flex:1;">
        <div class="actions" style="gap:6px; margin-bottom:2px;">
          <span id="examDrawerTier" class="exams-tier-badge"></span>
          <span id="examDrawerCountdown" class="exams-cd-badge"></span>
        </div>
        <h2 id="examDrawerTitle" data-i18n="examDrawerTitle">Exam</h2>
        <p id="examDrawerDesc" class="muted" style="margin:2px 0 0; font-size:13px;"></p>
        <div id="examDrawerMeta" class="actions" style="margin-top:8px; gap:6px; font-size:12px;"></div>
      </div>
      <button type="button" id="examDrawerCloseBtn" class="icon-btn" aria-label="Close exam details">✕</button>
    </div>

    <div class="exams-drawer-sub">
      <div id="examSubjectRail" class="exams-subj-rail" role="tablist" aria-label="Subjects"></div>
      <div class="tabs tabs-4" role="tablist" aria-label="Exam content sections" style="margin-bottom:10px;">
        <button type="button" class="tab is-active" data-exam-section="notes" role="tab" aria-selected="true" id="examTabNotes" data-i18n="examTabNotes">Notes</button>
        <button type="button" class="tab" data-exam-section="pyqSets" role="tab" aria-selected="false" id="examTabPyq" data-i18n="examTabPyq">PYQs</button>
        <button type="button" class="tab" data-exam-section="testSets" role="tab" aria-selected="false" id="examTabTests" data-i18n="examTabTests">Tests</button>
        <button type="button" class="tab" data-exam-section="revisionSheets" role="tab" aria-selected="false" id="examTabRev" data-i18n="examTabRev">Revision</button>
      </div>
    </div>

    <div id="examDrawerBody" class="exams-drawer-body"></div>
  </aside>
</div>

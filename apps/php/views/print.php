<?php
declare(strict_types=1);

use App\Support\Catalog;
use App\Support\Http;
use App\Support\SessionService;
?>
<section class="section">
  <div class="section-head no-print">
    <div>
      <h1 data-i18n="printTitle">Print Studio &amp; A4 Export</h1>
      <p class="muted" data-i18n="printSubtitle">Build clean, print-ready A4 study sheets with selected chapters, formulas, diagrams, subjective Q&amp;A, and MCQs.</p>
    </div>
    <div class="toolbar">
      <a href="/notes" class="btn btn-outline-secondary btn-sm" data-i18n="printLinkBackToNotes">Back to Notes Reader</a>
    </div>
  </div>

  <form id="printStudioForm" class="card stack no-print" method="get" action="/print">
  <input type="hidden" name="csrf_token" value="<?= Http::esc(SessionService::csrfToken()) ?>">
    <div class="grid-2">
      <label class="field">
        <span data-i18n="printLblClassTrack">Class / Exam Track</span>
        <select id="printClass" name="class">
          <?php foreach (Catalog::all() as $cls): ?>
            <option value="<?= Http::esc($cls['id']) ?>"<?= $cls['id'] === 'class12' ? ' selected' : '' ?>>
              <?= Http::esc($cls['label']) ?>
            </option>
          <?php endforeach; ?>
        </select>
      </label>
      <label class="field">
        <span data-i18n="printLblSubject">Subject</span>
        <select id="printSubject" name="subject">
          <option value="">Select subject…</option>
        </select>
      </label>
      <label class="field">
        <span data-i18n="printLblScope">1. Content Scope</span>
        <select id="printScope" name="scope">
          <option value="single" data-i18n="printScopeSingle">Single Chapter</option>
          <option value="selected" data-i18n="printScopeSelected">Selected Chapters</option>
          <option value="full" data-i18n="printScopeFull">Full Subject Book</option>
        </select>
      </label>
      <label class="field">
        <span data-i18n="printLblChapter">Chapter</span>
        <select id="printChapter" name="chapter">
          <option value="1" data-i18n="printChapter1">Chapter 1</option>
        </select>
      </label>
      <label class="field">
        <span data-i18n="printLblChaptersText">Selected Chapters (comma-separated)</span>
        <input type="text" id="printChaptersText" name="chaptersText" value="1" placeholder="e.g. 1,2,3" />
      </label>
    </div>

    <div class="stack" style="margin-top:6px;">
      <span style="font-size:12px; font-weight:700; color:var(--ink-2);" data-i18n="printLblChecklist">2. Required Sections Checklist</span>
      <div class="grid-2">
        <label class="pdf-check-card">
          <input type="checkbox" id="chkPrintTheory" checked />
          <span class="pdf-check-text" data-i18n="printCheckTheory">NCERT Core Theory &amp; Definitions</span>
        </label>
        <label class="pdf-check-card">
          <input type="checkbox" id="chkPrintTables" checked />
          <span class="pdf-check-text" data-i18n="printCheckFormulas">Key Formulas, Laws &amp; Summary Tables</span>
        </label>
        <label class="pdf-check-card">
          <input type="checkbox" id="chkPrintDiagrams" checked />
          <span class="pdf-check-text" data-i18n="printCheckDiagrams">Labeled SVG Diagrams</span>
        </label>
        <label class="pdf-check-card">
          <input type="checkbox" id="chkPrintSubjective" checked />
          <span class="pdf-check-text" data-i18n="printCheckSubjective">Board VVI Short (2M) &amp; Long (5M) Answers</span>
        </label>
        <label class="pdf-check-card">
          <input type="checkbox" id="chkPrintMcqs" checked />
          <span class="pdf-check-text" data-i18n="printCheckMcqs">Chapter MCQs &amp; PYQs</span>
        </label>
        <label class="pdf-check-card">
          <input type="checkbox" id="chkPrintAnswerKey" checked />
          <span class="pdf-check-text" data-i18n="printCheckAnswerKey">Include Answer Key at End</span>
        </label>
      </div>
    </div>

    <div class="stack" style="margin-top:6px;">
      <span style="font-size:12px; font-weight:700; color:var(--ink-2);" data-i18n="printLblLayout">3. Print Layout</span>
      <div class="filter-bar">
        <label class="field">
          <span data-i18n="printLblOrientation">Orientation</span>
          <select id="printOrientation" name="orientation">
            <option value="portrait" data-i18n="printOrientationPortrait">Portrait (A4)</option>
            <option value="landscape" data-i18n="printOrientationLandscape">Landscape (A4)</option>
          </select>
        </label>
        <label class="field">
          <span data-i18n="printLblColumns">Columns</span>
          <select id="printColumns" name="columns">
            <option value="1" data-i18n="printColumns1">1 Column</option>
            <option value="2" data-i18n="printColumns2">2 Columns</option>
          </select>
        </label>
        <label class="field">
          <span data-i18n="printLblInkMode">Ink Mode</span>
          <select id="printInk" name="ink">
            <option value="full" data-i18n="printInkFull">Full Color</option>
            <option value="bw" data-i18n="printInkBw">Ink-Saver B&amp;W</option>
          </select>
        </label>
      </div>
    </div>

    <div class="actions" style="margin-top:8px;">
      <button type="button" id="printBuildBtn" class="btn btn-primary" data-i18n="printBtnBuild">Build Printable View</button>
      <button type="button" id="printExecuteBtn" class="btn" data-i18n="printBtnPrintPdf">Print / Save A4 PDF</button>
    </div>
  </form>

  <p id="printStatus" class="status alert alert-secondary no-print" role="status"></p>

  <div id="printPreview" class="stack">
    <div class="card empty-state no-print" data-i18n="printEmptyState">Choose class, subject, scope, and sections above, then click <strong>Build Printable View</strong>.</div>
  </div>
</section>

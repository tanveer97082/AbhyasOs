<?php
declare(strict_types=1);

use App\Support\Catalog;
use App\Support\Http;
use App\Support\SessionService;
?>
<section class="section">
  <div class="section-head no-print">
    <div>
      <h1>Print Studio &amp; A4 Export</h1>
      <p class="muted">Build clean, print-ready A4 study sheets with selected chapters, formulas, diagrams, subjective Q&amp;A, and MCQs.</p>
    </div>
    <div class="toolbar">
      <a href="/notes" class="btn btn-ghost btn-sm">Back to Notes Reader</a>
    </div>
  </div>

  <form id="printStudioForm" class="card stack no-print">
  <input type="hidden" name="csrf_token" value="<?= Http::esc(SessionService::csrfToken()) ?>">
    <div class="grid-2">
      <label class="field">
        <span>Class / Exam Track</span>
        <select id="printClass" name="class">
          <?php foreach (Catalog::all() as $cls): ?>
            <option value="<?= Http::esc($cls['id']) ?>"<?= $cls['id'] === 'class12' ? ' selected' : '' ?>>
              <?= Http::esc($cls['label']) ?>
            </option>
          <?php endforeach; ?>
        </select>
      </label>
      <label class="field">
        <span>Subject</span>
        <select id="printSubject" name="subject">
          <option value="">Select subject…</option>
        </select>
      </label>
      <label class="field">
        <span>1. Content Scope</span>
        <select id="printScope" name="scope">
          <option value="single">Single Chapter</option>
          <option value="selected">Selected Chapters</option>
          <option value="full">Full Subject Book</option>
        </select>
      </label>
      <label class="field">
        <span>Chapter</span>
        <select id="printChapter" name="chapter">
          <option value="1">Chapter 1</option>
        </select>
      </label>
      <label class="field">
        <span>Selected Chapters (comma-separated)</span>
        <input type="text" id="printChaptersText" name="chaptersText" value="1" placeholder="e.g. 1,2,3" />
      </label>
    </div>

    <div class="stack" style="margin-top:6px;">
      <span style="font-size:12px; font-weight:700; color:var(--ink-2);">2. Required Sections Checklist</span>
      <div class="grid-2">
        <label class="pdf-check-card">
          <input type="checkbox" id="chkPrintTheory" checked />
          <span class="pdf-check-text">NCERT Core Theory &amp; Definitions</span>
        </label>
        <label class="pdf-check-card">
          <input type="checkbox" id="chkPrintTables" checked />
          <span class="pdf-check-text">Key Formulas, Laws &amp; Summary Tables</span>
        </label>
        <label class="pdf-check-card">
          <input type="checkbox" id="chkPrintDiagrams" checked />
          <span class="pdf-check-text">Labeled SVG Diagrams</span>
        </label>
        <label class="pdf-check-card">
          <input type="checkbox" id="chkPrintSubjective" checked />
          <span class="pdf-check-text">Board VVI Short (2M) &amp; Long (5M) Answers</span>
        </label>
        <label class="pdf-check-card">
          <input type="checkbox" id="chkPrintMcqs" checked />
          <span class="pdf-check-text">Chapter MCQs &amp; PYQs</span>
        </label>
        <label class="pdf-check-card">
          <input type="checkbox" id="chkPrintAnswerKey" checked />
          <span class="pdf-check-text">Include Answer Key at End</span>
        </label>
      </div>
    </div>

    <div class="stack" style="margin-top:6px;">
      <span style="font-size:12px; font-weight:700; color:var(--ink-2);">3. Print Layout</span>
      <div class="filter-bar">
        <label class="field">
          <span>Orientation</span>
          <select id="printOrientation" name="orientation">
            <option value="portrait">Portrait (A4)</option>
            <option value="landscape">Landscape (A4)</option>
          </select>
        </label>
        <label class="field">
          <span>Columns</span>
          <select id="printColumns" name="columns">
            <option value="1">1 Column</option>
            <option value="2">2 Columns</option>
          </select>
        </label>
        <label class="field">
          <span>Ink Mode</span>
          <select id="printInk" name="ink">
            <option value="full">Full Color</option>
            <option value="bw">Ink-Saver B&amp;W</option>
          </select>
        </label>
      </div>
    </div>

    <div class="actions" style="margin-top:8px;">
      <button type="button" id="printBuildBtn" class="btn btn-primary">Build Printable View</button>
      <button type="button" id="printExecuteBtn" class="btn">Print / Save A4 PDF</button>
    </div>
  </form>

  <p id="printStatus" class="status no-print" role="status"></p>

  <div id="printPreview" class="stack">
    <div class="card empty-state no-print">Choose class, subject, scope, and sections above, then click <strong>Build Printable View</strong>.</div>
  </div>
</section>

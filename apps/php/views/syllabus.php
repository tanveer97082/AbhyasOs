<?php
declare(strict_types=1);

use App\Support\Catalog;
use App\Support\Http;
?>
<section class="section">
  <div class="section-head">
    <div>
      <h1 data-i18n="syTitle">Exam Calendar &amp; Syllabus Tracker</h1>
      <p class="muted" id="syllabusSubtitle" data-i18n="sySubtitle">Upcoming board and competitive exam dates, plus chapter-wise syllabus coverage.</p>
    </div>
  </div>

  <div id="syllabusStatus" class="status alert alert-secondary" role="status"></div>

  <!-- Exam Calendar -->
  <section class="section" style="margin-top:18px;">
    <div class="section-head"><h2 id="syUpcomingTitle" data-i18n="syUpcomingTitle">Upcoming Exams</h2></div>
    <div id="examCalendarGrid" class="subject-grid"></div>
  </section>

  <!-- Countdown to next exam -->
  <div class="card stack" style="margin-top:18px;">
    <div class="section-head"><h2 id="syCountdownTitle" data-i18n="syCountdownTitle">Countdown</h2></div>
    <div id="countdownBig" class="card stack" style="text-align:center; padding:24px; background:var(--brand-soft); border:1px dashed var(--brand); border-radius:12px;">
      <div style="font-size:2.5rem; font-variant-numeric:tabular-nums; font-weight:800; color:var(--brand);" id="countdownDays">--</div>
      <div class="muted" id="countdownUnitLabel" style="font-size:13px;" data-i18n="syCountdownUnit">days until the next exam</div>
      <div class="muted" style="font-size:12.5px; margin-top:6px;" id="countdownTarget"></div>
    </div>
  </div>

  <!-- Syllabus Tracker -->
  <section class="section" style="margin-top:18px;">
    <div class="section-head">
      <h2 id="syCoverageTitle" data-i18n="syCoverageTitle">Syllabus Coverage</h2>
      <select id="syllabusClassFilter" class="form-select form-select-sm" aria-label="Filter syllabus by class">
        <?php foreach (Catalog::all() as $cls): ?>
          <option value="<?= Http::esc($cls['id']) ?>"<?= $cls['id'] === 'class12' ? ' selected' : '' ?>>
            <?= Http::esc($cls['label']) ?>
          </option>
        <?php endforeach; ?>
      </select>
    </div>
    <div id="syllabusGrid" class="stack" style="gap:12px;"></div>
    <p class="muted" id="syCoverageNote" style="font-size:12.5px;" data-i18n="syCoverageNote">Coverage % is based on topics you've attempted in CBT tests. Start a test to begin tracking.</p>
  </section>

  <!-- BSEB Exam Blueprint -->
  <section class="section" style="margin-top:18px;">
    <div class="section-head"><h2 id="syBlueprintTitle" data-i18n="syBlueprintTitle">BSEB Exam Blueprint</h2></div>
    <div id="syllabusBlueprintGrid" class="subject-grid"></div>
  </section>
</section>

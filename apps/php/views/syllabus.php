<?php
declare(strict_types=1);

use App\Support\Http;
?>
<section class="section">
  <div class="section-head">
    <div>
      <h1>Exam Calendar &amp; Syllabus Tracker</h1>
      <p class="muted">Upcoming board and competitive exam dates, plus chapter-wise syllabus coverage.</p>
    </div>
  </div>

  <div id="syllabusStatus" class="status" role="status"></div>

  <!-- Exam Calendar -->
  <section class="section" style="margin-top:18px;">
    <div class="section-head"><h2>Upcoming Exams</h2></div>
    <div id="examCalendarGrid" class="subject-grid"></div>
  </section>

  <!-- Countdown to next exam -->
  <div class="card stack" style="margin-top:18px;">
    <div class="section-head"><h2>Countdown</h2></div>
    <div id="countdownBig" class="card stack" style="text-align:center; padding:24px; background:var(--brand-soft); border:1px dashed var(--brand); border-radius:12px;">
      <div style="font-size:2.5rem; font-variant-numeric:tabular-nums; font-weight:800; color:var(--brand);" id="countdownDays">--</div>
      <div class="muted" style="font-size:13px;">days until the next exam</div>
      <div class="muted" style="font-size:12.5px; margin-top:6px;" id="countdownTarget"></div>
    </div>
  </div>

  <!-- Syllabus Tracker -->
  <section class="section" style="margin-top:18px;">
    <div class="section-head"><h2>Syllabus Coverage</h2></div>
    <div id="syllabusGrid" class="stack" style="gap:12px;"></div>
    <p class="muted" style="font-size:12.5px;">Coverage % is based on topics you've attempted in CBT tests. Start a test to begin tracking.</p>
  </div>

</section>

<script>
(() => {
  'use strict';
  const isHi = typeof AbhyasApp !== 'undefined' && AbhyasApp.getLang && AbhyasApp.getLang() === 'hi';
  const calGrid = document.getElementById('examCalendarGrid');
  const syllabusGrid = document.getElementById('syllabusGrid');
  const countdownDays = document.getElementById('countdownDays');
  const countdownTarget = document.getElementById('countdownTarget');
  const status = document.getElementById('syllabusStatus');

  async function load() {
    try {
      const [calRes, syRes] = await Promise.all([
        fetch('/api/feeds/exam-calendar', { credentials: 'same-origin', headers: { 'X-Requested-With': 'XMLHttpRequest' } }),
        fetch('/api/feeds/syllabus-scope', { credentials: 'same-origin', headers: { 'X-Requested-With': 'XMLHttpRequest' } }),
      ]);
      const calData = await calRes.json();
      const syData = await syRes.json();
      if (!calData.ok || !syData.ok) throw new Error('Failed to load calendar/syllabus.');

      const exams = (calData.calendar || {}).exams || [];
      const now = new Date();
      let nearest = null;
      let nearestDays = Infinity;

      // Exam calendar cards
      if (calGrid) {
        calGrid.innerHTML = '';
        const sorted = [...exams].sort((a, b) => new Date(a.date) - new Date(b.date));
        for (const e of sorted) {
          const d = new Date(e.date);
          const days = Math.ceil((d - now) / (86400 * 1000));
          if (days >= 0 && days < nearestDays) { nearestDays = days; nearest = e; }
          const card = document.createElement('div');
          card.className = 'subject-card';
          const isHiText = e.titleHi;
          card.innerHTML =
            `<span class="badge">${escapeHtml(e.type)}</span>` +
            `<h3>${escapeHtml(isHi ? (isHiText || e.title) : e.title)}</h3>` +
            `<p class="muted" style="margin:4px 0 2px;">${escapeHtml(e.date)} · ${escapeHtml(e.subject)}</p>` +
            `<div class="muted" style="font-size:12.5px;">${days > 0 ? days + ' days left' : (days === 0 ? 'Today!' : 'Passed')}</div>`;
          calGrid.appendChild(card);
        }
      }

      // Countdown
      if (nearest) {
        if (countdownDays) countdownDays.textContent = nearestDays;
        if (countdownTarget) countdownTarget.textContent = escapeHtml(nearest.title) + ' · ' + nearest.date;
      } else {
        if (countdownDays) countdownDays.textContent = '—';
        if (countdownTarget) countdownTarget.textContent = 'No upcoming exams.';
      }

      // Syllabus tracker
      if (syllabusGrid) {
        syllabusGrid.innerHTML = '';
        const subjects = (syData.syllabus || {}).subjects || [];
        for (const s of subjects) {
          const total = s.chapters ? s.chapters.length : 0;
          const covered = s.chapters ? s.chapters.filter((c) => (c.coveragePct || 0) > 0).length : 0;
          const pct = total > 0 ? Math.round((covered / total) * 100) : 0;
          const box = document.createElement('div');
          box.className = 'card stack';
          box.style.padding = '12px 16px';
          box.innerHTML =
            `<div style="display:flex; justify-content:space-between; align-items:baseline; gap:8px; margin-bottom:6px;">` +
            `<strong>${escapeHtml(isHi ? (s.subjectHindi || s.subjectEnglish) : s.subjectEnglish)}</strong>` +
            `<span class="badge" style="font-size:11px;">${pct}% covered</span></div>` +
            `<div class="progress-track"><div class="progress-fill" style="width:${pct}%;"></div></div>` +
            `<div class="progress-label" style="font-size:12px;">${covered} / ${total} chapters · Class ${s.classId}</div>`;
          syllabusGrid.appendChild(box);
        }
      }

      if (status) setStatus(status, isHi ? 'कैलेंडर और पाठ्यक्रम लोड हुआ।' : 'Calendar and syllabus loaded.', 'ok');
    } catch (err) {
      if (status) setStatus(status, err.message, 'error');
    }
  }

  function setStatus(node, msg, type) {
    node.textContent = msg;
    node.className = 'status' + (type ? ' is-' + type : '');
  }
  function escapeHtml(t) {
    const d = document.createElement('div');
    d.textContent = t;
    return d.innerHTML;
  }
  load();
})();
</script>

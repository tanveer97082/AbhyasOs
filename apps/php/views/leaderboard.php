<?php
declare(strict_types=1);

use App\Support\Http;
?>
<section class="section">
  <div class="section-head">
    <div>
      <h1>Topper Leaderboard</h1>
      <p class="muted">Public aggregate rankings from scored CBT attempts. No personal data is displayed.</p>
    </div>
  </div>

  <div id="leaderboardStatus" class="status" role="status"></div>

  <div class="card stack" id="leaderboardCard">
    <table id="leaderboardTable">
      <thead>
        <tr>
          <th style="width:48px;">#</th>
          <th>Handle</th>
          <th style="width:120px;">Class</th>
          <th style="width:140px;" class="num">Best Score</th>
          <th style="width:120px;" class="num">Tests</th>
          <th style="width:140px;" class="num">Avg Accuracy</th>
          <th style="width:160px;">Last Test</th>
        </tr>
      </thead>
      <tbody id="leaderboardBody"></tbody>
    </table>
    <p id="leaderboardEmpty" class="muted empty-state" hidden>No submitted attempts yet. Take a CBT test to appear on the leaderboard.</p>
  </div>
</section>

<script>
(() => {
  'use strict';
  const isHi = document.documentElement.lang === 'hi' || (typeof AbhyasApp !== 'undefined' && AbhyasApp.getLang && AbhyasApp.getLang() === 'hi');
  const body = document.getElementById('leaderboardBody');
  const empty = document.getElementById('leaderboardEmpty');
  const status = document.getElementById('leaderboardStatus');

  async function load() {
    try {
      const res = await fetch('/api/leaderboard', { credentials: 'same-origin', headers: { 'X-Requested-With': 'XMLHttpRequest' } });
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.error || 'Failed to load leaderboard.');
      const rows = data.leaderboard || [];
      if (body) {
        body.innerHTML = '';
        if (rows.length === 0) {
          if (empty) empty.hidden = false;
          return;
        }
        if (empty) empty.hidden = true;
        for (const r of rows) {
          const tr = document.createElement('tr');
          tr.innerHTML =
            `<td class="num">${r.rank}</td>` +
            `<td><strong>${escapeHtml(r.handle)}</strong></td>` +
            `<td class="num">${escapeHtml(r.classId)}</td>` +
            `<td class="num">${Number(r.bestScore || 0).toFixed(2)}</td>` +
            `<td class="num">${r.testsTaken}</td>` +
            `<td class="num">${Number(r.avgAccuracyPct || 0).toFixed(1)}%</td>` +
            `<td>${escapeHtml(r.lastTest ? new Date(r.lastTest).toLocaleDateString(undefined, { dateStyle: 'medium' }) : '—')}</td>`;
          body.appendChild(tr);
        }
      }
      if (status) setStatusText(status, `${rows.length} ranked students.`, 'ok');
    } catch (err) {
      if (status) setStatusText(status, err.message, 'error');
    }
  }
  function setStatusText(node, msg, type) {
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

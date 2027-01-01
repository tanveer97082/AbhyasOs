<?php
declare(strict_types=1);

use App\Support\Catalog;
use App\Support\Http;

/** @var array<int, array<string, mixed>> $subjects */
$subjectCount = count($subjects);
?>
<section class="hero">
  <div>
    <h1 data-i18n="heroTitle">Focused Study, Topic-Scoped Practice &amp; Timed CBT Mocks</h1>
    <p class="lead" data-i18n="heroLead">
      Browse bilingual Class 6–12 BSEB &amp; CBSE notes, practice only the MCQs tied to your current topic and exam tier,
      and run shared team mock tests with server-side scoring.
    </p>
    <div class="actions no-print">
      <a class="btn btn-primary" href="/notes" data-i18n="heroNotes">Open Notes Reader</a>
      <a class="btn btn-primary" href="/cbt" data-i18n="heroCbt">Start CBT Exam</a>
      <a class="btn btn-outline-secondary" href="/team" data-i18n="heroTeam">Join Team Hub</a>
      <a class="btn btn-outline-secondary" href="/ai-class" data-i18n="heroAiClass">AI Online Class</a>
    </div>
  </div>
  <div class="kpi-grid">
    <div class="card kpi">
      <span class="muted" data-i18n="kpiIndexedSubjects">Indexed Subjects (All Classes)</span>
      <strong><?= Http::esc($subjectCount) ?></strong>
    </div>
    <div class="card kpi">
      <span class="muted" data-i18n="kpiTopics">Topics Tracked</span>
      <strong id="kpiTopics">0</strong>
    </div>
    <div class="card kpi">
      <span class="muted" data-i18n="kpiTests">Tests Completed</span>
      <strong id="kpiTests">0</strong>
    </div>
    <div class="card kpi">
      <span class="muted" data-i18n="kpiAccuracy">Average Accuracy</span>
      <strong id="kpiAccuracy">0%</strong>
    </div>
  </div>
</section>

<!-- Gamification & XP Hub (Web Parity with Android XP Hub) -->
<section class="section pgam-wrap" id="phpXpHubSection" aria-label="Study XP & Gamification Hub">
  <style>
    .pgam-wrap{margin-top:6px}
    .pgam-hero{
      padding:16px 18px;border-radius:18px;
      border:1px solid color-mix(in srgb,#10b981 36%,var(--border,#273042));
      background:linear-gradient(135deg,color-mix(in srgb,#10b981 13%,var(--card,#111318)),color-mix(in srgb,#06b6d4 8%,var(--card,#111318)));
      display:flex;flex-direction:column;gap:12px;
      box-shadow:0 8px 28px rgba(0,0,0,.22);
    }
    .pgam-hero-top{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap}
    .pgam-lvl-box{display:flex;align-items:center;gap:12px;min-width:0}
    .pgam-lvl-orb{
      flex:0 0 50px;width:50px;height:50px;border-radius:14px;
      background:linear-gradient(135deg,#10b981,#06b6d4);color:#042f1e;
      display:flex;flex-direction:column;align-items:center;justify-content:center;
      font-weight:900;line-height:1;box-shadow:0 6px 18px rgba(16,185,129,.28);
    }
    .pgam-lvl-orb small{font-size:9px;letter-spacing:.06em;opacity:.85}
    .pgam-lvl-orb strong{font-size:20px;font-variant-numeric:tabular-nums}
    .pgam-rank-copy h2{margin:0;font-size:17px;font-weight:900;color:var(--ink,#f8fafc);letter-spacing:-.015em}
    .pgam-rank-copy p{margin:2px 0 0;font-size:12px;font-weight:700;color:var(--muted,#94a3b8);font-variant-numeric:tabular-nums}
    .pgam-hero-cta{display:flex;gap:8px;flex-wrap:wrap;align-items:center}
    .pgam-btn-checkin{
      min-height:38px;padding:0 14px;border-radius:999px;border:1px solid #fde68a;
      background:linear-gradient(180deg,#fbbf24,#f59e0b);color:#271500;
      font:inherit;font-size:12px;font-weight:900;cursor:pointer;white-space:nowrap;
    }
    .pgam-btn-checkin:disabled{
      background:color-mix(in srgb,#10b981 18%,var(--card,#111318));
      border-color:color-mix(in srgb,#10b981 48%,var(--border,#273042));
      color:#34d399;cursor:default;
    }
    .pgam-progress-wrap{display:flex;flex-direction:column;gap:5px}
    .pgam-progress-track{
      height:10px;border-radius:999px;overflow:hidden;
      background:color-mix(in srgb,var(--ink,#fff) 11%,transparent);
    }
    .pgam-progress-fill{
      height:100%;border-radius:999px;width:0;
      background:linear-gradient(90deg,#10b981,#06b6d4,#fbbf24);
      transition:width .45s ease;
    }
    .pgam-progress-meta{display:flex;justify-content:space-between;font-size:11px;font-weight:800;color:var(--muted,#94a3b8);font-variant-numeric:tabular-nums}
    .pgam-tiles{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px}
    @media(max-width:600px){.pgam-tiles{grid-template-columns:repeat(2,minmax(0,1fr))}}
    .pgam-tile{
      padding:10px 11px;border-radius:12px;text-align:left;cursor:pointer;
      border:1px solid color-mix(in srgb,var(--ink,#fff) 10%,var(--border,#273042));
      background:color-mix(in srgb,var(--bg,#09090b) 72%,var(--card,#111318));
      color:var(--ink,#f8fafc);font:inherit;display:flex;align-items:center;gap:9px;
    }
    .pgam-tile:hover{border-color:#10b981}
    .pgam-tile-ico{font-size:20px;line-height:1}
    .pgam-tile strong{display:block;font-size:15px;font-weight:900;font-variant-numeric:tabular-nums}
    .pgam-tile small{display:block;font-size:10px;font-weight:700;color:var(--muted,#94a3b8)}
    .pgam-quests-card{
      margin-top:10px;padding:14px 16px;border-radius:16px;
      border:1px solid color-mix(in srgb,var(--ink,#fff) 10%,var(--border,#273042));
      background:var(--card,#111318);
    }
    .pgam-seg{
      display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:4px;padding:4px;
      border-radius:12px;margin-bottom:12px;
      border:1px solid color-mix(in srgb,var(--ink,#fff) 10%,var(--border,#273042));
      background:color-mix(in srgb,var(--bg,#09090b) 84%,var(--card,#111318));
    }
    .pgam-seg-btn{
      border:0;border-radius:8px;background:transparent;color:var(--muted,#94a3b8);
      font:inherit;font-size:11.5px;font-weight:800;padding:8px 4px;cursor:pointer;white-space:nowrap;
    }
    .pgam-seg-btn.is-active{
      background:linear-gradient(180deg,#10b981,#059669);color:#042f1e;font-weight:900;
    }
    .pgam-qlist{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:9px}
    @media(max-width:680px){.pgam-qlist{grid-template-columns:1fr}}
    .pgam-qcard{
      padding:11px 12px;border-radius:13px;
      border:1px solid color-mix(in srgb,var(--ink,#fff) 10%,var(--border,#273042));
      border-left:3px solid #06b6d4;
      background:color-mix(in srgb,var(--bg,#09090b) 78%,var(--card,#111318));
      display:flex;flex-direction:column;gap:7px;
    }
    .pgam-qcard.is-ready{border-left-color:#f59e0b;background:linear-gradient(135deg,rgba(245,158,11,.1),var(--bg,#09090b))}
    .pgam-qcard.is-claimed{border-left-color:#10b981;opacity:.82}
    .pgam-qtop{display:flex;justify-content:space-between;align-items:flex-start;gap:8px}
    .pgam-qtop strong{font-size:13px;font-weight:900;color:var(--ink,#f8fafc)}
    .pgam-qxp{
      padding:2px 8px;border-radius:999px;font-size:10.5px;font-weight:900;white-space:nowrap;
      background:rgba(16,185,129,.16);border:1px solid rgba(16,185,129,.35);color:#34d399;
    }
    .pgam-qdesc{font-size:11.5px;color:var(--muted,#94a3b8);margin:0;line-height:1.35}
    .pgam-qfoot{display:flex;align-items:center;gap:8px}
    .pgam-qbar{flex:1;height:6px;border-radius:999px;background:color-mix(in srgb,var(--ink,#fff) 11%,transparent);overflow:hidden}
    .pgam-qbar>i{display:block;height:100%;background:linear-gradient(90deg,#10b981,#06b6d4);border-radius:999px}
    .pgam-qratio{font-size:10.5px;font-weight:800;color:var(--muted,#94a3b8);font-variant-numeric:tabular-nums}
    .pgam-claim-btn{
      min-height:28px;padding:0 11px;border-radius:999px;font:inherit;font-size:11px;font-weight:900;cursor:pointer;
      border:1px solid color-mix(in srgb,var(--ink,#fff) 14%,var(--border,#273042));
      background:var(--card,#111318);color:var(--muted,#94a3b8);
    }
    .pgam-claim-btn.is-ready{background:linear-gradient(180deg,#fbbf24,#f59e0b);border-color:#fde68a;color:#271500}
    .pgam-claim-btn.is-claimed{background:rgba(16,185,129,.15);border-color:rgba(16,185,129,.4);color:#34d399;cursor:default}
    /* Badges Gallery Popup */
    .pgam-modal-bd{
      position:fixed;inset:0;z-index:1500;background:rgba(0,0,0,.64);backdrop-filter:blur(6px);
      display:flex;align-items:center;justify-content:center;padding:16px;
    }
    .pgam-modal-bd[hidden]{display:none !important}
    .pgam-modal{
      width:min(560px,100%);max-height:84dvh;border-radius:18px;overflow:hidden;
      background:var(--card,#111318);border:1px solid color-mix(in srgb,#a855f7 40%,var(--border,#273042));
      display:flex;flex-direction:column;box-shadow:0 24px 60px rgba(0,0,0,.55);
    }
    .pgam-modal-head{
      display:flex;align-items:center;justify-content:space-between;gap:10px;
      padding:14px 16px;border-bottom:1px solid var(--border,#273042);
      background:linear-gradient(135deg,rgba(168,85,247,.14),rgba(245,158,11,.08));
    }
    .pgam-modal-head h3{margin:0;font-size:15.5px;font-weight:900;color:var(--ink,#f8fafc)}
    .pgam-modal-body{padding:14px;overflow-y:auto;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:9px}
    @media(max-width:440px){.pgam-modal-body{grid-template-columns:1fr}}
    .pgam-badge{
      display:flex;align-items:center;gap:10px;padding:10px 11px;border-radius:12px;
      border:1px solid color-mix(in srgb,var(--ink,#fff) 10%,var(--border,#273042));
      background:color-mix(in srgb,var(--bg,#09090b) 80%,var(--card,#111318));
      opacity:.65;
    }
    .pgam-badge.is-owned{
      opacity:1;border-color:rgba(245,158,11,.55);
      background:linear-gradient(135deg,rgba(245,158,11,.14),rgba(16,185,129,.08));
    }
    .pgam-badge-ico{font-size:24px;flex-shrink:0}
    .pgam-badge strong{display:block;font-size:12.2px;font-weight:900;color:var(--ink,#f8fafc)}
    .pgam-badge small{display:block;font-size:10.5px;color:var(--muted,#94a3b8);line-height:1.25}
  </style>

  <div class="pgam-hero">
    <div class="pgam-hero-top">
      <div class="pgam-lvl-box">
        <div class="pgam-lvl-orb"><small>LVL</small><strong id="pgamLvl">1</strong></div>
        <div class="pgam-rank-copy">
          <h2 id="pgamRank">Rookie Scholar</h2>
          <p><span id="pgamXp">0</span> XP · <span id="pgamNextTxt">100 XP to next level</span></p>
        </div>
      </div>
      <div class="pgam-hero-cta">
        <button type="button" class="pgam-btn-checkin" id="btnPgamCheckIn">⚡ Daily Check-In +25 XP</button>
        <a class="btn btn-outline-secondary btn-sm" href="/leaderboard">🏆 Rankings</a>
      </div>
    </div>
    <div class="pgam-progress-wrap">
      <div class="pgam-progress-track"><div class="pgam-progress-fill" id="pgamBar"></div></div>
      <div class="pgam-progress-meta"><span id="pgamLvlStart">0 XP</span><span id="pgamPct">0%</span><span id="pgamLvlEnd">100 XP</span></div>
    </div>
    <div class="pgam-tiles">
      <div class="pgam-tile"><span class="pgam-tile-ico">🔥</span><div><strong id="pgamStreak">0d</strong><small>Study Streak</small></div></div>
      <div class="pgam-tile"><span class="pgam-tile-ico">🛡️</span><div><strong id="pgamShields">1</strong><small>Streak Shields</small></div></div>
      <button type="button" class="pgam-tile" id="btnPgamOpenBadges"><span class="pgam-tile-ico">🏅</span><div><strong id="pgamBadgeCnt">0/10</strong><small>Scholar Badges</small></div></button>
      <div class="pgam-tile"><span class="pgam-tile-ico">🎯</span><div><strong id="pgamQuestReady">0</strong><small>Ready Quests</small></div></div>
    </div>
  </div>

  <div class="pgam-quests-card">
    <div class="pgam-seg" role="tablist" aria-label="XP Quests">
      <button type="button" class="pgam-seg-btn is-active" data-pgam-tab="daily">Daily</button>
      <button type="button" class="pgam-seg-btn" data-pgam-tab="weekly">Weekly</button>
      <button type="button" class="pgam-seg-btn" data-pgam-tab="monthly">Monthly</button>
      <button type="button" class="pgam-seg-btn" data-pgam-tab="milestones">Milestones</button>
    </div>
    <div class="pgam-qlist" id="pgamQuestList"></div>
  </div>

  <div class="pgam-modal-bd" id="pgamBadgesModal" hidden>
    <div class="pgam-modal" role="dialog" aria-modal="true" aria-label="Scholar Badges">
      <div class="pgam-modal-head">
        <h3>🏅 Scholar Badges (<span id="pgamBadgesModalCnt">0/10</span>)</h3>
        <button type="button" class="btn btn-outline-secondary btn-sm" id="btnPgamCloseBadges">✕</button>
      </div>
      <div class="pgam-modal-body" id="pgamBadgesGrid"></div>
    </div>
  </div>

  <script>
  (function () {
    "use strict";
    var KEY = "abhyasos.phpXp.v1";
    var today = new Date().toISOString().slice(0, 10);
    var activeTab = "daily";
    function load() {
      try {
        var d = JSON.parse(localStorage.getItem(KEY) || "{}");
        return {
          xp: Number(d.xp || 0),
          streak: Number(d.streak || 0),
          shields: d.shields != null ? Number(d.shields) : 1,
          lastCheckIn: String(d.lastCheckIn || ""),
          claimed: d.claimed && typeof d.claimed === "object" ? d.claimed : {}
        };
      } catch (_e) {
        return { xp: 0, streak: 0, shields: 1, lastCheckIn: "", claimed: {} };
      }
    }
    function save(st) { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (_e) {} }
    function readKpi(id) {
      var el = document.getElementById(id);
      if (!el) return 0;
      var n = parseInt(String(el.textContent || "0").replace(/\D/g, ""), 10);
      return Number.isFinite(n) ? n : 0;
    }
    function rankOf(lvl) {
      if (lvl >= 15) return "Board Legend";
      if (lvl >= 10) return "State Topper";
      if (lvl >= 6) return "Merit Scholar";
      if (lvl >= 3) return "Rising Learner";
      return "Rookie Scholar";
    }
    function getQuests(st, stats) {
      var checkedIn = st.lastCheckIn === today ? 1 : 0;
      return {
        daily: [
          { id: "d_checkin_" + today, title: "Daily Check-In", desc: "Open dashboard & mark today's attendance.", xp: 25, cur: checkedIn, goal: 1 },
          { id: "d_test_" + today, title: "Quick CBT Sprint", desc: "Complete at least 1 mock or practice test.", xp: 40, cur: Math.min(1, stats.tests), goal: 1 },
          { id: "d_topic_" + today, title: "Topic Explorer", desc: "Track 2+ syllabus topics on your dashboard.", xp: 30, cur: Math.min(2, stats.topics), goal: 2 },
          { id: "d_acc_" + today, title: "Sharp Focus", desc: "Keep average CBT accuracy at 60% or above.", xp: 35, cur: stats.acc >= 60 ? 1 : 0, goal: 1 }
        ],
        weekly: [
          { id: "w_streak3", title: "3-Day Momentum", desc: "Maintain a 3-day active study streak.", xp: 80, cur: Math.min(3, st.streak), goal: 3 },
          { id: "w_tests5", title: "Test Marathon", desc: "Complete 5 CBT attempts.", xp: 120, cur: Math.min(5, stats.tests), goal: 5 }
        ],
        monthly: [
          { id: "m_streak7", title: "Week Warrior", desc: "Reach a 7-day study streak.", xp: 200, cur: Math.min(7, st.streak), goal: 7 },
          { id: "m_topics10", title: "Syllabus Builder", desc: "Track 10 syllabus topics.", xp: 180, cur: Math.min(10, stats.topics), goal: 10 }
        ],
        milestones: [
          { id: "ms_xp100", title: "First Century", desc: "Earn 100 total Study XP.", xp: 50, cur: Math.min(100, st.xp), goal: 100 },
          { id: "ms_acc80", title: "Topper Accuracy", desc: "Reach 80% average accuracy.", xp: 150, cur: Math.min(80, stats.acc), goal: 80 },
          { id: "ms_xp500", title: "Scholar Elite", desc: "Accumulate 500 total Study XP.", xp: 100, cur: Math.min(500, st.xp), goal: 500 },
          { id: "ms_tests10", title: "Exam Veteran", desc: "Complete 10 scored CBT tests.", xp: 250, cur: Math.min(10, stats.tests), goal: 10 }
        ]
      };
    }
    function getBadges(st, stats) {
      return [
        { ico: "⚡", name: "First Spark", desc: "Claim your first check-in", ok: st.lastCheckIn !== "" },
        { ico: "🔥", name: "3-Day Flame", desc: "Reach a 3-day streak", ok: st.streak >= 3 },
        { ico: "⚔️", name: "Week Warrior", desc: "Reach a 7-day streak", ok: st.streak >= 7 },
        { ico: "💯", name: "Century XP", desc: "Earn 100+ Study XP", ok: st.xp >= 100 },
        { ico: "🌟", name: "Rising Star", desc: "Earn 500+ Study XP", ok: st.xp >= 500 },
        { ico: "📝", name: "CBT Starter", desc: "Finish 1 CBT test", ok: stats.tests >= 1 },
        { ico: "🏆", name: "Exam Veteran", desc: "Finish 10 CBT tests", ok: stats.tests >= 10 },
        { ico: "🎯", name: "Accuracy Ace", desc: "Achieve 80%+ accuracy", ok: stats.acc >= 80 },
        { ico: "📚", name: "Topic Explorer", desc: "Track 5+ topics", ok: stats.topics >= 5 },
        { ico: "👑", name: "Board Legend", desc: "Reach Level 5+", ok: (Math.floor(st.xp / 100) + 1) >= 5 }
      ];
    }
    function render() {
      var st = load();
      var stats = { tests: readKpi("kpiTests"), topics: readKpi("kpiTopics"), acc: readKpi("kpiAccuracy") };
      var lvl = Math.floor(st.xp / 100) + 1;
      var inLvl = st.xp % 100;
      var qs = getQuests(st, stats);
      var badges = getBadges(st, stats);
      var owned = badges.filter(function (b) { return b.ok; }).length;
      var ready = 0;
      Object.keys(qs).forEach(function (k) {
        qs[k].forEach(function (q) { if (q.cur >= q.goal && !st.claimed[q.id]) ready++; });
      });
      var setTxt = function (id, v) { var el = document.getElementById(id); if (el) el.textContent = v; };
      setTxt("pgamLvl", String(lvl));
      setTxt("pgamRank", rankOf(lvl));
      setTxt("pgamXp", String(st.xp));
      setTxt("pgamNextTxt", (100 - inLvl) + " XP to Lvl " + (lvl + 1));
      setTxt("pgamLvlStart", ((lvl - 1) * 100) + " XP");
      setTxt("pgamLvlEnd", (lvl * 100) + " XP");
      setTxt("pgamPct", inLvl + "%");
      setTxt("pgamStreak", st.streak + "d");
      setTxt("pgamShields", String(st.shields));
      setTxt("pgamBadgeCnt", owned + "/" + badges.length);
      setTxt("pgamBadgesModalCnt", owned + "/" + badges.length);
      setTxt("pgamQuestReady", String(ready));
      var bar = document.getElementById("pgamBar");
      if (bar) bar.style.width = inLvl + "%";
      var ciBtn = document.getElementById("btnPgamCheckIn");
      if (ciBtn) {
        var done = st.lastCheckIn === today;
        ciBtn.disabled = done;
        ciBtn.textContent = done ? "✓ Checked In Today" : "⚡ Daily Check-In +25 XP";
      }
      var listEl = document.getElementById("pgamQuestList");
      if (listEl) {
        listEl.innerHTML = (qs[activeTab] || []).map(function (q) {
          var isCl = !!st.claimed[q.id];
          var isRd = q.cur >= q.goal && !isCl;
          var pct = Math.min(100, Math.round((q.cur / Math.max(1, q.goal)) * 100));
          return '<div class="pgam-qcard ' + (isCl ? "is-claimed" : isRd ? "is-ready" : "") + '">' +
            '<div class="pgam-qtop"><strong>' + q.title + '</strong><span class="pgam-qxp">+' + q.xp + ' XP</span></div>' +
            '<p class="pgam-qdesc">' + q.desc + '</p>' +
            '<div class="pgam-qfoot">' +
              '<div class="pgam-qbar"><i style="width:' + pct + '%"></i></div>' +
              '<span class="pgam-qratio">' + q.cur + '/' + q.goal + '</span>' +
              '<button type="button" class="pgam-claim-btn ' + (isCl ? "is-claimed" : isRd ? "is-ready" : "") + '" data-pgam-claim="' + q.id + '" data-pgam-xp="' + q.xp + '" ' + (isRd ? "" : "disabled") + '>' + (isCl ? "Claimed" : isRd ? "Claim" : "Locked") + '</button>' +
            '</div></div>';
        }).join("");
        listEl.querySelectorAll("[data-pgam-claim]").forEach(function (btn) {
          btn.onclick = function () {
            var id = btn.getAttribute("data-pgam-claim");
            var amt = Number(btn.getAttribute("data-pgam-xp") || 0);
            var cur = load();
            if (!id || cur.claimed[id]) return;
            cur.claimed[id] = true;
            cur.xp += amt;
            save(cur);
            render();
          };
        });
      }
      var bGrid = document.getElementById("pgamBadgesGrid");
      if (bGrid) {
        bGrid.innerHTML = badges.map(function (b) {
          return '<div class="pgam-badge ' + (b.ok ? "is-owned" : "") + '"><span class="pgam-badge-ico">' + b.ico + '</span><div><strong>' + b.name + '</strong><small>' + b.desc + (b.ok ? " · ✓ Unlocked" : "") + '</small></div></div>';
        }).join("");
      }
    }
    var ci = document.getElementById("btnPgamCheckIn");
    if (ci) ci.onclick = function () {
      var st = load();
      if (st.lastCheckIn === today) return;
      var yest = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
      st.streak = st.lastCheckIn === yest ? st.streak + 1 : Math.max(1, st.streak === 0 ? 1 : 1);
      st.lastCheckIn = today;
      st.xp += 25;
      save(st);
      render();
    };
    document.querySelectorAll("[data-pgam-tab]").forEach(function (b) {
      b.onclick = function () {
        activeTab = b.getAttribute("data-pgam-tab") || "daily";
        document.querySelectorAll("[data-pgam-tab]").forEach(function (x) { x.classList.toggle("is-active", x === b); });
        render();
      };
    });
    var openB = document.getElementById("btnPgamOpenBadges");
    var closeB = document.getElementById("btnPgamCloseBadges");
    var bd = document.getElementById("pgamBadgesModal");
    if (openB && bd) openB.onclick = function () { bd.hidden = false; };
    if (closeB && bd) closeB.onclick = function () { bd.hidden = true; };
    if (bd) bd.onclick = function (e) { if (e.target === bd) bd.hidden = true; };
    render();
    setTimeout(render, 900);
    setTimeout(render, 2500);
  })();
  </script>
</section>

<!-- Continue Learning (Phase 8.4) -->
<section class="section" id="dashContinueSection" hidden>
  <div class="section-head">
    <h2 data-i18n="continueLearning">Continue Learning</h2>
    <a class="btn btn-outline-secondary btn-sm" href="/notes" data-i18n="openNotes">Open Notes Reader</a>
  </div>
  <div class="card stack continue-card" id="dashContinueCard">
    <div id="dashContinueEmpty" class="empty-state muted" data-i18n="continueEmpty">No recent chapter. Start reading from Notes.</div>
    <div id="dashContinueContent" hidden>
      <div class="continue-meta" id="dashContinueMeta"></div>
      <div class="actions no-print" style="margin-top:8px;">
        <a class="btn btn-sm btn-primary" id="dashContinueBtn" data-i18n="resumeChapter">Resume Chapter</a>
        <a class="btn btn-sm btn-outline-secondary" href="/notes" data-i18n="openNotes">Open Notes Reader</a>
      </div>
    </div>
  </div>
</section>

<?php $ssrClassVal = (string) ($ssrClass ?? 'class12'); ?>
<section class="section">
  <div class="section-head">
    <!-- Mobile: horizontally scrollable pill strip; hidden select kept for JS -->
    <div class="class-selector-pills-mobile" id="dashClassFilterPills" aria-label="Filter by class" role="grid">
      <?php foreach (Catalog::all() as $cls): ?>
        <div class="class-selector-pill <?= $cls['id'] === $ssrClassVal ? 'active' : '' ?>" 
             data-value="<?= Http::esc($cls['id']) ?>" 
             role="button"
             tabindex="0"
             aria-label="<?= Http::esc($cls['label']) ?>">
          <?= Http::esc($cls['label']) ?>
        </div>
      <?php endforeach; ?>
    </div>
    <!-- Hidden select kept for JS change listeners -->
    <select id="dashClassFilter" class="form-select form-select-sm" aria-label="Filter by class" style="display:none;">
      <?php foreach (Catalog::all() as $cls): ?>
        <option value="<?= Http::esc($cls['id']) ?>"<?= $cls['id'] === $ssrClassVal ? ' selected' : '' ?>>
          <?= Http::esc($cls['label']) ?>
        </option>
      <?php endforeach; ?>
    </select>
  </div>

  <div id="dashSubjectsGrid" class="subject-grid">
    <div class="card empty-state" data-i18n="loadingSubjects">Loading subjects…</div>
  </div>
</section>

<section class="section">
  <div class="section-head">
    <h2>Quick Revision</h2>
    <div class="actions">
      <span id="dashWelcomeName" class="muted"></span>
      <a class="btn btn-outline-secondary btn-sm" href="/syllabus" data-i18n="syllabusCalendar">Syllabus &amp; Calendar</a>
      <a class="btn btn-outline-secondary btn-sm" href="/leaderboard" data-i18n="leaderboardLink">Leaderboard</a>
    </div>
  </div>
  <div class="quick-rev-grid">
    <a class="card quick-rev-card" href="/flashcards">
      <span class="badge" data-i18n="badgeActiveRecall">Active Recall</span>
      <h3 data-i18n="quickFcTitle">Formula Pocket &amp; Flashcards</h3>
      <p class="muted" data-i18n="quickFcDesc">Flip formulas, definitions, and facts with mastered tracking.</p>
    </a>
    <a class="card quick-rev-card" href="/revision">
      <span class="badge" data-i18n="badgeRecovery">Recovery</span>
      <h3 data-i18n="quickRevTitle">Mistake Book &amp; Pinned Topics</h3>
      <p class="muted" data-i18n="quickRevDesc">Revisit missed questions, bookmarks, and high-priority topics.</p>
    </a>
    <a class="card quick-rev-card" href="/analytics">
      <span class="badge" data-i18n="badgeInsights">Insights</span>
      <h3 data-i18n="quickAnaTitle">Test History &amp; Analytics</h3>
      <p class="muted" data-i18n="quickAnaDesc">Check chapter-wise accuracy bars and weak areas.</p>
    </a>
    <a class="card quick-rev-card" href="/ai-class">
      <span class="badge" data-i18n="badgeAiClass">OpenCode AI</span>
      <h3 data-i18n="quickAiClassTitle">AI Online Class</h3>
      <p class="muted" data-i18n="quickAiClassDesc">Interactive syllabus lectures &amp; chapter doubts using your API key or offline tutor.</p>
    </a>
    <a class="card quick-rev-card" href="/feeds">
      <span class="badge" data-i18n="badgeOfficial">Official</span>
      <h3 data-i18n="quickFeedsTitle">Notices, JEE/NEET &amp; Ebooks</h3>
      <p class="muted" data-i18n="quickFeedsDesc">BSEB 2027 updates, NTA notices, and NCERT PDF links.</p>
    </a>
  </div>
</section>

<section class="section">
  <div class="section-head">
    <h2>Recent CBT Attempts</h2>
    <a class="btn btn-outline-secondary btn-sm" href="/cbt" data-i18n="newTest">New Test</a>
  </div>
  <div id="dashHistory" class="card empty-state" data-i18n="dashHistoryGuest">Sign in to view synced mastery, bookmarks, and CBT history.</div>
</section>

<section class="section">
  <div class="section-head">
    <h2 data-i18n="examCountdown">Exam Countdown</h2>
    <div class="actions no-print">
      <a class="btn btn-outline-secondary btn-sm" href="/syllabus" data-i18n="fullCalendar">Full Calendar</a>
      <a class="btn btn-outline-secondary btn-sm" href="/leaderboard" data-i18n="topperLeaderboard">Topper Leaderboard</a>
    </div>
  </div>
  <div class="card stack exam-countdown-widget">
    <div id="dashCountdown" class="muted" data-i18n="loadingExams" style="font-size:13px;">Loading upcoming exams…</div>
    <div style="font-size:2rem; font-variant-numeric:tabular-nums; font-weight:800; color:var(--brand); margin:6px 0 4px;" id="dashCountdownDays">--</div>
    <div class="muted" id="dashCountdownTarget" style="font-size:12.5px;"></div>
  </div>
</section>

<section class="section">
  <div class="section-head">
    <div>
      <h2 data-i18n="apkSectionTitle">AbhyasOS for Android</h2>
      <p class="muted" data-i18n="apkSectionDesc">Install the Android APK for offline notes, flashcards, and CBT practice on your phone.</p>
    </div>
  </div>
  <div class="card apk-download-card apk-banner stack">
    <div class="apk-banner-main">
      <div class="apk-brand-row" style="display:flex; align-items:center; gap:12px;">
        <span class="brand-emblem"><?= portalSvg('brand', 'abhyas-logo-svg') ?></span>
        <div class="apk-banner-copy">
          <div class="apk-banner-title-row" style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
            <h3 class="apk-banner-title" data-i18n="apkCardTitle" style="margin:0; font-size:15px;">Get the AbhyasOS Android App</h3>
            <span class="badge apk-version-pill" id="apkReleaseBadge">Android 7.0+</span>
          </div>
          <p class="apk-banner-desc muted" data-i18n="apkCardDesc" style="margin:4px 0 0; font-size:13px;">
            Offline notes, timed CBT exams, AI/OCR tutor and print studio — one signed universal APK for Android phones.
          </p>
        </div>
      </div>
    </div>
    <div class="apk-banner-actions">
      <a class="btn btn-primary apk-dl-btn" id="apkDownloadBtn" data-i18n="apkDownload" href="https://github.com/abhyasos/abhyasos/releases/latest" target="_blank" rel="noopener noreferrer">
        Download APK
      </a>
      <div class="apk-banner-sublinks">
        <details class="apk-install-help">
          <summary data-i18n="apkHowToInstall">How to install</summary>
          <ol class="apk-install-steps">
            <li><strong>01</strong> <span data-i18n="apkStep1">Tap Download APK above</span></li>
            <li><strong>02</strong> <span data-i18n="apkStep2">Allow "Install via browser" &amp; open</span></li>
          </ol>
        </details>
        <a href="https://github.com/abhyasos/abhyasos/releases" target="_blank" rel="noopener noreferrer" class="apk-releases-link" data-i18n="apkAllReleases">All releases ↗</a>
      </div>
    </div>
    <p class="muted" data-i18n="apkFooterNote" style="font-size:12px; margin:0;">No account required. The APK opens AbhyasOS offline and syncs progress when you sign in.</p>
  </div>
</section>
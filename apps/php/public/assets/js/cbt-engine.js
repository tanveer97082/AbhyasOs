  function initCbt() {
    let session = null;
    let currentIdx = 0;
    let answers = {};
    let reviewed = new Set();
    let timerId = null;
    let remainingSec = 0;
    let isPaused = false;

    const timerNode = document.getElementById('cbtTimer');
    const workspace = document.getElementById('cbtWorkspace');
    const resultBox = document.getElementById('cbtResult');

    const cbtParams = new URLSearchParams(window.location.search);
    const cbtClass = document.getElementById('cbtClass');
    const cbtSubj = document.getElementById('cbtSubject');
    const cbtTier = document.querySelector('#cbtSetupForm select[name="tier"]');
    const cbtTeam = document.querySelector('#cbtSetupForm input[name="teamCode"]');
    if (cbtParams.get('class') && cbtClass && Array.from(cbtClass.options).some((o) => o.value === cbtParams.get('class'))) {
      cbtClass.value = cbtParams.get('class');
    }
    const cbtUrlSubj = cbtParams.get('subject');
    if (cbtUrlSubj && cbtSubj) {
      if (!Array.from(cbtSubj.options).some((o) => o.value === cbtUrlSubj)) {
        cbtSubj.appendChild(el('option', { value: cbtUrlSubj, text: cbtUrlSubj }));
      }
      cbtSubj.value = cbtUrlSubj;
    }
    if (cbtParams.get('tier') && cbtTier && Array.from(cbtTier.options).some((o) => o.value === cbtParams.get('tier'))) {
      cbtTier.value = cbtParams.get('tier');
    }
    if (cbtParams.get('team') && cbtTeam) {
      cbtTeam.value = String(cbtParams.get('team')).toUpperCase();
    }

    // Auto-start a CBT session from a model paper (generate-from-paper)
    window.addEventListener('abhyas:paper-session', async () => {
      const sess = ctx().consumePendingPaperSession();
      if (!sess || !sess.ok) return;
      const setupForm = document.getElementById('cbtSetupForm');
      if (setupForm) {
        const setupCard = setupForm.closest('.card');
        if (setupCard) setupCard.hidden = true;
        setupForm.hidden = true;
      }
      session = {
        attemptId: sess.attemptId,
        questions: sess.questions,
        durationSec: sess.durationSec,
        persisted: sess.persisted,
      };
      const resumed = maybeResumeSaved(session);
      if (!resumed) {
        answers = {};
        currentIdx = 0;
        remainingSec = sess.durationSec;
      }
      const timerNode = document.getElementById('cbtTimer');
      if (timerNode) {
        timerNode.hidden = false;
        timerNode.textContent = fmtTime(remainingSec);
      }
      if (timerId) clearInterval(timerId);
      timerId = setInterval(() => {
        remainingSec = Math.max(0, remainingSec - 1);
        if (timerNode) timerNode.textContent = fmtTime(remainingSec);
        if (remainingSec === 0) submitTest();
      }, 1000);
      const workspace = document.getElementById('cbtWorkspace');
      const resultBox = document.getElementById('cbtResult');
      if (workspace) workspace.hidden = false;
      if (resultBox) resultBox.hidden = true;
      renderQuestion();
      const status = document.getElementById('cbtStatus');
      if (status) setStatus('cbtStatus', sess.persisted ? 'Live test active (server-scored).' : 'Guest preview active. Sign in to persist score.', 'ok');
    });

    function fmtTime(sec) {
      const m = Math.floor(sec / 60);
      const s = sec % 60;
      return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
    }

    // ---------------- CBT auto-save / resume (localStorage keyed by attemptId) ----------------
    function cbtStorageKey(attemptId) {
      return `abhyas_cbt_${attemptId}`;
    }

    function saveCbtState() {
      if (!session || !session.attemptId) return;
      try {
        const payload = {
          attemptId: session.attemptId,
          answers,
          reviewed: Array.from(reviewed),
          currentIdx,
          remainingSec,
          durationSec: session.durationSec,
          persisted: session.persisted,
          updatedAt: Date.now(),
        };
        localStorage.setItem(cbtStorageKey(session.attemptId), JSON.stringify(payload));
      } catch { /* ignore quota errors */ }
    }

    function loadCbtState(attemptId) {
      try {
        const raw = localStorage.getItem(cbtStorageKey(attemptId));
        if (!raw) return null;
        const payload = JSON.parse(raw);
        if (!payload || payload.attemptId !== attemptId) return null;
        return payload;
      } catch { return null; }
    }

    function clearCbtState(attemptId) {
      try { localStorage.removeItem(cbtStorageKey(attemptId)); } catch { /* ignore */ }
    }

    /**
     * If a saved in-progress state exists for this attempt, ask the user whether
     * to resume it. Restores answers, reviewed flags, current index, and timer.
     * Returns true if resumed; false if starting fresh (and clears stale state).
     */
    function maybeResumeSaved(sess) {
      const saved = loadCbtState(sess.attemptId);
      if (!saved) return false;
      const answeredCount = Array.isArray(saved.answers) ? saved.answers.length : Object.keys(saved.answers || {}).length;
      const want = confirm(`${medium === 'hi' ? 'सेव किया गया टेस्ट दोबारा शुरू करें?' : 'Resume saved in-progress test?'}\n${answeredCount} answer(s) saved · Question ${(saved.currentIdx ?? 0) + 1} of ${sess.questions.length}`);
      if (!want) {
        clearCbtState(sess.attemptId);
        return false;
      }
      answers = { ...(saved.answers || {}) };
      reviewed = new Set(saved.reviewed || []);
      currentIdx = Math.max(0, Math.min(saved.currentIdx ?? 0, sess.questions.length - 1));
      remainingSec = Math.max(0, Math.min(saved.remainingSec ?? sess.durationSec, sess.durationSec));
      saveCbtState();
      return true;
    }

    function renderPauseBtn() {
      const btn = document.getElementById('cbtPauseBtn');
      if (!btn) return;
      btn.textContent = isPaused ? (medium === 'hi' ? '▶ रिज़्यूम करें' : '▶ Resume') : (medium === 'hi' ? '⏸ रोकें' : '⏸ Pause');
    }

    function showPauseOverlay() {
      const ov = document.getElementById('cbtPauseOverlay');
      if (ov) ov.hidden = false;
    }

    function hidePauseOverlay() {
      const ov = document.getElementById('cbtPauseOverlay');
      if (ov) ov.hidden = true;
    }

    function pauseTest() {
      if (!session || isPaused) return;
      isPaused = true;
      if (timerId) { clearInterval(timerId); timerId = null; }
      saveCbtState();
      renderPauseBtn();
      showPauseOverlay();
      setStatus('cbtStatus', medium === 'hi' ? 'परीक्षा रोक दी गई है।' : 'Test paused. Timer stopped.', 'info');
    }

    function resumeTest() {
      if (!session || !isPaused) return;
      isPaused = false;
      renderPauseBtn();
      hidePauseOverlay();
      if (timerId) clearInterval(timerId);
      timerId = setInterval(() => {
        if (isPaused) return;
        remainingSec = Math.max(0, remainingSec - 1);
        const tn = document.getElementById('cbtTimer');
        if (tn) tn.textContent = fmtTime(remainingSec);
        if (remainingSec === 0) submitTest();
      }, 1000);
      setStatus('cbtStatus', medium === 'hi' ? 'परीक्षा पुनः शुरू हुई।' : 'Test resumed.', 'ok');
    }

    function renderPalette() {
      const pal = document.getElementById('cbtPalette');
      clear(pal);
      session.questions.forEach((q, i) => {
        const isRev = reviewed.has(q.id);
        const cls = 'pal-btn' + (i === currentIdx ? ' is-current' : '') + (answers[q.id] !== undefined ? ' is-answered' : '') + (isRev ? ' is-reviewed' : '');
        pal.appendChild(el('button', {
          type: 'button',
          class: cls,
          text: isRev ? '★' : String(i + 1),
          title: isRev ? `Question ${i + 1} — Marked for Review` : `Question ${i + 1}`,
          onclick: () => { currentIdx = i; renderQuestion(); },
        }));
      });
    }

    function renderQuestion() {
      const q = session.questions[currentIdx];
      document.getElementById('cbtQMeta').textContent = `Question ${currentIdx + 1} of ${session.questions.length}${q.topicCode ? ` · Topic ${q.topicCode}` : ''}`;
      const qTextNode = document.getElementById('cbtQuestionText');
      renderSafeInline(qTextNode, medium === 'hi' ? (q.question || q.questionEn) : (q.questionEn || q.question));
      const optsWrap = document.getElementById('cbtOptions');
      clear(optsWrap);
      const opts = (medium === 'hi' ? (q.options || q.optionsEn) : (q.optionsEn || q.options)) || [];
      opts.forEach((opt, oi) => {
        const btn = el('button', {
          type: 'button',
          class: 'opt-btn' + (answers[q.id] === oi ? ' is-selected' : ''),
          onclick: () => { answers[q.id] = oi; saveCbtState(); renderQuestion(); },
        });
        renderSafeInline(btn, `${String.fromCharCode(65 + oi)}. ${opt}`);
        optsWrap.appendChild(btn);
      });
      renderPalette();
    }

    async function submitTest() {
      if (!session) return;
      if (timerId) { clearInterval(timerId); timerId = null; }
      if (!authToken && !currentUser) {
        setStatus('cbtStatus', 'Please sign in to submit and score your attempt on the server.', 'error');
        openAuthModal();
        return;
      }
      try {
        const elapsed = Math.max(1, session.durationSec - remainingSec);
        const res = await api('/api/quiz/submit', {
          method: 'POST',
          body: { attemptId: session.attemptId, answers, durationSec: elapsed },
        });
        // Clear saved in-progress state since the test is now complete
        clearCbtState(session.attemptId);
        isPaused = false;
        hidePauseOverlay();

        workspace.hidden = true;
        resultBox.hidden = false;
        clear(resultBox);

        const isHi = medium === 'hi';
        resultBox.appendChild(el('h2', { text: `Score: ${res.score} / ${res.maxScore} (${res.accuracyPct}% accuracy)` }));
        resultBox.appendChild(el('p', {
          class: 'muted',
          text: `Correct: ${res.correct} · Wrong: ${res.wrong} · Skipped: ${res.skipped} · Time: ${fmtTime(res.durationSec)}`,
        }));

        // ---- Review filter tabs + list ----
        const filterBar = el('div', { class: 'stack', style: 'margin:10px 0 8px;' });
        const filterWrap = el('div', { class: 'stack', style: 'display:flex; gap:6px; flex-wrap:wrap; align-items:center;' });
        let filter = 'all';
        const filterBtns = [];
        const tabs = [
          { key: 'all', label: isHi ? 'सभी' : 'All' },
          { key: 'correct', label: isHi ? 'सही' : 'Correct' },
          { key: 'wrong', label: isHi ? 'गलत' : 'Wrong' },
          { key: 'skipped', label: isHi ? 'छूटे' : 'Skipped' },
        ];
        const setFilter = (f) => {
          filter = f;
          filterBtns.forEach((b) => b.classList.toggle('is-active', b.dataset.f === f));
          renderReview();
        };
        for (const t of tabs) {
          const b = el('button', {
            type: 'button',
            class: 'btn btn-sm btn-ghost' + (filter === t.key ? ' is-active' : ''),
            text: t.label,
            'data-f': t.key,
            onclick: () => setFilter(t.key),
          });
          filterBtns.push(b);
          filterWrap.appendChild(b);
        }
        filterBar.appendChild(filterWrap);
        resultBox.appendChild(filterBar);

        const reviewList = el('div', { class: 'stack', style: 'margin-top:8px;' });
        resultBox.appendChild(reviewList);

        const reviewData = (res.review || []).map((r) => {
          const q = session.questions.find((qq) => qq.id === r.id) || {};
          return { ...r, chapterId: q.chapterId, topicId: q.topicId };
        });

        function renderReview() {
          clear(reviewList);
          const pred = reviewData.filter((r) => filter === 'all' || r.outcome === filter);
          if (pred.length === 0) {
            reviewList.appendChild(el('p', { class: 'muted', text: isHi ? 'इस फ़िल्टर में कोई प्रश्न नहीं।' : 'No questions for this filter.' }));
            return;
          }
          for (const r of pred) {
            const chip = el('span', { class: 'badge' + (r.outcome === 'correct' ? ' is-ok' : r.outcome === 'wrong' ? ' is-error' : ''), text: r.outcome.toUpperCase() });
            const title = el('strong');
            renderSafeInline(title, `${r.questionEn || r.question || r.id} · Correct: ${String.fromCharCode(65 + r.correctIndex)}`);
            const sel = r.selectedIndex !== null ? String.fromCharCode(65 + r.selectedIndex) : '—';
            const meta = el('p', { class: 'muted', text: `Your answer: ${sel}` });
            const exp = el('p', { class: 'muted' });
            renderSafeInline(exp, (medium === 'hi' ? (r.explanation || r.explanationEn) : (r.explanationEn || r.explanation)) || '');
            reviewList.appendChild(el('div', { class: 'card mcq-card' }, chip, title, meta, exp));
          }
        }

        // ---- Chapter-wise diagnostic bars ----
        const chapMap = {};
        for (const r of reviewData) {
          const cid = r.chapterId || 0;
          if (!chapMap[cid]) chapMap[cid] = { total: 0, correct: 0, wrong: 0, skipped: 0 };
          chapMap[cid].total++;
          if (r.outcome === 'correct') chapMap[cid].correct++;
          else if (r.outcome === 'wrong') chapMap[cid].wrong++;
          else if (r.outcome === 'skipped') chapMap[cid].skipped++;
        }
        const chapEntries = Object.entries(chapMap).sort((a, b) => a[0] - b[0]);
        if (chapEntries.length > 0) {
          const chapBox = el('div', { class: 'stack', style: 'margin-top:14px;' });
          chapBox.appendChild(el('h3', { text: isHi ? 'अध्यायवार निदान' : 'Chapter-wise Diagnostic' }));
          const bars = el('div', { class: 'stack', style: 'display:flex; flex-direction:column; gap:6px;' });
          for (const [cid, d] of chapEntries) {
            const pct = d.total > 0 ? Math.round((d.correct / d.total) * 100) : 0;
            const row = el('div', { class: 'stack', style: 'display:flex; align-items:center; gap:8px;' });
            row.appendChild(el('span', { style: 'min-width:90px; font-size:0.85rem;', text: `Chapter ${cid}` }));
            const barWrap = el('div', { style: 'flex:1; height:10px; background:#eee; border-radius:5px; overflow:hidden;' });
            const bar = el('div', { style: `height:100%; width:${pct}%; background:${pct >= 70 ? '#22c55e' : pct >= 40 ? '#eab308' : '#ef4444'};` });
            barWrap.appendChild(bar);
            row.appendChild(barWrap);
            row.appendChild(el('span', { style: 'min-width:44px; font-size:0.85rem; font-variant-numeric:tabular-nums;', text: `${d.correct}/${d.total} (${pct}%)` }));
            bars.appendChild(row);
          }
          chapBox.appendChild(bars);
          resultBox.appendChild(chapBox);
        }

        renderReview();
        setStatus('cbtStatus', 'Test scored and saved to your analytics.', 'ok');
      } catch (err) {
        setStatus('cbtStatus', err.message, 'error');
      }
    }

    document.getElementById('cbtSetupForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const chapterIds = String(fd.get('chapterIds') || '').split(',').map((s) => Number(s.trim())).filter((n) => n > 0);
      const topicIds = String(fd.get('topicIds') || '').split(',').map((s) => s.trim()).filter(Boolean);
      setStatus('cbtStatus', 'Generating test...');
      resultBox.hidden = true;
      try {
        session = await api('/api/quiz/generate', {
          method: 'POST',
          body: {
            class: String(fd.get('class')),
            subject: String(fd.get('subject')),
            chapterIds,
            topicIds,
            tier: String(fd.get('tier')),
            count: Number(fd.get('count') || 10),
            teamCode: String(fd.get('teamCode') || '').trim(),
          },
        });
        const resumed = maybeResumeSaved(session);
        if (!resumed) {
          answers = {};
          currentIdx = 0;
          remainingSec = session.durationSec;
        }
        timerNode.hidden = false;
        timerNode.textContent = fmtTime(remainingSec);
        if (timerId) clearInterval(timerId);
        timerId = setInterval(() => {
          remainingSec = Math.max(0, remainingSec - 1);
          timerNode.textContent = fmtTime(remainingSec);
          if (remainingSec === 0) submitTest();
        }, 1000);
        workspace.hidden = false;
        renderQuestion();
        setStatus('cbtStatus', session.persisted ? 'Live test active (server-scored).' : 'Guest preview active. Sign in to persist score.', 'ok');
      } catch (err) {
        setStatus('cbtStatus', err.message, 'error');
      }
    });

    document.getElementById('cbtPrevBtn')?.addEventListener('click', () => { if (session && currentIdx > 0) { currentIdx--; renderQuestion(); saveCbtState(); } });
    document.getElementById('cbtNextBtn')?.addEventListener('click', () => { if (session && currentIdx < session.questions.length - 1) { currentIdx++; renderQuestion(); saveCbtState(); } });
    document.getElementById('cbtClearBtn')?.addEventListener('click', () => { if (session) { delete answers[session.questions[currentIdx].id]; saveCbtState(); renderQuestion(); } });
    document.getElementById('cbtReviewBtn')?.addEventListener('click', () => {
      if (!session) return;
      const q = session.questions[currentIdx];
      if (reviewed.has(q.id)) reviewed.delete(q.id); else reviewed.add(q.id);
      saveCbtState();
      renderPalette();
      renderQuestion();
      toast(reviewed.has(q.id) ? (medium === 'hi' ? 'समीक्षा के लिए चिह्नित' : 'Marked for review') : (medium === 'hi' ? 'समीक्षा चिह्न हटाया गया' : 'Review mark removed'), 'info');
    });
    document.getElementById('cbtPauseBtn')?.addEventListener('click', () => {
      if (isPaused) resumeTest(); else pauseTest();
    });
    document.getElementById('cbtResumeBtn')?.addEventListener('click', resumeTest);
    document.getElementById('cbtSubmitPausedBtn')?.addEventListener('click', () => { hidePauseOverlay(); submitTest(); });
    document.getElementById('cbtSubmitBtn')?.addEventListener('click', submitTest);

    // Auto-save on page refresh / close so a live test is not lost
    window.addEventListener('beforeunload', () => {
      if (session) saveCbtState();
    });

    // ---------------- Subjective Paper View (short / long questions, printable) ----------------
    const subjModal = document.getElementById('cbtSubjectiveModal');
    const subjContent = document.getElementById('cbtSubjContent');
    const subjTitle = document.getElementById('cbtSubjTitle');
    function closeSubjectiveView() { if (subjModal) subjModal.hidden = true; }
    if (subjModal) {
      document.getElementById('cbtSubjClose')?.addEventListener('click', closeSubjectiveView);
      document.getElementById('cbtSubjPrint')?.addEventListener('click', () => { window.print(); });
      subjModal.querySelector('.cbt-subjective-backdrop')?.addEventListener('click', closeSubjectiveView);
    }
    function openSubjectiveView(paper) {
      if (!subjModal || !subjContent || !subjTitle) return;
      const isHi = medium === 'hi';
      const meta = (paper && paper.meta) || {};
      const p = (paper && paper.paper) || {};
      clear(subjContent);
      subjTitle.textContent = meta.title || p.title || (isHi ? 'वर्णनात्मक प्रश्नपत्र' : 'Subjective Paper');
      const metaCard = el('div', { class: 'card stack', style: 'margin-bottom:12px;' });
      metaCard.appendChild(el('p', { class: 'muted', text: (meta.patternLabel || '') + ' · ' + (meta.totalMarks || p.totalMarks || 0) + ' Marks · ' + (meta.durationMinutes || p.durationMinutes || 0) + ' min' }));
      if (meta.shortChoiceCap || p.shortCount) {
        metaCard.appendChild(el('p', { class: 'muted', text: `Short (2M): Attempt ${meta.shortChoiceCap || p.shortChoiceCap || 0} of ${meta.shortCount || p.shortCount || 0}` }));
      }
      if (meta.longChoiceCap || p.longCount) {
        metaCard.appendChild(el('p', { class: 'muted', text: `Long (5M): Attempt ${meta.longChoiceCap || p.longChoiceCap || 0} of ${meta.longCount || p.longCount || 0}` }));
      }
      subjContent.appendChild(metaCard);
      const renderBlock = (title, items, markLabel) => {
        if (!items || items.length === 0) return;
        subjContent.appendChild(el('h3', { text: title }));
        for (const q of items) {
          const card = el('div', { class: 'card mcq-card stack' });
          const head = el('strong');
          renderSafeInline(head, `${q.id || 'Q'} · ${q.marks || markLabel || ''}M`);
          const qText = el('p');
          renderSafeInline(qText, (isHi ? (q.question || q.questionEn) : (q.questionEn || q.question)) || '');
          const ans = el('p', { class: 'muted' });
          const pts = isHi ? (q.answerPoints || q.answerPointsEn || []) : (q.answerPointsEn || q.answerPoints || []);
          renderSafeInline(ans, 'Answer points: ' + (Array.isArray(pts) ? pts.join(' ') : String(pts || '')));
          card.appendChild(head);
          card.appendChild(qText);
          card.appendChild(ans);
          subjContent.appendChild(card);
        }
      };
      renderBlock(isHi ? 'लघु उत्तरीय प्रश्न (2 अंक)' : 'Short Answer Questions (2M)', p.shortQuestions, 2);
      renderBlock(isHi ? 'दीर्घ उत्तरीय प्रश्न (5 अंक)' : 'Long Answer Questions (5M)', p.longQuestions, 5);
      subjModal.hidden = false;
    }
    window.AbhyasApp.openSubjectiveView = openSubjectiveView;
  }

  // ---------------- Team Hub & Lobby Invite Card ----------------
  async function copyText(text, successMsg) {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
        toast(successMsg, 'ok');
        return true;
      }
    } catch { /* fallback below */ }
    const ta = el('textarea', { readonly: true, text });
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch { ok = false; }
    ta.remove();
    if (ok) toast(successMsg, 'ok');
    return ok;
  }


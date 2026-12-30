  // ---------------- Exam Calendar, Syllabus Tracker & BSEB Blueprint ----------------
  function initSyllabus() {
    const { api, el, clear, setStatus } = ctx();
    const calGrid = document.getElementById('examCalendarGrid');
    const syllabusGrid = document.getElementById('syllabusGrid');
    const blueprintGrid = document.getElementById('syllabusBlueprintGrid');
    const classFilter = document.getElementById('syllabusClassFilter');
    const countdownDays = document.getElementById('countdownDays');
    const countdownTarget = document.getElementById('countdownTarget');
    if (!calGrid && !syllabusGrid && !blueprintGrid) return;

    const CLASS_PRIORITY_EXAMS = {
      class12: ['bseb-2027-board'],
      class11: ['bseb-2027-board'],
      class10: ['bseb-2027-class10'],
      class12cbse: ['cbse-2027-board'],
      class11cbse: ['cbse-2027-board'],
      neet_jee: ['jee-main-2027', 'neet-2027'],
      class6: ['jnvst-2027'],
      class7: ['jnvst-2027', 'bseb-2027-class10'],
      class8: ['jnvst-2027', 'bseb-2027-class10'],
      class9: ['bseb-2027-class10', 'jnvst-2027'],
    };

    function applySyllabusStaticI18n(lang) {
      const isHi = lang === 'hi';
      const setText = (id, en, hi) => {
        const node = document.getElementById(id);
        if (node) node.textContent = isHi ? hi : en;
      };
      setText('syllabusSubtitle', 'Upcoming board and competitive exam dates, plus chapter-wise syllabus coverage.', 'आगामी बोर्ड व प्रतियोगी परीक्षाओं की तिथियाँ और अध्याय-वार पाठ्यक्रम कवरेज।');
      setText('syUpcomingTitle', 'Upcoming Exams', 'आगामी परीक्षाएँ');
      setText('syCountdownTitle', 'Countdown', 'परीक्षा उलटी गिनती');
      setText('countdownUnitLabel', 'days until the next exam', 'अगली परीक्षा तक शेष दिन');
      setText('syCoverageTitle', 'Syllabus Coverage', 'पाठ्यक्रम कवरेज');
      setText('syCoverageNote', "Coverage % is based on topics you've attempted in CBT tests. Start a test to begin tracking.", 'कवरेज % आपके द्वारा CBT टेस्ट में हल किए गए टॉपिक पर आधारित है। ट्रैकिंग शुरू करने के लिए टेस्ट दें।');
      setText('syBlueprintTitle', 'BSEB Exam Blueprint', 'BSEB परीक्षा ब्लूप्रिंट');

      if (classFilter) {
        classFilter.setAttribute('aria-label', isHi ? 'कक्षा के अनुसार पाठ्यक्रम फ़िल्टर करें' : 'Filter syllabus by class');
        Array.from(classFilter.options).forEach((opt) => {
          opt.textContent = formatClassLabel(opt.value, lang);
        });
      }
    }

    let syllabusAbort = null;
    async function load() {
      if (syllabusAbort) syllabusAbort.abort();
      syllabusAbort = new AbortController();
      const { signal } = syllabusAbort;
      const lang = ctx().getLang ? ctx().getLang() : 'en';
      const isHi = lang === 'hi';
      applySyllabusStaticI18n(lang);

      const activeCls = (classFilter && classFilter.value) ? classFilter.value : getActiveClassTrack();
      const clsParam = activeCls ? `?class=${encodeURIComponent(activeCls)}` : '';
      try {
        const [calData, syData, bpData] = await Promise.all([
          api('/api/feeds/exam-calendar', { signal }),
          api(`/api/feeds/syllabus-scope${clsParam}`, { signal }),
          blueprintGrid ? api('/api/feeds/bseb-blueprint', { signal }).catch(() => null) : Promise.resolve(null),
        ]);
        if (signal.aborted) return;

        const exams = (calData.calendar || {}).exams || [];
        const now = new Date();
        const preferredIds = CLASS_PRIORITY_EXAMS[activeCls] || [];
        const enriched = exams.map((e) => {
          const days = typeof e.daysFromNow === 'number'
            ? e.daysFromNow
            : Math.ceil((new Date(e.date) - now) / (86400 * 1000));
          return { ...e, _days: days };
        }).sort((a, b) => new Date(a.date) - new Date(b.date));

        const upcoming = enriched.filter((e) => e._days >= 0);
        const classMatched = upcoming.filter((e) => preferredIds.includes(e.id));
        const nearest = classMatched[0] || upcoming[0] || null;
        const nearestDays = nearest ? nearest._days : Infinity;

        if (calGrid) {
          clear(calGrid);
          for (const e of enriched) {
            const days = e._days;
            const isTarget = nearest && e.id === nearest.id;
            const typeMap = {
              Board: isHi ? 'बोर्ड' : 'Board',
              Competitive: isHi ? 'प्रतियोगी' : 'Competitive',
              School: isHi ? 'प्रवेश परीक्षा' : 'School',
            };
            const badgeText = isTarget
              ? `${typeMap[e.type] || e.type || (isHi ? 'परीक्षा' : 'Exam')} · ${isHi ? 'लक्ष्य' : 'Target'}`
              : (typeMap[e.type] || e.type || (isHi ? 'परीक्षा' : 'Exam'));
            calGrid.appendChild(el('div', { class: 'card subject-card exam-card' },
              el('span', { class: isTarget ? 'badge is-ok' : 'badge', text: badgeText }),
              el('h3', { text: isHi ? (e.titleHi || e.title) : e.title }),
              el('p', { class: 'muted', text: `${formatDateMedium(e.date, lang)} · ${e.subject || ''}` }),
              el('div', { class: 'muted', style: 'font-size:12.5px;', text: days > 0 ? `${days} ${isHi ? 'दिन शेष' : 'days left'}` : (days === 0 ? (isHi ? 'आज!' : 'Today!') : (isHi ? 'संपन्न' : 'Passed')) })
            ));
          }
        }

        if (nearest) {
          if (countdownDays) countdownDays.textContent = String(nearestDays);
          if (countdownTarget) countdownTarget.textContent = `${isHi ? (nearest.titleHi || nearest.title) : nearest.title} · ${formatDateMedium(nearest.date, lang)}`;
        } else {
          if (countdownDays) countdownDays.textContent = '—';
          if (countdownTarget) countdownTarget.textContent = isHi ? 'कोई आगामी परीक्षा नहीं।' : 'No upcoming exams.';
        }

        if (syllabusGrid) {
          clear(syllabusGrid);
          const subjects = (syData.syllabus || {}).subjects || [];
          if (subjects.length === 0) {
            syllabusGrid.appendChild(el('div', { class: 'card empty-state', text: isHi ? 'चयनित कक्षा के लिए कोई विषय नहीं मिला।' : 'No subjects found for this class.' }));
          } else {
            for (const s of subjects) {
              const total = s.chapters ? s.chapters.length : (s.totalChapters || 0);
              const covered = s.chapters ? s.chapters.filter((c) => (c.coveragePct || 0) > 0).length : (s.completedChapters || 0);
              const pct = total > 0 ? Math.round((covered / total) * 100) : 0;
              const fill = el('div', { class: 'progress-fill' + (pct < 40 ? ' is-warn' : '') });
              fill.style.width = `${pct}%`;
              syllabusGrid.appendChild(el('div', { class: 'card stack', style: 'padding:12px 16px;' },
                el('div', { style: 'display:flex; justify-content:space-between; align-items:baseline; gap:8px;' },
                  el('strong', { text: isHi ? (s.subjectHindi || s.subjectEnglish) : s.subjectEnglish }),
                  el('span', { class: 'badge', style: 'font-size:11px;', text: `${pct}% ${isHi ? 'पूर्ण' : 'covered'}` })
                ),
                el('div', { class: 'progress-track' }, fill),
                el('div', { class: 'progress-label muted', style: 'font-size:12px;', text: `${covered} / ${total} ${isHi ? 'अध्याय' : 'chapters'} · ${formatClassLabel(s.classId || activeCls, lang)}` })
              ));
            }
          }
        }

        if (blueprintGrid && bpData && bpData.patterns) {
          clear(blueprintGrid);
          const p100 = bpData.patterns['100M'];
          const p70 = bpData.patterns['70M'];
          for (const [label, bp] of [
            [isHi ? 'BSEB 100 अंक पैटर्न (गणित, हिंदी, अंग्रेज़ी, उर्दू)' : 'BSEB 100-Mark Pattern (Maths, Languages)', p100],
            [isHi ? 'BSEB 70 अंक पैटर्न (भौतिकी, रसायन, जीव विज्ञान)' : 'BSEB 70-Mark Pattern (Physics, Chemistry, Biology)', p70],
          ]) {
            if (!bp) continue;
            blueprintGrid.appendChild(el('div', { class: 'card stack' },
              el('span', { class: 'badge', text: isHi ? `${bp.totalMarks} अंक · ${bp.durationMin} मिनट` : `${bp.totalMarks} Marks · ${bp.durationMin} min` }),
              el('h3', { text: label }),
              el('p', {
                class: 'muted',
                text: isHi
                  ? `MCQ: ${bp.mcqTotal} में से ${bp.mcqCap} हल करें (प्रत्येक 1 अंक)`
                  : `MCQ: Attempt ${bp.mcqCap} of ${bp.mcqTotal} (1M each)`,
              }),
              el('p', {
                class: 'muted',
                text: isHi
                  ? `लघु (2 अंक): ${bp.shortTotal} में से ${bp.shortCap} · दीर्घ (5 अंक): ${bp.longTotal} में से ${bp.longCap}`
                  : `Short (2M): Attempt ${bp.shortCap} of ${bp.shortTotal} · Long (5M): Attempt ${bp.longCap} of ${bp.longTotal}`,
              })
            ));
          }
        }

        setStatus('syllabusStatus', isHi ? 'कैलेंडर और पाठ्यक्रम लोड हुआ।' : 'Calendar and syllabus loaded.', 'ok');
      } catch (err) {
        if (err && err.name === 'AbortError') return;
        setStatus('syllabusStatus', err.message, 'error');
      }
    }

    if (classFilter && !classFilter.dataset.bound) {
      classFilter.dataset.bound = '1';
      classFilter.addEventListener('change', load);
    }
    window.addEventListener('abhyas:lang', load);
    load();
  }

  // ---------------- Public Topper Leaderboard ----------------
  function initLeaderboard() {
    const { api, el, clear, setStatus } = ctx();
    const body = document.getElementById('leaderboardBody');
    const empty = document.getElementById('leaderboardEmpty');
    const classSel = document.getElementById('leaderboardClass');
    const subjSel = document.getElementById('leaderboardSubject');
    if (!body) return;

    function applyLeaderboardStaticI18n(lang) {
      const isHi = lang === 'hi';
      const sub = document.getElementById('leaderboardSubtitle');
      if (sub) {
        sub.textContent = isHi
          ? 'स्कोर किए गए CBT प्रयासों की सार्वजनिक रैंकिंग। कोई व्यक्तिगत डेटा प्रदर्शित नहीं होता।'
          : 'Public aggregate rankings from scored CBT attempts. No personal data is displayed.';
      }
      const clsLbl = document.getElementById('leaderboardClassLbl');
      if (clsLbl) clsLbl.textContent = isHi ? 'कक्षा / ट्रैक' : 'Class / Track';
      const subjLbl = document.getElementById('leaderboardSubjectLbl');
      if (subjLbl) subjLbl.textContent = isHi ? 'विषय' : 'Subject';
      if (classSel && classSel.options[0] && classSel.options[0].value === '') {
        classSel.options[0].textContent = isHi ? 'सभी कक्षाएँ' : 'All Classes';
      }
      const headers = {
        colHandle: isHi ? 'हैंडल' : 'Handle',
        colClass: isHi ? 'कक्षा' : 'Class',
        colBestScore: isHi ? 'सर्वश्रेष्ठ स्कोर' : 'Best Score',
        colTests: isHi ? 'टेस्ट' : 'Tests',
        colAvgAcc: isHi ? 'औसत सटीकता' : 'Avg Accuracy',
        colLastTest: isHi ? 'अंतिम टेस्ट' : 'Last Test',
      };
      document.querySelectorAll('[data-lb-i18n]').forEach((th) => {
        const k = th.getAttribute('data-lb-i18n');
        if (k && headers[k]) th.textContent = headers[k];
      });
      if (empty) {
        empty.textContent = isHi
          ? 'अभी कोई सबमिट किया गया प्रयास नहीं है। लीडरबोर्ड में आने के लिए CBT टेस्ट दें।'
          : 'No submitted attempts yet. Take a CBT test to appear on the leaderboard.';
      }
    }

    async function refreshSubjects() {
      if (!subjSel) return;
      const lang = ctx().getLang ? ctx().getLang() : 'en';
      const isHi = lang === 'hi';
      const prev = subjSel.value;
      const clsVal = classSel?.value || '';
      try {
        const res = await api(`/api/subjects${clsVal ? `?class=${encodeURIComponent(clsVal)}&compact=1` : '?compact=1'}`);
        const list = Array.isArray(res?.subjects) ? res.subjects : [];
        clear(subjSel);
        subjSel.appendChild(el('option', { value: '', text: isHi ? 'सभी विषय' : 'All Subjects' }));
        for (const s of list) {
          subjSel.appendChild(el('option', { value: s.i, text: formatNeetJeeSubjectName(s, clsVal, lang) }));
        }
        if (prev && Array.from(subjSel.options).some((o) => o.value === prev)) {
          subjSel.value = prev;
        }
      } catch {
        clear(subjSel);
        subjSel.appendChild(el('option', { value: '', text: isHi ? 'सभी विषय' : 'All Subjects' }));
      }
    }

    async function load() {
      const lang = ctx().getLang ? ctx().getLang() : 'en';
      const isHi = lang === 'hi';
      applyLeaderboardStaticI18n(lang);
      try {
        const qs = new URLSearchParams();
        if (classSel?.value) qs.set('class', classSel.value);
        if (subjSel?.value) qs.set('subject', subjSel.value);
        const qStr = qs.toString();
        const data = await api(`/api/leaderboard${qStr ? `?${qStr}` : ''}`);
        const rows = data.leaderboard || [];
        clear(body);
        if (rows.length === 0) {
          if (empty) empty.hidden = false;
          setStatus('leaderboardStatus', isHi ? 'अभी कोई प्रयास दर्ज नहीं है।' : 'No attempts recorded yet.');
          return;
        }
        if (empty) empty.hidden = true;
        for (const r of rows) {
          const dt = r.lastTest ? formatDateMedium(r.lastTest, lang) : '—';
          const handleCell = el('td', {}, el('strong', { text: r.handle }));
          if (r.isSelf) {
            handleCell.appendChild(el('span', {
              class: 'badge is-ok',
              style: 'margin-left:6px;',
              text: isHi ? 'आप' : 'You',
            }));
          }
          body.appendChild(el('tr', { class: r.isSelf ? 'is-self-row' : null },
            el('td', { class: 'num', text: String(r.rank) }),
            handleCell,
            el('td', { text: formatClassLabel(r.classId || '', lang) }),
            el('td', { class: 'num', text: Number(r.bestScore || 0).toFixed(2) }),
            el('td', { class: 'num', text: String(r.testsTaken) }),
            el('td', { class: 'num', text: `${Number(r.avgAccuracyPct || 0).toFixed(1)}%` }),
            el('td', { text: dt })
          ));
        }
        setStatus('leaderboardStatus', isHi ? `${rows.length} रैंक किए गए छात्र।` : `${rows.length} ranked ${rows.length === 1 ? 'student' : 'students'}.`, 'ok');
      } catch (err) {
        setStatus('leaderboardStatus', err.message, 'error');
      }
    }
    classSel?.addEventListener('change', async () => { await refreshSubjects(); load(); });
    subjSel?.addEventListener('change', load);
    window.addEventListener('abhyas:auth', load);
    window.addEventListener('abhyas:lang', async () => { await refreshSubjects(); load(); });
    refreshSubjects().then(load);
  }

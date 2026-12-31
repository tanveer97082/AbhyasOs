  // ---------------- Test History & Analytics ----------------
  function initAnalytics() {
    const { api, el, clear, setStatus, hasToken, openAuthModal } = ctx();
    const guestBanner = document.getElementById('anaGuestBanner');
    const kpis = document.getElementById('anaKpis');
    const chBox = document.getElementById('anaChapters');
    const weakBox = document.getElementById('anaWeakAreas');
    const attBox = document.getElementById('anaAttempts');
    const tagBox = document.getElementById('anaTagIntelBody');

    function getLang() {
      return ctx().getLang ? ctx().getLang() : 'en';
    }

    function applyAnalyticsStaticI18n() {
      const isHi = getLang() === 'hi';
      const setText = (id, en, hi) => {
        const node = document.getElementById(id);
        if (node) node.textContent = isHi ? hi : en;
      };
      setText('anaEyebrow', 'Performance Intelligence', 'प्रदर्शन विश्लेषण');
      setText('anaRefreshBtn', 'Refresh Analytics', 'एनालिटिक्स रीफ़्रेश करें');
      setText('anaGateTitle', 'Sign in to unlock personal test analytics', 'व्यक्तिगत टेस्ट एनालिटिक्स देखने के लिए साइन इन करें');
      setText('anaGateDesc', 'Track chapter-wise accuracy, weak topics, and scored CBT history across devices.', 'अध्याय-वार सटीकता, कमज़ोर टॉपिक और CBT इतिहास ट्रैक करें।');
      setText('anaSignInBtn', 'Sign In', 'लॉग इन करें');
      setText('anaGateCbtLink', 'Start CBT Mock', 'CBT मॉक शुरू करें');
      setText('anaChaptersHeading', 'Chapter-Wise Accuracy', 'अध्याय-वार सटीकता');
      setText('anaWeakHeading', 'Weak Areas (< 60% Accuracy)', 'कमज़ोर क्षेत्र (< 60% सटीकता)');
      setText('anaTagIntelHeading', 'Tag & Hierarchy Intelligence', 'टैग व हायरार्की एनालिटिक्स');
      setText('anaAttemptsHeading', 'Past Quiz Attempts', 'पिछले क्विज़ प्रयास');
    }

    function renderEmptyCard(container, msgEn, msgHi, { showSignIn = false, showCbt = true } = {}) {
      if (!container) return;
      const isHi = getLang() === 'hi';
      clear(container);
      const actions = el('div', { class: 'actions', style: 'margin-top:8px;' });
      if (showSignIn) {
        actions.appendChild(el('button', {
          type: 'button',
          class: 'btn btn-primary btn-sm',
          text: isHi ? 'लॉग इन करें' : 'Sign In',
          onclick: () => openAuthModal(),
        }));
      }
      if (showCbt) {
        actions.appendChild(el('a', {
          class: showSignIn ? 'btn btn-ghost btn-sm' : 'btn btn-primary btn-sm',
          href: '/cbt',
          text: isHi ? 'CBT मॉक शुरू करें' : 'Start CBT Mock',
        }));
      }
      container.appendChild(el('div', { class: 'stack' },
        el('p', { class: 'muted', text: isHi ? msgHi : msgEn }),
        actions
      ));
    }

    async function load() {
      const isHi = getLang() === 'hi';
      if (!hasToken()) {
        if (guestBanner) guestBanner.hidden = false;
        clear(kpis);
        setStatus('anaStatus', '', '');
        renderEmptyCard(chBox, 'Sign in to view your chapter-wise accuracy bars.', 'अपने अध्याय-वार सटीकता बार देखने के लिए साइन इन करें।', { showSignIn: false, showCbt: true });
        renderEmptyCard(weakBox, 'Sign in and complete a CBT mock to identify weak topics automatically.', 'कमज़ोर टॉपिक अपने आप पहचानने के लिए साइन इन करें और CBT मॉक दें।', { showSignIn: false, showCbt: true });
        renderEmptyCard(tagBox, 'Sign in and complete a CBT mock to unlock level, PYQ, skill, medium & sub-topic accuracy.', 'स्तर, PYQ, कौशल, माध्यम व सब-टॉपिक एनालिटिक्स देखने के लिए साइन इन करें और CBT मॉक दें।', { showSignIn: false, showCbt: true });
        renderEmptyCard(attBox, 'Sign in to load your submitted quiz history.', 'अपना सबमिट किया गया क्विज़ इतिहास देखने के लिए साइन इन करें।', { showSignIn: false, showCbt: true });
        return;
      }
      if (guestBanner) guestBanner.hidden = true;
      try {
        const data = await api('/api/analytics/history');
        const s = data.summary || {};
        clear(kpis);
        for (const [label, val] of [
          [isHi ? 'पूर्ण टेस्ट' : 'Tests Completed', s.totalTests ?? 0],
          [isHi ? 'औसत सटीकता' : 'Avg Accuracy', `${s.avgAccuracyPct ?? 0}%`],
          [isHi ? 'प्रयास किए गए प्रश्न' : 'Questions Attempted', `${s.totalAttempted ?? ((s.totalCorrect ?? 0) + (s.totalWrong ?? 0))} / ${s.totalQuestions ?? 0}`],
          [isHi ? 'कमज़ोर टॉपिक' : 'Weak Topics', s.weakAreasCount ?? 0],
        ]) {
          kpis.appendChild(el('div', { class: 'card kpi' },
            el('span', { class: 'muted', text: label }),
            el('strong', { text: String(val) })
          ));
        }

        clear(chBox);
        if (!data.chapterBreakdown?.length) {
          renderEmptyCard(chBox, 'No chapter data yet. Take a CBT mock to unlock chapter accuracy.', 'अभी कोई अध्याय डेटा नहीं है। अध्याय सटीकता देखने के लिए CBT मॉक दें।', { showSignIn: false, showCbt: true });
        } else {
          for (const c of data.chapterBreakdown) {
            const pct = Math.max(0, Math.min(100, Number(c.accuracyPct || 0)));
            const fill = el('div', { class: 'progress-fill' + (pct < 60 ? ' is-warn' : '') });
            fill.style.width = `${pct}%`;
            const subjName = formatSubjectLabel(c.subjectId, c.subjectNameEn, c.subjectNameHi, getLang());
            const chTitle = isHi ? (c.chapterHi || c.chapter) : (c.chapter || c.chapterHi);
            chBox.appendChild(el('div', { class: 'progress-row' },
              el('div', { class: 'progress-label' },
                el('span', { text: `${subjName} · ${chTitle}` }),
                el('strong', { text: `${pct}%` })
              ),
              el('div', { class: 'progress-track' }, fill)
            ));
          }
        }

        clear(weakBox);
        if (!data.weakAreas?.length) {
          renderEmptyCard(weakBox, 'No weak areas flagged yet. Attempt a CBT mock to diagnose weak topics.', 'अभी कोई कमज़ोर क्षेत्र नहीं मिला। निदान के लिए CBT मॉक दें।', { showSignIn: false, showCbt: true });
        } else {
          for (const w of data.weakAreas) {
            const subjName = formatSubjectLabel(w.subjectId, w.subjectNameEn, w.subjectNameHi, getLang());
            const topicName = (isHi ? w.topicTitleHi : w.topicTitleEn) || w.topicId;
            const chNum = w.chapterId || (String(w.topicId || '').match(/^[a-z0-9]+-(\d+)/i)?.[1]) || '';
            const cbtHref = `/cbt?class=${encodeURIComponent(w.classId || getActiveClassTrack())}&subject=${encodeURIComponent(w.subjectId)}${chNum ? `&chapter=${encodeURIComponent(chNum)}` : ''}&topicId=${encodeURIComponent(w.topicId)}`;
            weakBox.appendChild(el('div', { class: 'row-item' },
              el('div', {},
                el('strong', { text: `${subjName} · ${topicName}` }),
                el('p', { class: 'muted', text: `${w.correct}/${w.attempted} ${isHi ? 'सही' : 'correct'} (${w.accuracyPct}%)` })
              ),
              el('a', { class: 'btn btn-sm', href: cbtHref, text: isHi ? 'दोहराएँ' : 'Revise' })
            ));
          }
        }

        const reviewModal = document.getElementById('anaReviewModal');
        const reviewTitle = document.getElementById('anaReviewTitle');
        const reviewMeta = document.getElementById('anaReviewMeta');
        const reviewFilters = document.getElementById('anaReviewFilters');
        const reviewBody = document.getElementById('anaReviewBody');
        const closeReviewModal = () => {
          if (!reviewModal || reviewModal.hidden) return;
          reviewModal.hidden = true;
          ctx().deactivateFocusTrap?.(reviewModal);
        };
        if (reviewModal && reviewModal.dataset.bound !== '1') {
          reviewModal.dataset.bound = '1';
          document.getElementById('anaReviewCloseBtn')?.addEventListener('click', closeReviewModal);
          reviewModal.addEventListener('click', (e) => { if (e.target === reviewModal) closeReviewModal(); });
        }

        async function openAttemptReview(attemptRow) {
          if (!reviewModal || !reviewBody) return;
          const langNow = getLang();
          const hiNow = langNow === 'hi';
          const subjLabel = formatSubjectLabel(attemptRow.subject_id, attemptRow.subjectNameEn, attemptRow.subjectNameHi, langNow);
          if (reviewTitle) reviewTitle.textContent = hiNow ? `${subjLabel} · समाधान समीक्षा` : `${subjLabel} · Test Solutions Review`;
          if (reviewMeta) reviewMeta.textContent = `${formatClassLabel(attemptRow.class_id, langNow)} · ${String(attemptRow.tier).toUpperCase()} · ${attemptRow.score}/${attemptRow.max_score} (${attemptRow.accuracy_pct}%)`;
          if (reviewFilters) clear(reviewFilters);
          renderSkeleton(reviewBody, 4);
          reviewModal.hidden = false;
          ctx().activateFocusTrap?.(reviewModal, {
            initialFocus: document.getElementById('anaReviewCloseBtn'),
            onClose: closeReviewModal,
          });
          try {
            const detail = await api(`/api/analytics/attempt?id=${encodeURIComponent(attemptRow.id)}`);
            const items = Array.isArray(detail?.reviewData) ? detail.reviewData : [];
            let activeFilter = 'all';
            const paintItems = () => {
              clear(reviewBody);
              const visible = items.filter((it) => activeFilter === 'all' || it.outcome === activeFilter);
              if (visible.length === 0) {
                reviewBody.appendChild(el('p', { class: 'muted', text: hiNow ? 'इस फ़िल्टर में कोई प्रश्न नहीं।' : 'No questions match this filter.' }));
                return;
              }
              items.forEach((it, idx) => { it._qNo = idx + 1; });
              for (const r of visible) {
                const badgeCls = r.outcome === 'correct' ? 'badge is-ok' : (r.outcome === 'wrong' ? 'badge is-error' : 'badge');
                const outcomeText = r.outcome === 'correct' ? (hiNow ? 'सही' : 'CORRECT')
                  : r.outcome === 'wrong' ? (hiNow ? 'गलत' : 'WRONG')
                  : r.outcome === 'skipped' ? (hiNow ? 'छूटा' : 'SKIPPED')
                  : (hiNow ? 'समीक्षित' : 'SOLUTION');
                const qStem = hiNow ? (r.question || r.questionEn || r.id) : (r.questionEn || r.question || r.id);
                const opts = hiNow
                  ? (Array.isArray(r.options) && r.options.length ? r.options : (r.optionsEn || []))
                  : (Array.isArray(r.optionsEn) && r.optionsEn.length ? r.optionsEn : (r.options || []));
                const qEl = el('strong');
                ctx().renderSafeInline?.(qEl, `Q${r._qNo}. ${qStem}`);
                const card = el('div', { class: 'card mcq-card stack', style: 'gap:6px;' },
                  el('div', { class: 'actions', style: 'justify-content:space-between;' },
                    el('span', { class: badgeCls, text: outcomeText }),
                    r.topicTitleEn || r.topicTitleHi ? el('span', { class: 'muted', style: 'font-size:12px;', text: hiNow ? (r.topicTitleHi || r.topicTitleEn) : (r.topicTitleEn || r.topicTitleHi) }) : null
                  ),
                  qEl
                );
                if (opts.length > 0) {
                  const ul = el('div', { class: 'stack', style: 'gap:4px; margin:4px 0;' });
                  opts.forEach((optText, oIdx) => {
                    const letter = String.fromCharCode(65 + oIdx);
                    const isCor = oIdx === Number(r.correctIndex);
                    const isSel = r.selectedIndex !== null && oIdx === Number(r.selectedIndex);
                    const mark = isCor ? '✓ ' : (isSel ? '✕ ' : '');
                    const style = isCor
                      ? 'padding:6px 10px; border-radius:6px; background:var(--ok-soft, var(--brand-soft)); border:1px solid var(--ok, var(--brand)); font-weight:600;'
                      : (isSel ? 'padding:6px 10px; border-radius:6px; background:var(--danger-soft, rgba(239,68,68,0.12)); border:1px solid var(--danger, #ef4444);'
                        : 'padding:5px 10px; border-radius:6px; background:var(--elev);');
                    const row = el('div', { style });
                    ctx().renderSafeInline?.(row, `${mark}${letter}. ${optText}`);
                    ul.appendChild(row);
                  });
                  card.appendChild(ul);
                } else {
                  const corL = String.fromCharCode(65 + Number(r.correctIndex || 0));
                  const selL = r.selectedIndex !== null && r.selectedIndex !== undefined ? String.fromCharCode(65 + Number(r.selectedIndex)) : '—';
                  card.appendChild(el('p', { class: 'muted', style: 'margin:0;', text: hiNow ? `सही उत्तर: ${corL} · आपका उत्तर: ${selL}` : `Correct: ${corL} · Your answer: ${selL}` }));
                }
                const expTxt = hiNow ? (r.explanation || r.explanationEn || '') : (r.explanationEn || r.explanation || '');
                if (expTxt) {
                  const expEl = el('p', { class: 'muted', style: 'margin:2px 0 0; font-size:13px;' });
                  ctx().renderSafeInline?.(expEl, `${hiNow ? 'व्याख्या: ' : 'Solution: '}${expTxt}`);
                  card.appendChild(expEl);
                }
                reviewBody.appendChild(card);
              }
            };
            if (reviewFilters) {
              for (const [fk, fl] of [['all', hiNow ? 'सभी' : 'All'], ['correct', hiNow ? 'सही' : 'Correct'], ['wrong', hiNow ? 'गलत' : 'Wrong'], ['skipped', hiNow ? 'छूटे' : 'Skipped']]) {
                const cnt = fk === 'all' ? items.length : items.filter((it) => it.outcome === fk).length;
                if (fk !== 'all' && cnt === 0) continue;
                const btn = el('button', {
                  type: 'button',
                  class: `btn btn-sm ${activeFilter === fk ? 'btn-primary' : 'btn-ghost'}`,
                  text: `${fl} (${cnt})`,
                  onclick: () => {
                    activeFilter = fk;
                    Array.from(reviewFilters.querySelectorAll('button')).forEach((b) => {
                      b.className = `btn btn-sm ${b === btn ? 'btn-primary' : 'btn-ghost'}`;
                    });
                    paintItems();
                  },
                });
                reviewFilters.appendChild(btn);
              }
            }
            paintItems();
          } catch (err) {
            clear(reviewBody);
            reviewBody.appendChild(el('p', { class: 'muted', text: err.message || 'Unable to load test review.' }));
          }
        }

        if (tagBox) {
          clear(tagBox);
          const ta = data.tagAnalytics || {};
          const groups = [
            [isHi ? 'स्तर-वार सटीकता (L1–L4)' : 'Level-Wise Accuracy (L1–L4)', ta.byLevel || []],
            [isHi ? 'PYQ बनाम अभ्यास' : 'PYQ vs Practice', ta.byPyq || []],
            [isHi ? 'प्रश्न उप-प्रकार' : 'Question Subtype', ta.bySubtype || []],
            [isHi ? 'कौशल / Bloom स्तर' : 'Skill / Bloom Mastery', ta.bySkill || []],
            [isHi ? 'माध्यम व परीक्षा मिलान' : 'Medium & Exam Alignment', [...(ta.byMedium || []), ...(ta.byExamAligned || [])]],
            [isHi ? 'टॉपिक / सब-टॉपिक / सुपर सब-टॉपिक' : 'Topic / Sub-Topic / Super Sub-Topic', [...(ta.byTopic || []), ...(ta.bySubTopic || []), ...(ta.bySuperSubTopic || [])]],
          ];
          const hasAny = groups.some(([, rows]) => Array.isArray(rows) && rows.length > 0);
          if (!hasAny) {
            renderEmptyCard(tagBox, 'Complete a CBT mock to unlock level, PYQ, skill, medium & sub-topic mastery bars.', 'स्तर, PYQ, कौशल, माध्यम व सब-टॉपिक मास्टरी देखने के लिए CBT मॉक दें।', { showSignIn: false, showCbt: true });
          } else {
            for (const [heading, rows] of groups) {
              if (!rows.length) continue;
              const panel = el('div', { class: 'stack', style: 'gap:8px; padding:12px; border:1px solid var(--border); border-radius:10px; background:var(--surface, transparent);' },
                el('strong', { style: 'font-size:13px;', text: heading })
              );
              for (const r of rows) {
                const pct = Math.max(0, Math.min(100, Number(r.accuracyPct || 0)));
                const fill = el('div', { class: 'progress-fill' + (pct < 60 ? ' is-warn' : '') });
                fill.style.width = `${pct}%`;
                panel.appendChild(el('div', { class: 'progress-row' },
                  el('div', { class: 'progress-label' },
                    el('span', { text: `${r.label} (${r.correct}/${r.attempted || r.total})` }),
                    el('strong', { text: `${pct}%` })
                  ),
                  el('div', { class: 'progress-track' }, fill)
                ));
              }
              tagBox.appendChild(panel);
            }
          }
        }

        clear(attBox);
        if (!data.attempts?.length) {
          renderEmptyCard(attBox, 'No completed CBT attempts yet. Launch your first timed mock now.', 'अभी कोई पूर्ण CBT प्रयास नहीं है। अभी अपना पहला मॉक टेस्ट शुरू करें।', { showSignIn: false, showCbt: true });
        } else {
          const tbody = el('tbody');
          for (const a of data.attempts) {
            const subjName = formatSubjectLabel(a.subject_id, a.subjectNameEn, a.subjectNameHi, getLang());
            const trRow = el('tr', {
              class: 'is-clickable',
              tabindex: '0',
              title: isHi ? 'समाधान देखने के लिए क्लिक करें' : 'Click to review test solutions',
              onclick: () => openAttemptReview(a),
              onkeydown: (e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  openAttemptReview(a);
                }
              },
            },
              el('td', { text: `${subjName} (${formatClassLabel(a.class_id, getLang())})` }),
              el('td', { text: String(a.tier).toUpperCase() }),
              el('td', { text: `${a.score} / ${a.max_score}` }),
              el('td', { text: `${a.accuracy_pct}%` }),
              el('td', { text: a.submitted_at ? formatDateMedium(a.submitted_at, getLang()) : '' }),
              el('td', {}, el('button', {
                type: 'button',
                class: 'btn btn-sm btn-ghost',
                text: isHi ? 'समीक्षा' : 'Review',
                onclick: (e) => {
                  e.stopPropagation();
                  openAttemptReview(a);
                },
              }))
            );
            tbody.appendChild(trRow);
          }
          attBox.appendChild(el('div', { class: 'table-wrap' },
            el('table', {},
              el('thead', {}, el('tr', {},
                el('th', { text: isHi ? 'विषय' : 'Subject' }),
                el('th', { text: isHi ? 'स्तर' : 'Tier' }),
                el('th', { text: isHi ? 'स्कोर' : 'Score' }),
                el('th', { text: isHi ? 'सटीकता' : 'Accuracy' }),
                el('th', { text: isHi ? 'सबमिट तिथि' : 'Submitted' }),
                el('th', { text: isHi ? 'समाधान' : 'Solutions' })
              )),
              tbody
            )
          ));
        }
        setStatus('anaStatus', isHi ? 'एनालिटिक्स अपडेट हो गया।' : 'Analytics updated.', 'ok');
      } catch (err) {
        setStatus('anaStatus', err.message, 'error');
      }
    }

    document.getElementById('anaSignInBtn')?.addEventListener('click', openAuthModal);
    document.getElementById('anaRefreshBtn')?.addEventListener('click', load);
    window.addEventListener('abhyas:auth', load);
    window.addEventListener('abhyas:lang', () => {
      applyAnalyticsStaticI18n();
      load();
    });
    applyAnalyticsStaticI18n();
    load();
  }

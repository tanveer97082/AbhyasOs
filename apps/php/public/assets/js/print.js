/* AbhyasOS Print Studio helpers.
   Print layout is driven by @media print in app.css. This module exposes
   AbhyasPrint.print(), AbhyasPrint.initPrintStudio() for /print, wires
   [data-print="true"] triggers, and boots the portal. */
(() => {
  'use strict';

  function ctx() {
    return window.AbhyasApp || {};
  }

  function applyPageOrientation(orientation) {
    let styleEl = document.getElementById('abhyasPrintPageStyle');
    if (!styleEl) {
      styleEl = document.createElement('style');
      styleEl.id = 'abhyasPrintPageStyle';
      document.head.appendChild(styleEl);
    }
    const mode = orientation === 'landscape' ? 'landscape' : 'portrait';
    styleEl.textContent = `@media print { @page { size: A4 ${mode}; margin: 14mm; } }`;
  }

  function initPrintStudio() {
    const form = document.getElementById('printStudioForm');
    const clsSel = document.getElementById('printClass');
    const subjSel = document.getElementById('printSubject');
    const scopeSel = document.getElementById('printScope');
    const chSel = document.getElementById('printChapter');
    const chText = document.getElementById('printChaptersText');
    const chkTheory = document.getElementById('chkPrintTheory');
    const chkTables = document.getElementById('chkPrintTables');
    const chkDiagrams = document.getElementById('chkPrintDiagrams');
    const chkSubj = document.getElementById('chkPrintSubjective');
    const chkMcqs = document.getElementById('chkPrintMcqs');
    const chkAnsKey = document.getElementById('chkPrintAnswerKey');
    const orientSel = document.getElementById('printOrientation');
    const colSel = document.getElementById('printColumns');
    const inkSel = document.getElementById('printInk');
    const buildBtn = document.getElementById('printBuildBtn');
    const execBtn = document.getElementById('printExecuteBtn');
    const preview = document.getElementById('printPreview');
    if (!form || !preview) return;

    const { api, el, clear, setStatus, sanitizeHtmlToFragment, renderSafeInline, renderMathInContainer, ensureKatexLoaded, ensureUrduFontLoaded, getLang } = ctx();
    let cachedSubjects = [];
    let hasBuiltPreview = false;
    let lastBuiltLang = '';
    let subjectsAbort = null;
    let buildAbort = null;

    function isHiLang() {
      return typeof getLang === 'function' ? getLang() === 'hi' : document.documentElement.lang === 'hi';
    }

    function applyLayoutClasses() {
      const ink = inkSel?.value || 'color';
      const cols = colSel?.value || '1';
      const orient = orientSel?.value || 'portrait';
      document.body.classList.toggle('print-bw', ink === 'bw' || ink === 'grayscale');
      document.body.classList.toggle('print-2col', cols === '2' || cols === '2col');
      applyPageOrientation(orient);
    }

    function refreshChapters() {
      if (!chSel) return;
      const subjObj = cachedSubjects.find((s) => s.i === subjSel?.value);
      const chapters = Array.isArray(subjObj?.c) ? subjObj.c : [];
      const isHi = isHiLang();
      const prev = chSel.value || '1';
      clear(chSel);
      if (chapters.length === 0) {
        chSel.appendChild(el('option', { value: '1', text: 'Chapter 1' }));
        return;
      }
      for (const ch of chapters) {
        if (!ch || typeof ch !== 'object') continue;
        const lbl = isHi ? (ch.h || ch.e) : (ch.e || ch.h);
        chSel.appendChild(el('option', { value: String(ch.i), text: `Ch ${ch.i}: ${lbl || ''}` }));
      }
      if (Array.from(chSel.options).some((o) => o.value === String(prev))) {
        chSel.value = String(prev);
      }
    }

    async function refreshSubjects() {
      if (!clsSel || !subjSel || typeof api !== 'function') return;
      if (subjectsAbort) subjectsAbort.abort();
      subjectsAbort = new AbortController();
      const isHi = isHiLang();
      try {
        const res = await api(`/api/subjects?class=${encodeURIComponent(clsSel.value)}&compact=1&withChapters=1`, { signal: subjectsAbort.signal });
        cachedSubjects = res.subjects || [];
        if (cachedSubjects.length > 0) {
          const prev = subjSel.value;
          clear(subjSel);
          for (const s of cachedSubjects) {
            const label = isHi ? `${s.h || s.e} (${s.e || s.i})` : `${s.e || s.h}`;
            subjSel.appendChild(el('option', { value: s.i, text: label }));
          }
          if (prev && Array.from(subjSel.options).some((o) => o.value === prev)) {
            subjSel.value = prev;
          }
        }
        ensureUrduFontLoaded?.(subjSel.value);
      } catch (err) {
        // keep existing options, but surface the failure so it isn't silent
        console.error('[print] Failed to load subjects:', err);
        setStatus?.('Subjects could not be loaded — showing previously cached options.', 'error');
      }
      refreshChapters();
    }

    function parseSelectedChapterIds() {
      const scope = scopeSel?.value || 'single';
      const subjObj = cachedSubjects.find((s) => s.i === subjSel?.value);
      const allChIds = Array.isArray(subjObj?.c)
        ? subjObj.c.map((c) => Number(c.i)).filter((n) => n >= 1 && n <= 200)
        : [Number(chSel?.value || 1)];

      if (scope === 'full' || scope === 'all') {
        return allChIds.slice(0, 20);
      }
      if (scope !== 'single' && chText && chText.value.trim()) {
        const ids = new Set();
        for (const token of chText.value.split(',')) {
          const part = token.trim();
          const rangeMatch = part.match(/^(\d+)\s*-\s*(\d+)$/);
          if (rangeMatch) {
            const start = Math.max(1, Number(rangeMatch[1]));
            const end = Math.min(200, Number(rangeMatch[2]));
            for (let n = Math.min(start, end); n <= Math.max(start, end); n++) ids.add(n);
          } else {
            const num = Number(part);
            if (num >= 1 && num <= 200) ids.add(num);
          }
        }
        if (ids.size > 0) return Array.from(ids).slice(0, 20);
      }
      return [Math.max(1, Number(chSel?.value || 1))];
    }

    function renderChapterTable(tbl, fallbackTitle) {
      if (!tbl || !Array.isArray(tbl.headers) || tbl.headers.length === 0) return null;
      const ths = tbl.headers.map((h) => {
        const th = el('th');
        renderSafeInline(th, h);
        return th;
      });
      const trs = (tbl.rows || []).map((r) =>
        el('tr', {}, ...(Array.isArray(r) ? r : []).map((c) => {
          const td = el('td');
          renderSafeInline(td, c);
          return td;
        }))
      );
      return el('div', { class: 'table-item stack' },
        el('h4', { text: tbl.title || fallbackTitle }),
        el('div', { class: 'table-scroll-wrap' },
          el('table', {},
            el('thead', {}, el('tr', {}, ...ths)),
            el('tbody', {}, ...trs)
          )
        )
      );
    }

    async function fetchChaptersWithConcurrency(chIds, clsVal, subjVal, reqLang, signal, limit = 3) {
      const results = new Array(chIds.length);
      let cursor = 0;
      const workerCount = Math.min(limit, chIds.length);
      async function worker() {
        while (cursor < chIds.length) {
          const idx = cursor++;
          const cid = chIds[idx];
          results[idx] = await api(
            `/api/chapter?class=${encodeURIComponent(clsVal)}&subject=${encodeURIComponent(subjVal)}&id=${encodeURIComponent(cid)}&lang=${encodeURIComponent(reqLang)}`,
            { signal }
          );
        }
      }
      await Promise.all(Array.from({ length: workerCount }, () => worker()));
      return results;
    }

    function nextFrame() {
      return new Promise((resolve) => requestAnimationFrame(resolve));
    }

    async function buildPreview() {
      if (buildAbort) buildAbort.abort();
      buildAbort = new AbortController();
      const { signal } = buildAbort;

      const isHi = isHiLang();
      const reqLang = isHi ? 'hi' : 'en';
      const clsVal = clsSel?.value || 'class12';
      const subjVal = subjSel?.value || 'physics';
      const chIds = parseSelectedChapterIds();
      const showTheory = chkTheory ? chkTheory.checked : true;
      const showTables = chkTables ? chkTables.checked : true;
      const showDiagrams = chkDiagrams ? chkDiagrams.checked : true;
      const showSubj = chkSubj ? chkSubj.checked : true;
      const showMcqs = chkMcqs ? chkMcqs.checked : true;
      const showAnswerKey = chkAnsKey ? chkAnsKey.checked : true;

      ensureUrduFontLoaded?.(subjVal);
      applyLayoutClasses();
      clear(preview);
      setStatus('printStatus', isHi ? 'प्रिंट शीट तैयार हो रही है...' : 'Building printable sheet...');

      try {
        const payloads = await fetchChaptersWithConcurrency(chIds, clsVal, subjVal, reqLang, signal, 3);
        if (signal.aborted) return;

        const subjLabel = subjSel?.options[subjSel.selectedIndex]?.textContent || subjVal;
        const headerCard = el('div', { class: 'card stack' },
          el('div', { class: 'actions', style: 'justify-content:space-between;' },
            el('span', { class: 'badge', text: `AbhyasOS Print Studio · ${clsVal.toUpperCase()}` }),
            el('span', { class: 'muted', text: `${subjLabel} · Ch ${chIds.join(', ')}` })
          ),
          el('h2', { style: 'margin:0;', text: `${subjLabel} — ${isHi ? 'प्रिंट अध्ययन पैक' : 'Study & Practice Sheet'}` })
        );
        preview.appendChild(headerCard);

        const colsWrap = el('div', { class: 'print-columns-wrap stack' });
        preview.appendChild(colsWrap);

        for (let pIdx = 0; pIdx < payloads.length; pIdx++) {
          if (signal.aborted) return;
          const payload = payloads[pIdx];
          const ch = payload.chapter || {};
          const isUrdu = /^urdu/i.test(payload.subjectId || subjVal);
          if (isUrdu) ensureUrduFontLoaded?.(payload.subjectId || subjVal);
          const chTitle = isHi ? (ch.titleHindi || ch.titleEnglish) : (ch.titleEnglish || ch.titleHindi);
          const chSec = el('section', {
            class: `card stack${pIdx > 0 ? ' print-page-break' : ''}${isUrdu ? ' rtl-urdu urdu-text' : ''}`,
            dir: isUrdu ? 'rtl' : null,
          });

          chSec.appendChild(el('div', { class: 'section-head' },
            el('h2', { text: `Ch ${payload.chapterId}: ${chTitle || ''}` }),
            ch.bsebMarksRange ? el('span', { class: 'badge', text: ch.bsebMarksRange }) : null
          ));

          if (showTheory) {
            const notesHtml = isHi ? (ch.fullNotesHtml || ch.fullNotesHtmlEn || '') : (ch.fullNotesHtmlEn || ch.fullNotesHtml || '');
            if (notesHtml) {
              const prose = el('div', { class: 'notes-prose' });
              prose.appendChild(sanitizeHtmlToFragment(notesHtml));
              chSec.appendChild(prose);
            } else {
              const ov = isHi ? (ch.overview || ch.overviewEn || '') : (ch.overviewEn || ch.overview || '');
              if (ov) {
                const ovEl = el('p');
                renderSafeInline(ovEl, ov);
                chSec.appendChild(ovEl);
              }
              const groups = (isHi ? (ch.keyPointGroups || ch.keyPointGroupsEn) : (ch.keyPointGroupsEn || ch.keyPointGroups)) || [];
              for (const g of groups) {
                const ul = el('ul', { class: 'point-list' });
                for (const pt of (g.points || [])) {
                  const li = el('li');
                  renderSafeInline(li, pt);
                  ul.appendChild(li);
                }
                chSec.appendChild(el('div', { class: 'def-item stack' },
                  el('strong', { text: g.heading || (isHi ? 'मुख्य बिंदु' : 'Key Points') }),
                  ul
                ));
              }
            }
            const facts = (isHi ? (ch.importantFacts || ch.importantFactsEn) : (ch.importantFactsEn || ch.importantFacts)) || [];
            if (facts.length > 0) {
              const ul = el('ul', { class: 'point-list' });
              for (const f of facts) {
                const li = el('li');
                renderSafeInline(li, f);
                ul.appendChild(li);
              }
              chSec.appendChild(el('div', { class: 'vvi-box stack' },
                el('div', { class: 'ncert-intext-head', text: isHi ? 'परीक्षा-उपयोगी तथ्य' : 'Important Exam Facts' }),
                ul
              ));
            }
          }

          if (showTables) {
            const t1 = renderChapterTable(isHi ? (ch.table || ch.tableEn) : (ch.tableEn || ch.table), isHi ? 'मुख्य तालिका' : 'Summary Table');
            const t2 = renderChapterTable(isHi ? (ch.secondaryTable || ch.secondaryTableEn) : (ch.secondaryTableEn || ch.secondaryTable), isHi ? 'द्वितीयक तालिका' : 'Secondary Table');
            if (t1) chSec.appendChild(t1);
            if (t2) chSec.appendChild(t2);
          }

          if (showDiagrams && ch.diagram && ch.diagram.svgMarkup) {
            chSec.appendChild(el('div', { class: 'diagram-wrap' },
              ch.diagram.title ? el('h4', { text: ch.diagram.title }) : null,
              sanitizeHtmlToFragment(ch.diagram.svgMarkup),
              ch.diagram.caption ? el('p', { class: 'muted', text: ch.diagram.caption }) : null
            ));
          }

          if (showSubj) {
            const shorts = Array.isArray(ch.shortQuestions) ? ch.shortQuestions : [];
            const longs = Array.isArray(ch.longQuestions) ? ch.longQuestions : [];
            if (shorts.length > 0 || longs.length > 0) {
              chSec.appendChild(el('h3', { text: isHi ? 'वर्णनात्मक प्रश्न (लघु व दीर्घ)' : 'Subjective Questions (Short & Long)' }));
              for (const q of [...shorts, ...longs]) {
                const qText = isHi ? (q.question || q.questionEn) : (q.questionEn || q.question);
                const pts = isHi ? (q.answerPoints || q.answerPointsEn || []) : (q.answerPointsEn || q.answerPoints || []);
                const qWrap = el('div', { class: 'subjective-card card stack' });
                const qStrong = el('strong');
                renderSafeInline(qStrong, `[${q.marks || 2}M] ${qText || ''}`);
                qWrap.appendChild(qStrong);
                if (showAnswerKey && pts.length > 0) {
                  const ul = el('ul', { class: 'point-list' });
                  for (const pt of pts) {
                    const li = el('li');
                    renderSafeInline(li, pt);
                    ul.appendChild(li);
                  }
                  qWrap.appendChild(el('div', { class: 'subjective-answer' }, ul));
                }
                chSec.appendChild(qWrap);
              }
            }
          }

          if (showMcqs) {
            const mcqs = Array.isArray(ch.mcqs) ? ch.mcqs : [];
            if (mcqs.length > 0) {
              chSec.appendChild(el('h3', { text: `${isHi ? 'बहुविकल्पी प्रश्न' : 'Practice MCQs'} (${mcqs.length})` }));
              const keyItems = [];
              mcqs.forEach((m, idx) => {
                const qText = isHi ? (m.question || m.questionEn) : (m.questionEn || m.question);
                const opts = (isHi ? (m.options || m.optionsEn) : (m.optionsEn || m.options)) || [];
                const qCard = el('div', { class: 'mcq-card card stack' });
                const qStrong = el('strong');
                renderSafeInline(qStrong, `Q${idx + 1}. ${qText || ''}`);
                qCard.appendChild(qStrong);
                const optList = el('div', { class: 'muted', style: 'font-size:13px;' });
                const formattedOpts = opts.map((o, oi) => `(${String.fromCharCode(65 + oi)}) ${o}`).join('   ');
                renderSafeInline(optList, formattedOpts);
                qCard.appendChild(optList);
                if (showAnswerKey) {
                  const ansChar = String.fromCharCode(65 + Number(m.correctIndex || 0));
                  keyItems.push(`Q${idx + 1}: ${ansChar}`);
                }
                chSec.appendChild(qCard);
              });
              if (showAnswerKey && keyItems.length > 0) {
                chSec.appendChild(el('div', { class: 'vvi-box stack' },
                  el('strong', { text: isHi ? 'उत्तर कुंजी (Answer Key)' : 'Answer Key' }),
                  el('p', { class: 'muted', style: 'margin:0;', text: keyItems.join(' · ') })
                ));
              }
            }
          }

          colsWrap.appendChild(chSec);
          await renderMathInContainer(chSec);
          if (pIdx < payloads.length - 1) {
            await nextFrame();
          }
        }

        await ensureKatexLoaded?.(preview);
        hasBuiltPreview = true;
        lastBuiltLang = reqLang;
        if (execBtn) execBtn.disabled = false;
        setStatus('printStatus', isHi ? `${payloads.length} अध्याय प्रिंट प्रीव्यू तैयार है।` : `Built print preview for ${payloads.length} chapter(s).`, 'ok');
      } catch (err) {
        if (err && err.name === 'AbortError') return;
        setStatus('printStatus', err.message, 'error');
      }
    }

    function syncScopeInput() {
      if (chText && scopeSel) {
        chText.disabled = scopeSel.value === 'single' || scopeSel.value === 'full' || scopeSel.value === 'all';
      }
    }

    clsSel?.addEventListener('change', refreshSubjects);
    subjSel?.addEventListener('change', refreshChapters);
    scopeSel?.addEventListener('change', syncScopeInput);
    orientSel?.addEventListener('change', applyLayoutClasses);
    colSel?.addEventListener('change', applyLayoutClasses);
    inkSel?.addEventListener('change', applyLayoutClasses);

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      buildPreview();
    });
    buildBtn?.addEventListener('click', (e) => {
      e.preventDefault();
      buildPreview();
    });
    execBtn?.addEventListener('click', async () => {
      applyLayoutClasses();
      if (!hasBuiltPreview) await buildPreview();
      window.print();
    });

    window.addEventListener('abhyas:lang', async () => {
      await refreshSubjects();
      const curLang = isHiLang() ? 'hi' : 'en';
      if (hasBuiltPreview && lastBuiltLang !== curLang) {
        await buildPreview();
      }
    });
    syncScopeInput();
    applyLayoutClasses();
    refreshSubjects();
  }

  document.addEventListener('DOMContentLoaded', () => {
    const scopeSel = document.getElementById('printScope');
    const chText = document.getElementById('printChaptersText');
    if (chText && scopeSel) {
      chText.disabled = scopeSel.value === 'single' || scopeSel.value === 'full' || scopeSel.value === 'all';
    }
  });

  window.AbhyasPrint = {
    print: () => { window.print(); },
    initPrintStudio,
  };

  // Auto-wire any element with data-print="true" to print the page on click.
  document.querySelectorAll('[data-print="true"]').forEach((node) => {
    node.addEventListener('click', (e) => {
      e.preventDefault();
      window.print();
    });
  });
})();

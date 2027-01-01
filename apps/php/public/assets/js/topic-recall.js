/**
 * topic-recall.js — Universal Class 11–12 PCM/PCB Topic Fast Recall & Active Revision UI
 * Powered by GET /api/notes/topic-recall (BSEB · CBSE · NEET · JEE deduped Universal Questions).
 * Zero dependencies, calm neutral monochrome theme with #10b981 accent.
 */
(() => {
  'use strict';

  const API_BASE = '/api/notes/topic-recall';
  const LEVEL_LIST = [
    ['ALL', 'All Levels'],
    ['L1', 'L1 Easy'],
    ['L2', 'L2 Board'],
    ['L3', 'L3 HOTS'],
    ['L4', 'L4 Entrance'],
  ];

  function esc(s) {
    return String(s ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function injectStyles() {
    if (document.getElementById('trRecallStyles')) return;
    const st = document.createElement('style');
    st.id = 'trRecallStyles';
    st.textContent = `
      .tr-card{background:var(--surface,#0f1419);border:1px solid rgba(148,163,184,.22);border-radius:14px;padding:14px;color:var(--ink,#e5e7eb);margin-top:14px;}
      .tr-head{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-bottom:10px;}
      .tr-title{font-size:14.5px;font-weight:700;margin:0;display:flex;align-items:center;gap:8px;}
      .tr-sub{font-size:12px;color:#94a3b8;margin:2px 0 0;}
      .tr-board-seg{display:inline-flex;gap:4px;background:rgba(148,163,184,.1);padding:3px;border-radius:9px;}
      .tr-seg-btn{border:0;background:transparent;color:#cbd5e1;font-size:11.5px;font-weight:600;padding:5px 9px;border-radius:7px;cursor:pointer;}
      .tr-seg-btn.is-active{background:#10b981;color:#052e1e;}
      .tr-tree{display:flex;flex-direction:column;gap:8px;max-height:360px;overflow-y:auto;padding-right:2px;}
      .tr-topic{border:1px solid rgba(148,163,184,.18);border-radius:10px;padding:9px 11px;background:rgba(148,163,184,.03);}
      .tr-topic-row{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;}
      .tr-topic-name{font-size:12.5px;font-weight:600;color:var(--ink,#f1f5f9);}
      .tr-topic-code{font-family:monospace;font-size:11px;color:#10b981;margin-right:6px;}
      .tr-badges{display:flex;gap:4px;flex-wrap:wrap;align-items:center;}
      .tr-pill{font-size:10.5px;padding:2px 6px;border-radius:999px;border:1px solid rgba(148,163,184,.25);color:#cbd5e1;background:transparent;white-space:nowrap;}
      .tr-pill.is-pyq{border-color:rgba(16,185,129,.45);color:#10b981;}
      .tr-go-btn{border:1px solid #10b981;background:transparent;color:#10b981;font-size:11px;font-weight:600;padding:4px 9px;border-radius:7px;cursor:pointer;}
      .tr-go-btn:hover{background:#10b981;color:#052e1e;}
      .tr-subs{margin-top:6px;padding-left:12px;border-left:1px dashed rgba(148,163,184,.25);display:flex;flex-direction:column;gap:5px;}
      .tr-sub-row{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;font-size:11.5px;color:#cbd5e1;}
      .tr-modal-bg{position:fixed;inset:0;z-index:9999;background:rgba(2,6,23,.82);backdrop-filter:blur(4px);display:flex;align-items:center;justify-content:center;padding:12px;}
      .tr-modal{width:min(760px,100%);max-height:90vh;display:flex;flex-direction:column;background:#0b1117;border:1px solid rgba(148,163,184,.25);border-radius:16px;color:#f1f5f9;overflow:hidden;}
      .tr-m-head{padding:12px 16px;border-bottom:1px solid rgba(148,163,184,.18);display:flex;align-items:center;justify-content:space-between;gap:10px;}
      .tr-m-bar{padding:9px 16px;border-bottom:1px solid rgba(148,163,184,.14);display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;}
      .tr-m-body{padding:14px 16px;overflow-y:auto;display:flex;flex-direction:column;gap:12px;}
      .tr-qcard{border:1px solid rgba(148,163,184,.2);border-radius:12px;padding:12px;background:rgba(148,163,184,.04);}
      .tr-qmeta{display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin-bottom:8px;font-size:11px;}
      .tr-qid{font-family:monospace;font-size:10.5px;color:#94a3b8;}
      .tr-qstem{font-size:13.5px;line-height:1.5;font-weight:600;margin-bottom:10px;}
      .tr-opts{display:grid;gap:6px;}
      .tr-opt{text-align:left;border:1px solid rgba(148,163,184,.24);background:transparent;color:#e2e8f0;padding:8px 10px;border-radius:8px;font-size:12.5px;cursor:pointer;}
      .tr-opt:hover{border-color:#10b981;}
      .tr-opt.is-ok{border-color:#10b981;background:rgba(16,185,129,.16);color:#ecfdf5;font-weight:600;}
      .tr-opt.is-bad{border-color:#ef4444;background:rgba(239,68,68,.14);color:#fee2e2;}
      .tr-exp{margin-top:9px;padding:8px 10px;border-left:2px solid #10b981;background:rgba(16,185,129,.07);font-size:12px;color:#d1fae5;border-radius:0 8px 8px 0;}
      .tr-close{border:1px solid rgba(148,163,184,.28);background:transparent;color:#e2e8f0;border-radius:8px;padding:4px 9px;cursor:pointer;font-size:13px;}
      .tr-score{font-size:12px;font-weight:700;color:#10b981;}
    `;
    document.head.appendChild(st);
  }

  function parseSelectionFromPhp() {
    const clsRaw = document.getElementById('notesClass')?.value || 'class12';
    const subRaw = document.getElementById('notesSubject')?.value || '';
    const chRaw = document.getElementById('notesChapter')?.value || '1';
    const tierRaw = (document.getElementById('notesTier')?.value || '').toLowerCase();

    const clsNum = Number(String(clsRaw).replace(/\D+/g, '')) || 12;
    let board = /cb|cbse/i.test(clsRaw) || /cb/i.test(subRaw) ? 'CBSE' : 'BSEB';
    if (tierRaw === 'neet') board = 'NEET';
    else if (tierRaw === 'jee') board = 'JEE';

    const subject = String(subRaw || '')
      .toLowerCase()
      .replace(/(bseb|cb)?\d+$/i, '')
      .trim();
    const chapter = Number(chRaw) || 1;
    return { clsNum, subject, chapter, board };
  }

  function isSupported(clsNum, subject) {
    return (clsNum === 11 || clsNum === 12) && ['physics', 'chemistry', 'mathematics', 'biology'].includes(subject);
  }

  function openRecallModal(ctx, initialTopicCode, initialTopicTitle) {
    injectStyles();
    document.getElementById('trRecallModalBg')?.remove();

    const lastFocusedEl = document.activeElement;

    const state = {
      board: ctx.board || 'BSEB',
      topicCode: initialTopicCode || '',
      topicTitle: initialTopicTitle || '',
      level: 'ALL',
      pyqOnly: false,
      lang: 'bi',
      correct: 0,
      wrong: 0,
      answered: {},
      questions: [],
      topics: [],
      loading: true,
      chapterMeta: null,
    };

    const bg = document.createElement('div');
    bg.id = 'trRecallModalBg';
    bg.className = 'tr-modal-bg';
    const closeModal = () => {
      bg.remove();
      if (lastFocusedEl && typeof lastFocusedEl.focus === 'function') {
        lastFocusedEl.focus();
      }
    };
    bg.onclick = (e) => { if (e.target === bg) closeModal(); };
    bg.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeModal(); });

    const modal = document.createElement('div');
    modal.className = 'tr-modal';
    bg.appendChild(modal);
    document.body.appendChild(bg);

    async function fetchData() {
      state.loading = true;
      render();
      const params = new URLSearchParams({
        class: String(ctx.clsNum),
        subject: ctx.subject,
        chapter: String(ctx.chapter),
        board: state.board,
        level: state.level,
        limit: '30',
      });
      if (state.topicCode) params.set('topicCode', state.topicCode);
      if (state.pyqOnly) params.set('pyq', '1');
      if (ctx.universalChapterId) params.set('universalChapterId', ctx.universalChapterId);

      const FETCH_TIMEOUT_MS = 15000;
      const FETCH_RETRY_MAX_ATTEMPTS = 3;
      const FETCH_RETRY_BASE_MS = 800;

      const fetchWithTimeout = async (url) => {
        let lastErr = null;
        for (let attempt = 1; attempt <= FETCH_RETRY_MAX_ATTEMPTS; attempt++) {
          const controller = new AbortController();
          const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
          try {
            const res = await fetch(url, { signal: controller.signal });
            const data = await res.json();
            if (!data.ok) throw new Error(data.error || 'Could not load recall data');
            return data;
          } catch (err) {
            lastErr = err;
            if (
              attempt < FETCH_RETRY_MAX_ATTEMPTS
              && (err.name === 'AbortError' || /Failed to fetch/.test(err.message) || !navigator.onLine)
            ) {
              await new Promise((r) => setTimeout(r, FETCH_RETRY_BASE_MS * Math.pow(2, attempt - 1)));
              continue;
            }
            throw err;
          } finally {
            clearTimeout(timer);
          }
        }
        throw lastErr;
      };

      try {
        let data = await fetchWithTimeout(`${API_BASE}?${params.toString()}`);
        state.chapterMeta = data;
        state.topics = Array.isArray(data.topics) ? data.topics : [];
        if (!state.topicCode && state.topics.length) {
          state.topicCode = state.topics[0].code;
          state.topicTitle = state.topics[0].titleEn || state.topics[0].title;
          params.set('topicCode', state.topicCode);
          // Refetch once for the auto-selected topic instead of recursively
          // re-invoking fetchData().
          data = await fetchWithTimeout(`${API_BASE}?${params.toString()}`);
        }
        state.questions = Array.isArray(data.questions) ? data.questions : [];
      } catch (err) {
        state.error = err.message || 'Load failed';
        state.questions = [];
      }
      state.loading = false;
      render();
    }

    function render() {
      const done = state.correct + state.wrong;
      const acc = done ? Math.round((state.correct / done) * 100) : 0;
      const showEn = state.lang === 'en';
      const showHi = state.lang === 'hi';

      const bodyHtml = state.loading
        ? `<div class="tr-sub" style="padding:20px;text-align:center;">Loading active recall questions…</div>`
        : state.error
        ? `<div class="tr-sub" style="padding:16px;color:#fca5a5;">${esc(state.error)}</div>`
        : state.questions.length === 0
        ? `<div class="tr-sub" style="padding:20px;text-align:center;">No questions match this topic/level filter. Try "All Levels" or turn off "PYQ Only".</div>`
        : state.questions.map((q, idx) => {
            const qid = String(q.id || idx);
            const ansIdx = Number(q.correctIndex ?? -1);
            const picked = state.answered[qid];
            const stem = showEn
              ? (q.questionEn || q.question || '')
              : showHi
              ? (q.question || q.questionEn || '')
              : [q.question, q.questionEn && q.questionEn !== q.question ? q.questionEn : ''].filter(Boolean).join(' / ');
            const opts = showEn
              ? (q.optionsEn?.length ? q.optionsEn : q.options || [])
              : (q.options?.length ? q.options : q.optionsEn || []);
            const isMcq = Array.isArray(opts) && opts.length >= 2 && ansIdx >= 0;
            const lv = q.idMeta?.level || 'L2';
            const yrs = Array.isArray(q.boardPyqYears) && q.boardPyqYears.length
              ? `${state.board} ${q.boardPyqYears.join(', ')}`
              : (q.pyq?.years?.length ? q.pyq.years.join(', ') : '');
            const exp = showEn ? (q.explanationEn || q.explanation || '') : (q.explanation || q.explanationEn || '');
            const ansPts = showEn ? (q.answerPointsEn || q.answerPoints || []) : (q.answerPoints || q.answerPointsEn || []);

            return `
              <div class="tr-qcard" data-qid="${esc(qid)}">
                <div class="tr-qmeta">
                  <span class="tr-pill">${esc(lv)}</span>
                  ${q.pyq?.isPyq ? `<span class="tr-pill is-pyq">PYQ${yrs ? ' · ' + esc(yrs) : ''}</span>` : ''}
                  ${q.primarySource ? `<span class="tr-pill">${esc(q.primarySource)}</span>` : ''}
                  <span class="tr-qid">${esc(qid)}</span>
                </div>
                <div class="tr-qstem">Q${idx + 1}. ${esc(stem)}</div>
                ${isMcq ? `
                  <div class="tr-opts">
                    ${opts.slice(0, 4).map((op, oi) => {
                      let cls = 'tr-opt';
                      if (picked !== undefined) {
                        if (oi === ansIdx) cls += ' is-ok';
                        else if (oi === picked) cls += ' is-bad';
                      }
                      return `<button type="button" class="${cls}" data-tr-pick="${esc(qid)}" data-tr-oi="${oi}">${String.fromCharCode(65 + oi)}. ${esc(op)}</button>`;
                    }).join('')}
                  </div>
                  ${picked !== undefined && exp ? `<div class="tr-exp"><strong>Explanation:</strong> ${esc(exp)}</div>` : ''}
                ` : `
                  <details style="margin-top:4px;">
                    <summary style="cursor:pointer;color:#10b981;font-size:12px;font-weight:600;">Reveal Answer Points</summary>
                    <div class="tr-exp">${Array.isArray(ansPts) && ansPts.length ? ansPts.map((p) => `<div>• ${esc(p)}</div>`).join('') : esc(exp || 'Review textbook explanation.')}</div>
                  </details>
                `}
              </div>`;
          }).join('');

      modal.innerHTML = `
        <div class="tr-m-head">
          <div>
            <div class="tr-title">⚡ Fast Recall · <span style="color:#10b981;">${esc(state.topicCode || 'Chapter')}</span></div>
            <div class="tr-sub">${esc(state.topicTitle || state.chapterMeta?.titleEn || ctx.subject)} · ${esc(state.chapterMeta?.universalChapterId || '')}</div>
          </div>
          <div style="display:flex;align-items:center;gap:8px;">
            <span class="tr-score">${done ? `${state.correct}/${done} (${acc}%)` : 'Ready'}</span>
            <button type="button" class="tr-close" id="trModalClose" aria-label="Close recall">✕</button>
          </div>
        </div>
        <div class="tr-m-bar">
          <div class="tr-board-seg">
            ${['BSEB', 'CBSE', 'NEET', 'JEE'].map((b) => `<button type="button" class="tr-seg-btn ${state.board === b ? 'is-active' : ''}" data-tr-board="${b}">${b}</button>`).join('')}
          </div>
          <div class="tr-board-seg">
            ${LEVEL_LIST.map(([lv, lbl]) => `<button type="button" class="tr-seg-btn ${state.level === lv ? 'is-active' : ''}" data-tr-lv="${lv}">${lbl}</button>`).join('')}
            <button type="button" class="tr-seg-btn ${state.pyqOnly ? 'is-active' : ''}" id="trPyqOnlyBtn">PYQ</button>
          </div>
          <div class="tr-board-seg">
            ${[['bi', 'BI'], ['hi', 'HI'], ['en', 'EN']].map(([k, l]) => `<button type="button" class="tr-seg-btn ${state.lang === k ? 'is-active' : ''}" data-tr-lang="${k}">${l}</button>`).join('')}
          </div>
        </div>
        <div class="tr-m-body">${bodyHtml}</div>`;

      modal.querySelector('#trModalClose').onclick = closeModal;
      modal.querySelectorAll('[data-tr-board]').forEach((btn) => {
        btn.onclick = () => { state.board = btn.dataset.trBoard; fetchData(); };
      });
      modal.querySelectorAll('[data-tr-lv]').forEach((btn) => {
        btn.onclick = () => { state.level = btn.dataset.trLv; fetchData(); };
      });
      modal.querySelector('#trPyqOnlyBtn').onclick = () => { state.pyqOnly = !state.pyqOnly; fetchData(); };
      modal.querySelectorAll('[data-tr-lang]').forEach((btn) => {
        btn.onclick = () => { state.lang = btn.dataset.trLang; render(); };
      });
      modal.querySelectorAll('[data-tr-pick]').forEach((btn) => {
        btn.onclick = () => {
          const qid = btn.dataset.trPick;
          if (state.answered[qid] !== undefined) return;
          const oi = Number(btn.dataset.trOi);
          const q = state.questions.find((x) => String(x.id) === qid);
          if (!q) return;
          state.answered[qid] = oi;
          if (oi === Number(q.correctIndex)) state.correct++;
          else state.wrong++;
          render();
        };
      });
    }

    fetchData();
  }

  // Inline Topic/SubTopic/SuperSubTopic tree panel for PHP /notes
  async function refreshInlinePanel() {
    const host = document.getElementById('trInlinePanel');
    if (!host) return;
    injectStyles();
    const sel = parseSelectionFromPhp();
    if (!isSupported(sel.clsNum, sel.subject)) {
      host.hidden = true;
      host.innerHTML = '';
      return;
    }
    host.hidden = false;
    host.innerHTML = `<div class="tr-card"><div class="tr-sub">Loading unified Topic / Sub-Topic Fast Recall tree…</div></div>`;

    try {
      const params = new URLSearchParams({
        class: String(sel.clsNum),
        subject: sel.subject,
        chapter: String(sel.chapter),
        board: sel.board,
      });
      const res = await fetch(`${API_BASE}?${params.toString()}`);
      const data = await res.json();
      if (!data.ok || !Array.isArray(data.topics)) {
        host.hidden = true;
        return;
      }

      const chCtx = {
        clsNum: sel.clsNum,
        subject: sel.subject,
        chapter: sel.chapter,
        board: sel.board,
        universalChapterId: data.universalChapterId,
      };

      const renderBadges = (st) => {
        const out = [];
        ['L1', 'L2', 'L3', 'L4'].forEach((l) => { if ((st?.[l] || 0) > 0) out.push(`<span class="tr-pill">${l}:${st[l]}</span>`); });
        if ((st?.pyq || 0) > 0) out.push(`<span class="tr-pill is-pyq">PYQ:${st.pyq}</span>`);
        return out.join('');
      };

      host.innerHTML = `
        <div class="tr-card">
          <div class="tr-head">
            <div>
              <h3 class="tr-title">⚡ Fast Recall · Topic → Sub-Topic → Level (L1–L4)</h3>
              <div class="tr-sub">${esc(data.universalChapterId)} · ${esc(data.stats?.total || 0)} unique questions synced across [${esc((data.exams || []).join(', '))}]</div>
            </div>
            <div class="tr-board-seg">
              ${['BSEB', 'CBSE', 'NEET', 'JEE'].map((b) => `<button type="button" class="tr-seg-btn ${sel.board === b ? 'is-active' : ''}" data-tr-pboard="${b}">${b}</button>`).join('')}
            </div>
          </div>
          <div class="tr-tree">
            ${data.topics.map((t) => `
              <div class="tr-topic">
                <div class="tr-topic-row">
                  <div class="tr-topic-name"><span class="tr-topic-code">${esc(t.code)}</span>${esc(t.titleEn || t.title)}</div>
                  <div class="tr-badges">
                    ${renderBadges(t.stats)}
                    <button type="button" class="tr-go-btn" data-tr-open="${esc(t.code)}" data-tr-ttl="${esc(t.titleEn || t.title)}">Recall (${t.stats?.total || 0})</button>
                  </div>
                </div>
                ${Array.isArray(t.subTopics) && t.subTopics.length ? `
                  <div class="tr-subs">
                    ${t.subTopics.map((st) => `
                      <div class="tr-sub-row">
                        <div><span class="tr-topic-code">${esc(st.code)}</span>${esc(st.titleEn || st.title)}</div>
                        <div class="tr-badges">
                          ${renderBadges(st.stats)}
                          ${(st.stats?.total || 0) > 0 ? `<button type="button" class="tr-go-btn" data-tr-open="${esc(st.code)}" data-tr-ttl="${esc(st.titleEn || st.title)}">Practice</button>` : ''}
                        </div>
                      </div>
                      ${Array.isArray(st.superSubTopics) && st.superSubTopics.length ? st.superSubTopics.map((ss) => `
                        <div class="tr-sub-row" style="padding-left:14px;opacity:.9;">
                          <div><span class="tr-topic-code">${esc(ss.code)}</span>${esc(ss.titleEn || ss.title)}</div>
                          <div class="tr-badges">${renderBadges(ss.stats)}${(ss.stats?.total || 0) > 0 ? `<button type="button" class="tr-go-btn" data-tr-open="${esc(ss.code)}" data-tr-ttl="${esc(ss.titleEn || ss.title)}">Recall</button>` : ''}</div>
                        </div>`).join('') : ''}
                    `).join('')}
                  </div>` : ''}
              </div>`).join('')}
          </div>
        </div>`;

      host.querySelectorAll('[data-tr-open]').forEach((btn) => {
        btn.onclick = () => openRecallModal(chCtx, btn.dataset.trOpen, btn.dataset.trTtl);
      });
      host.querySelectorAll('[data-tr-pboard]').forEach((btn) => {
        btn.onclick = () => {
          const tierEl = document.getElementById('notesTier');
          if (tierEl) {
            const b = btn.dataset.trPboard;
            tierEl.value = b === 'NEET' ? 'neet' : b === 'JEE' ? 'jee' : 'board';
          }
          refreshInlinePanel();
        };
      });
    } catch {
      host.hidden = true;
    }
  }

  function boot() {
    // PHP /notes integration
    if (document.getElementById('trInlinePanel')) {
      ['notesClass', 'notesSubject', 'notesChapter', 'notesTier'].forEach((id) => {
        document.getElementById(id)?.addEventListener('change', () => setTimeout(refreshInlinePanel, 60));
      });
      document.getElementById('loadChapterBtn')?.addEventListener('click', () => setTimeout(refreshInlinePanel, 120));
      setTimeout(refreshInlinePanel, 300);
    }

    window.AbhyasTopicRecall = { open: openRecallModal, refresh: refreshInlinePanel, isSupported };
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();

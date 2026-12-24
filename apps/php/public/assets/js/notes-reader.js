  function initNotes() {
    const cls = document.getElementById('notesClass');
    const subj = document.getElementById('notesSubject');
    const chSel = document.getElementById('notesChapter');
    const topicSel = document.getElementById('notesTopic');
    const tierSel = document.getElementById('notesTier');
    const modeBtn = document.getElementById('notesModeToggleBtn');
    const reader = document.getElementById('notesReader');

    let lastChapterData = null;
    let topicMode = true;
    let activeTopicIdx = 0;
    let inlineTierFilter = '';
    let currentChaptersMeta = [];

    const params = new URLSearchParams(window.location.search);
    if (params.get('class') && Array.from(cls.options).some((o) => o.value === params.get('class'))) {
      cls.value = params.get('class');
    }
    const urlSubj = params.get('subject') || '';
    const urlCh = params.get('id') || '';

    function buildStructuredProseHtml(ch, isHi, isUrdu) {
      const htmlSrc = isHi
        ? (ch.fullNotesHtml || ch.fullNotesHtmlEn || '')
        : (ch.fullNotesHtmlEn || ch.fullNotesHtml || '');
      if (htmlSrc && String(htmlSrc).trim().length > 0) {
        return String(htmlSrc);
      }
      // Fallback: synthesize structured sections from overview + keyPointGroups + importantFacts + table
      const parts = [];
      const overview = isHi ? (ch.overview || ch.overviewEn || '') : (ch.overviewEn || ch.overview || '');
      if (overview) {
        parts.push(`<section class="ncert-subtopic"><h2>${isHi ? 'अध्याय सारांश' : 'Chapter Overview'}</h2><p>${overview}</p></section>`);
      }
      const groups = (isHi ? (ch.keyPointGroups || ch.keyPointGroupsEn) : (ch.keyPointGroupsEn || ch.keyPointGroups)) || [];
      for (const g of groups) {
        const lis = (g.points || []).map((pt) => `<li>${pt}</li>`).join('');
        parts.push(`<section class="ncert-subtopic"><h2>${g.heading || (isHi ? 'मुख्य बिंदु' : 'Key Points')}</h2><ul>${lis}</ul></section>`);
      }
      const tbl = isHi ? (ch.table || ch.tableEn) : (ch.tableEn || ch.table);
      if (tbl && Array.isArray(tbl.headers) && tbl.headers.length > 0) {
        const ths = tbl.headers.map((h) => `<th>${h}</th>`).join('');
        const trs = (tbl.rows || []).map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('');
        parts.push(`<section class="ncert-subtopic"><h2>${tbl.title || (isHi ? 'मुख्य तालिका' : 'Summary Table')}</h2><table><thead><tr>${ths}</tr></thead><tbody>${trs}</tbody></table></section>`);
      }
      const facts = (isHi ? (ch.importantFacts || ch.importantFactsEn) : (ch.importantFactsEn || ch.importantFacts)) || [];
      if (facts.length > 0) {
        const flis = facts.map((f) => `<li>${f}</li>`).join('');
        parts.push(`<section class="ncert-subtopic"><div class="vvi-box"><h3>${isUrdu ? 'امتحان کے اہم نکات' : isHi ? 'परीक्षा-उपयोगी मुख्य तथ्य' : 'High-Yield Board & Exam Facts'}</h3><ul>${flis}</ul></div></section>`);
      }
      return parts.join('');
    }

    function extractTopics(ch, payload, isHi) {
      const isUrdu = /^urdu/i.test(payload.subjectId || subj.value);
      const rawHtml = buildStructuredProseHtml(ch, isHi, isUrdu);
      const safeDoc = sanitizeHtmlToFragment(rawHtml);
      const host = document.createElement('div');
      host.appendChild(safeDoc);

      const sections = Array.from(host.querySelectorAll('section.ncert-subtopic'));
      const ncertTopics = Array.isArray(ch.ncertTopics) ? ch.ncertTopics : [];
      const topics = [];

      const matchTaxonomyForHeading = (headingText) => {
        const codeMatch = String(headingText || '').match(/\b(\d+\.\d+)\b/);
        const code = codeMatch ? codeMatch[1] : '';
        if (code) {
          const hit = ncertTopics.find((nt) => String(nt.code || '') === code);
          return hit ? { topicId: hit.id, topicCode: hit.code || code } : { topicId: '', topicCode: code };
        }
        const lower = String(headingText || '').toLowerCase();
        const byTitle = ncertTopics.find((nt) => {
          const en = String(nt.titleEn || '').trim().toLowerCase();
          const hi = String(nt.titleHi || '').trim().toLowerCase();
          return (en.length >= 5 && lower.includes(en)) || (hi.length >= 4 && lower.includes(hi));
        });
        return byTitle ? { topicId: byTitle.id || '', topicCode: byTitle.code || '' } : { topicId: '', topicCode: '' };
      };

      if (sections.length > 0) {
        sections.forEach((sec, idx) => {
          const headingEl = sec.querySelector('h2, h3');
          const title = (headingEl?.textContent || '').replace(/\s+/g, ' ').trim() || `${isHi ? 'टॉपिक' : 'Topic'} ${idx + 1}`;
          const taxMeta = matchTaxonomyForHeading(title);
          topics.push({
            index: idx,
            title,
            topicId: taxMeta.topicId,
            topicCode: taxMeta.topicCode,
            fragmentNode: sec,
          });
        });
      } else {
        // Fallback split by top-level H2/H3 nodes
        let currentWrap = document.createElement('div');
        let currentTitle = '';
        const flush = () => {
          if (currentWrap.childNodes.length === 0) return;
          const idx = topics.length;
          const title = currentTitle || `${isHi ? 'अध्याय' : 'Topic'} ${idx + 1}`;
          const taxMeta = matchTaxonomyForHeading(title);
          topics.push({ index: idx, title, topicId: taxMeta.topicId, topicCode: taxMeta.topicCode, fragmentNode: currentWrap });
          currentWrap = document.createElement('div');
        };
        for (const child of Array.from(host.childNodes)) {
          if (child.nodeType === Node.ELEMENT_NODE && (child.tagName === 'H2' || child.tagName === 'H3')) {
            if (currentWrap.childNodes.length > 0) flush();
            currentTitle = (child.textContent || '').replace(/\s+/g, ' ').trim();
          }
          currentWrap.appendChild(child);
        }
        flush();
      }

      if (topics.length === 0) {
        topics.push({
          index: 0,
          title: (isHi ? (ch.titleHindi || ch.titleEnglish) : (ch.titleEnglish || ch.titleHindi)) || `Chapter ${payload.chapterId}`,
          topicId: '',
          topicCode: '',
          fragmentNode: host,
        });
      }
      return { topics, fullFragment: host, isUrdu };
    }

    function mcqTierOf(m) {
      const layer = Number(m.layer || 0);
      const level = String(m.level || '').toUpperCase();
      const diff = String(m.difficulty || '').toLowerCase();
      const source = String(m.source || '').toLowerCase();
      if (layer === 1 || level === 'L1' || diff === 'easy' || diff === 'foundation') return 'foundation';
      if (layer === 4 || level === 'L4' || diff === 'hard' || diff === 'jee' || source === 'jee' || source === 'advanced') return 'jee';
      if (layer === 3 || level === 'L3' || diff === 'neet' || source === 'neet' || source === 'pyq') return 'neet';
      return 'board';
    }

    const PHP_TOPIC_STOPWORDS = new Set([
      'the', 'and', 'for', 'with', 'from', 'that', 'this', 'what', 'which', 'when', 'where', 'how', 'why',
      'unit', 'units', 'formula', 'value', 'following', 'dimensional', 'dimension', 'properties', 'property',
      'introduction', 'overview', 'example', 'examples', 'solved', 'exercise', 'final', 'law', 'type', 'types',
      'topic', 'chapter', 'ncert', 'bseb', 'between', 'due', 'body', 'point', 'space', 'free', 'form', 'placed',
      'एवं', 'और', 'के', 'का', 'की', 'में', 'पर', 'से', 'को', 'द्वारा', 'एक', 'तथा', 'है', 'हैं', 'होता', 'होती',
      'क्या', 'कौन', 'क्यों', 'निम्न', 'निम्नलिखित', 'मात्रक', 'विमा', 'विमीय', 'सूत्र', 'मान', 'अध्याय', 'टॉपिक',
      'भूमिका', 'परिचय', 'उदाहरण', 'अभ्यास', 'प्रश्न', 'गुण', 'नियम', 'परिभाषा', 'सही', 'बीच', 'क्रमशः', 'अंतिम',
    ]);

    function topicTokensOf(raw) {
      return String(raw || '')
        .replace(/<[^>]*>/g, ' ')
        .toLowerCase()
        .replace(/[^\p{L}\p{N}\s]/gu, ' ')
        .split(/\s+/)
        .filter((w) => w.length >= 3 && !PHP_TOPIC_STOPWORDS.has(w));
    }

    function filterInlineMcqs(allMcqs, topicObj, wantTier) {
      let pool = Array.isArray(allMcqs) ? allMcqs.slice() : [];
      if (topicSel.value) {
        const want = topicSel.value;
        pool = pool.filter((m) => String(m.topicId || '') === want || String(m.subTopicId || '') === want || String(m.topicId || '').startsWith(`${want}-`));
      } else if (topicMode && topicObj) {
        const targetId = String(topicObj.topicId || '').trim();
        const targetCode = String(topicObj.topicCode || '').trim();
        const titleToks = Array.from(new Set(topicTokensOf(topicObj.title || '')));
        pool = pool.filter((m) => {
          const mid = String(m.topicId || '').trim();
          const msub = String(m.subTopicId || '').trim();
          const mcode = String(m.topicCode || '').trim();
          const idMatch = targetId && (mid === targetId || msub === targetId || mid.startsWith(`${targetId}-`));
          const codeMatch = targetCode && (mcode === targetCode || mcode.startsWith(`${targetCode}.`));
          if (idMatch || codeMatch) return true;
          const mRootCode = mcode.split('.').slice(0, 2).join('.');
          const hasDifferentTag = (targetId && mid && mid.includes('-t')) || (targetCode && mRootCode && mRootCode !== targetCode);
          const qHay = `${m.question || ''} ${m.questionEn || ''} ${(m.options || []).join(' ')} ${(m.optionsEn || []).join(' ')}`.replace(/<[^>]*>/g, ' ').toLowerCase();
          let hits = 0;
          let score = 0;
          for (const w of titleToks) {
            if (qHay.includes(w)) { hits++; score += w.length >= 6 ? 6 : 4; }
          }
          if (hasDifferentTag) return hits >= 2 || score >= 6;
          return score >= 4;
        });
      }

      if (wantTier) {
        pool = pool.filter((m) => mcqTierOf(m) === wantTier);
      }
      return pool;
    }

    // -------- Chapter section tab state --------
    let activeChapterTab = 'fullnotes';

    function switchChapterTab(tab) {
      activeChapterTab = tab;
      document.querySelectorAll('[data-chapter-tab]').forEach((btn) => {
        btn.classList.toggle('is-active', btn.dataset.chapterTab === tab);
      });
      document.querySelectorAll('.chapter-panel').forEach((panel) => {
        panel.hidden = panel.dataset.chapterTab !== tab;
      });
      // Re-render math for the newly visible panel
      const active = document.querySelector(`.chapter-panel[data-chapter-tab="${tab}"]`);
      if (active) renderMathInContainer(active);
      if (tab === 'mcqs' && lastChapterData) renderInlineMcqsOnly(lastChapterData);
    }

    function renderDefinitionsSection(ch, isHi) {
      const defs = Array.isArray(ch.definitions) ? ch.definitions : [];
      if (defs.length === 0) return null;
      const items = [];
      for (const d of defs) {
        const term = isHi ? (d.term || '') : (d.term || '');
        const defText = isHi ? (d.definition || d.definitionEn || '') : (d.definitionEn || d.definition || '');
        const item = el('div', { class: 'def-item stack' },
          el('strong', { text: term }),
          el('p', { class: 'muted', text: defText })
        );
        items.push(item);
      }
      const panel = el('div', { class: 'card stack chapter-panel', 'data-chapter-tab': 'definitions', hidden: true },
        el('div', { class: 'section-head' },
          el('h3', { text: isHi ? 'परिभाषाएँ' : 'Definitions' })
        ),
        ...items
      );
      return panel;
    }

    function renderTablesSection(ch, isHi) {
      const panels = [];
      const tableSpecs = [
        { key: 'table', keyEn: 'tableEn', label: isHi ? 'मुख्य तालिका' : 'Summary Table', labelEn: isHi ? 'मुख्य तालिका' : 'Summary Table' },
        { key: 'secondaryTable', keyEn: 'secondaryTableEn', label: isHi ? 'द्वितीयक तालिका' : 'Secondary Table', labelEn: isHi ? 'द्वितीयक तालिका' : 'Secondary Table' },
      ];
      let hasAny = false;
      for (const spec of tableSpecs) {
        const tbl = isHi ? (ch[spec.key] || {}) : (ch[spec.keyEn] || ch[spec.key] || {});
        if (!tbl || !Array.isArray(tbl.headers) || tbl.headers.length === 0) continue;
        hasAny = true;
        const ths = tbl.headers.map((h) => el('th', { text: h })).join('');
        const trs = (tbl.rows || []).map((r) =>
          el('tr', {}, ...r.map((c) => el('td', { text: c })))
        ).join('');
        panels.push(el('div', { class: 'table-item stack' },
          el('h4', { text: tbl.title || spec.label }),
          el('div', { class: 'table-scroll-wrap' },
            el('table', {},
              el('thead', {}, el('tr', {}, ths)),
              el('tbody', {}, trs)
            )
          )
        ));
      }
      if (!hasAny) return null;
      return el('div', { class: 'card stack chapter-panel', 'data-chapter-tab': 'definitions', hidden: true },
        el('div', { class: 'section-head' },
          el('h3', { text: isHi ? 'परिभाषाएँ व तालिकाएँ' : 'Definitions & Tables' })
        ),
        ...panels
      );
    }

    function renderDiagramSection(ch, isHi, isUrdu) {
      const dia = ch.diagram;
      if (!dia || !dia.svgMarkup) return null;
      const panel = el('div', { class: 'card stack chapter-panel', 'data-chapter-tab': 'diagrams', hidden: true },
        el('div', { class: 'section-head' },
          el('h3', { text: isHi ? 'आरेख' : 'Diagrams' })
        ),
        el('div', { class: 'diagram-wrap', dir: isUrdu ? 'rtl' : null },
          dia.title ? el('h4', { text: dia.title }) : null,
          sanitizeHtmlToFragment(dia.svgMarkup),
          dia.caption ? el('p', { class: 'muted', text: dia.caption }) : null
        )
      );
      return panel;
    }

    function renderSubjectiveSection(ch, isHi) {
      const shortQs = Array.isArray(ch.shortQuestions) ? ch.shortQuestions : [];
      const longQs = Array.isArray(ch.longQuestions) ? ch.longQuestions : [];
      if (shortQs.length === 0 && longQs.length === 0) return null;
      const panel = el('div', { class: 'card stack chapter-panel', 'data-chapter-tab': 'subjective', hidden: true },
        el('div', { class: 'section-head' },
          el('h3', { text: isHi ? 'लघु व दीर्घ उत्तरीय प्रश्न' : 'Short & Long Questions' })
        )
      );
      if (shortQs.length > 0) {
        panel.appendChild(el('h4', { text: isHi ? 'लघु उत्तरीय (2 अंक)' : 'Short Answer (2M)' }));
        for (const q of shortQs) {
          panel.appendChild(renderSubjectiveCard(q, isHi));
        }
      }
      if (longQs.length > 0) {
        panel.appendChild(el('h4', { text: isHi ? 'दीर्घ उत्तरीय (5 अंक)' : 'Long Answer (5M)' }));
        for (const q of longQs) {
          panel.appendChild(renderSubjectiveCard(q, isHi));
        }
      }
      return panel;
    }

    function renderSubjectiveCard(q, isHi) {
      const qText = isHi ? (q.question || q.questionEn) : (q.questionEn || q.question);
      const answerPoints = Array.isArray(q.answerPoints) ? q.answerPoints : [];
      const marks = q.marks || 2;
      const year = q.year ? ` · ${q.year}` : '';
      const isOpen = false;
      const card = el('div', { class: 'card subjective-card stack' },
        el('div', { class: 'actions', style: 'justify-content:space-between;' },
          el('span', { class: 'badge', text: `${marks}M${year}` }),
          el('button', {
            type: 'button',
            class: 'btn btn-sm btn-ghost',
            text: isHi ? 'उत्तर दिखाएँ' : 'Show Answer',
            onclick: (e) => {
              const ansWrap = e.currentTarget.closest('.subjective-card').querySelector('.subjective-answer');
              const isHidden = ansWrap.hidden;
              ansWrap.hidden = !isHidden;
              e.currentTarget.textContent = isHidden ? (isHi ? 'उत्तर छिपाएँ' : 'Hide Answer') : (isHi ? 'उत्तर दिखाएँ' : 'Show Answer');
            },
          })
        ),
        el('strong', { text: qText }),
        el('div', { class: 'subjective-answer', hidden: true },
          el('h5', { text: isHi ? 'मुख्य बिंदु' : 'Model Answer Points', style: 'margin:8px 0 4px;' }),
          el('ul', {}, ...answerPoints.map((pt) => el('li', { text: pt })))
        )
      );
      return card;
    }

    function renderExpected2027Section(ch, isHi) {
      const exp = ch.expected2027;
      if (!exp || (!exp.mcqs || exp.mcqs.length === 0) && (!exp.shortQuestions || exp.shortQuestions.length === 0) && (!exp.longQuestions || exp.longQuestions.length === 0)) return null;
      const panel = el('div', { class: 'card stack chapter-panel', 'data-chapter-tab': 'expected2027', hidden: true },
        el('div', { class: 'section-head' },
          el('h3', { text: 'Expected 2027' })
        )
      );
      if (Array.isArray(exp.mcqs) && exp.mcqs.length > 0) {
        panel.appendChild(el('h4', { text: 'Expected 2027 — MCQs' }));
        const mcqBox = el('div', { class: 'expected-mcq-box' });
        exp.mcqs.slice(0, 12).forEach((m) => {
          const qText = isHi ? (m.question || m.questionEn) : (m.questionEn || m.question);
          const opts = (isHi ? (m.options || m.optionsEn) : (m.optionsEn || m.options)) || [];
          const qNode = el('strong');
          renderSafeInline(qNode, qText || '');
          const feedback = el('p', { class: 'status' });
          const mcqCard = el('div', { class: 'card mcq-card stack' },
            qNode
          );
          const optBtns = [];
          opts.forEach((opt, oi) => {
            const btn = el('button', {
              type: 'button',
              class: 'opt-btn',
              onclick: () => {
                const ok = oi === Number(m.correctIndex);
                optBtns.forEach((b, bi) => {
                  b.classList.remove('is-selected', 'is-correct', 'is-wrong');
                  if (bi === Number(m.correctIndex)) b.classList.add('is-correct');
                  else if (bi === oi && !ok) b.classList.add('is-wrong');
                });
                feedback.className = ok ? 'answer-ok' : 'answer-bad';
                const expl = isHi ? (m.explanation || m.explanationEn || '') : (m.explanationEn || m.explanation || '');
                const prefix = ok ? (isHi ? 'सही उत्तर! ' : 'Correct! ') : (isHi ? `गलत (सही: ${String.fromCharCode(65 + Number(m.correctIndex))}). ` : `Incorrect (Answer: ${String.fromCharCode(65 + Number(m.correctIndex))}). `);
                renderSafeInline(feedback, `${prefix}${expl}`);
              },
            });
            renderSafeInline(btn, `${String.fromCharCode(65 + oi)}. ${opt}`);
            optBtns.push(btn);
            mcqCard.appendChild(btn);
          });
          mcqCard.appendChild(feedback);
          mcqBox.appendChild(mcqCard);
        });
        panel.appendChild(mcqBox);
      }
      if (Array.isArray(exp.shortQuestions) && exp.shortQuestions.length > 0) {
        panel.appendChild(el('h4', { text: isHi ? 'लघु उत्तरीय (2M)' : 'Short Answer (2M)' }));
        for (const q of exp.shortQuestions.slice(0, 6)) {
          panel.appendChild(renderSubjectiveCard(q, isHi));
        }
      }
      if (Array.isArray(exp.longQuestions) && exp.longQuestions.length > 0) {
        panel.appendChild(el('h4', { text: isHi ? 'दीर्घ उत्तरीय (5M)' : 'Long Answer (5M)' }));
        for (const q of exp.longQuestions.slice(0, 4)) {
          panel.appendChild(renderSubjectiveCard(q, isHi));
        }
      }
      return panel;
    }

    function renderAllMcqsSection(ch, isHi) {
      const allMcqs = Array.isArray(ch.mcqs) ? ch.mcqs : [];
      if (allMcqs.length === 0) return null;
      const panel = el('div', { class: 'card stack chapter-panel', 'data-chapter-tab': 'mcqs', hidden: true },
        el('div', { class: 'section-head' },
          el('h3', { text: isHi ? 'अध्याय के सभी बहुविकल्पी प्रश्न' : 'All Chapter MCQs' }),
          el('p', { class: 'muted', text: `${allMcqs.length} ${isHi ? 'प्रश्न' : 'Questions'}` })
        ),
        el('div', { class: 'all-mcqs-grid', id: 'allMcqsGrid' })
      );
      const grid = panel.querySelector('#allMcqsGrid');
      allMcqs.slice(0, 30).forEach((m, idx) => {
        const qText = isHi ? (m.question || m.questionEn) : (m.questionEn || m.question);
        const opts = (isHi ? (m.options || m.optionsEn) : (m.optionsEn || m.options)) || [];
        const qNode = el('strong');
        renderSafeInline(qNode, qText || '');
        const feedback = el('p', { class: 'status' });
        const card = el('div', { class: 'card mcq-card stack' },
          el('div', { class: 'actions', style: 'justify-content:space-between;' },
            el('span', { class: 'muted', text: `Q${idx + 1}` }),
            el('span', { class: 'badge', text: mcqTierOf(m).toUpperCase() })
          ),
          qNode
        );
        const optBtns = [];
        opts.forEach((opt, oi) => {
          const btn = el('button', {
            type: 'button',
            class: 'opt-btn',
            onclick: () => {
              const ok = oi === Number(m.correctIndex);
              optBtns.forEach((b, bi) => {
                b.classList.remove('is-selected', 'is-correct', 'is-wrong');
                if (bi === Number(m.correctIndex)) b.classList.add('is-correct');
                else if (bi === oi && !ok) b.classList.add('is-wrong');
              });
              feedback.className = ok ? 'answer-ok' : 'answer-bad';
              const expl = isHi ? (m.explanation || m.explanationEn || '') : (m.explanationEn || m.explanation || '');
              const prefix = ok ? (isHi ? 'सही उत्तर! ' : 'Correct! ') : (isHi ? `गलत (सही: ${String.fromCharCode(65 + Number(m.correctIndex))}). ` : `Incorrect (Answer: ${String.fromCharCode(65 + Number(m.correctIndex))}). `);
              renderSafeInline(feedback, `${prefix}${expl}`);
            },
          });
          renderSafeInline(btn, `${String.fromCharCode(65 + oi)}. ${opt}`);
          optBtns.push(btn);
          card.appendChild(btn);
        });
        card.appendChild(feedback);
        grid.appendChild(card);
      });
      return panel;
    }

    function renderInlineMcqsOnly(payload) {
      const ch = payload.chapter || {};
      const isHi = medium === 'hi';
      const allChapterMcqs = Array.isArray(ch.mcqs) ? ch.mcqs : [];
      const activeTier = tierSel.value || inlineTierFilter;
      const scopedAllTiers = filterInlineMcqs(allChapterMcqs, null, '');
      const visibleMcqs = activeTier ? scopedAllTiers.filter((m) => mcqTierOf(m) === activeTier) : scopedAllTiers;
      const grid = document.getElementById('allMcqsGrid');
      if (!grid) return;
      clear(grid);
      visibleMcqs.slice(0, 30).forEach((m, idx) => {
        const qText = isHi ? (m.question || m.questionEn) : (m.questionEn || m.question);
        const opts = (isHi ? (m.options || m.optionsEn) : (m.optionsEn || m.options)) || [];
        const qNode = el('strong');
        renderSafeInline(qNode, qText || '');
        const feedback = el('p', { class: 'status' });
        const card = el('div', { class: 'card mcq-card stack' },
          el('div', { class: 'actions', style: 'justify-content:space-between;' },
            el('span', { class: 'muted', text: `Q${idx + 1}` }),
            el('span', { class: 'badge', text: mcqTierOf(m).toUpperCase() })
          ),
          qNode
        );
        const optBtns = [];
        opts.forEach((opt, oi) => {
          const btn = el('button', {
            type: 'button',
            class: 'opt-btn',
            onclick: () => {
              const ok = oi === Number(m.correctIndex);
              optBtns.forEach((b, bi) => {
                b.classList.remove('is-selected', 'is-correct', 'is-wrong');
                if (bi === Number(m.correctIndex)) b.classList.add('is-correct');
                else if (bi === oi && !ok) b.classList.add('is-wrong');
              });
              feedback.className = ok ? 'answer-ok' : 'answer-bad';
              const expl = isHi ? (m.explanation || m.explanationEn || '') : (m.explanationEn || m.explanation || '');
              const prefix = ok ? (isHi ? 'सही उत्तर! ' : 'Correct! ') : (isHi ? `गलत (सही: ${String.fromCharCode(65 + Number(m.correctIndex))}). ` : `Incorrect (Answer: ${String.fromCharCode(65 + Number(m.correctIndex))}). `);
              renderSafeInline(feedback, `${prefix}${expl}`);
            },
          });
          renderSafeInline(btn, `${String.fromCharCode(65 + oi)}. ${opt}`);
          optBtns.push(btn);
          card.appendChild(btn);
        });
        card.appendChild(feedback);
        grid.appendChild(card);
      });
    }

    function renderChapter(payload) {
      clear(reader);
      const ch = payload.chapter || {};
      const isHi = medium === 'hi';
      const title = isHi ? (ch.titleHindi || ch.titleEnglish) : (ch.titleEnglish || ch.titleHindi);
      const extracted = extractTopics(ch, payload, isHi);
      const topics = extracted.topics;
      const isUrdu = extracted.isUrdu;

      if (activeTopicIdx >= topics.length) activeTopicIdx = 0;
      const canStep = topicMode && topics.length > 1;
      const activeTopic = topics[activeTopicIdx] || topics[0];

      // Chapter Header Banner + Section Tabs
      const tabBar = el('div', { class: 'chapter-tabs' },
        el('button', { type: 'button', class: 'tab-btn is-active', 'data-chapter-tab': 'fullnotes', text: isHi ? 'पूर्ण नोट्स' : 'Full Notes', onclick: () => switchChapterTab('fullnotes') }),
        el('button', { type: 'button', class: 'tab-btn', 'data-chapter-tab': 'keypoints', text: isHi ? 'मुख्य बिंदु' : 'Key Points', onclick: () => switchChapterTab('keypoints') }),
        el('button', { type: 'button', class: 'tab-btn', 'data-chapter-tab': 'definitions', text: isHi ? 'परिभाषाएँ व तालिकाएँ' : 'Definitions & Tables', onclick: () => switchChapterTab('definitions') }),
        el('button', { type: 'button', class: 'tab-btn', 'data-chapter-tab': 'diagrams', text: isHi ? 'आरेख' : 'Diagrams', onclick: () => switchChapterTab('diagrams') }),
        el('button', { type: 'button', class: 'tab-btn', 'data-chapter-tab': 'subjective', text: isHi ? 'लघु व दीर्घ उत्तरीय' : 'Short & Long Questions', onclick: () => switchChapterTab('subjective') }),
        el('button', { type: 'button', class: 'tab-btn', 'data-chapter-tab': 'expected2027', text: 'Expected 2027', onclick: () => switchChapterTab('expected2027') }),
        el('button', { type: 'button', class: 'tab-btn', 'data-chapter-tab': 'mcqs', text: isHi ? 'सभी MCQs' : 'All MCQs', onclick: () => switchChapterTab('mcqs') }),
      );

      reader.appendChild(el('div', { class: `card stack${isUrdu ? ' rtl-urdu' : ''}`, dir: isUrdu ? 'rtl' : null },
        el('div', { class: 'actions', style: 'justify-content:space-between;' },
          el('span', { class: 'badge', text: `${payload.subjectId} · Ch ${payload.chapterId}${ch.bsebMarksRange ? ` · ${ch.bsebMarksRange}` : ''}` }),
          el('span', { class: 'muted', text: `${topics.length} ${isHi ? 'टॉपिक' : 'Topics'} · ${Array.isArray(ch.mcqs) ? ch.mcqs.length : 0} MCQs` })
        ),
        el('h2', { text: title || `Chapter ${payload.chapterId}` }),
        tabBar
      ));

      // Topic-by-Topic Progress Strip
      if (topics.length > 1) {
        const pct = canStep ? Math.round(((activeTopicIdx + 1) / topics.length) * 100) : 100;
        const fill = el('div', { class: 'topic-progress-fill' });
        fill.style.width = `${pct}%`;

        const pillRail = el('div', { class: 'topic-pills-rail', role: 'tablist' });
        topics.forEach((t, idx) => {
          const shortTitle = t.title.length > 34 ? `${t.title.slice(0, 34)}…` : t.title;
          pillRail.appendChild(el('button', {
            type: 'button',
            class: `topic-pill-btn${canStep && idx === activeTopicIdx ? ' active' : ''}`,
            title: t.title,
            text: `${idx + 1}. ${shortTitle}`,
            onclick: () => {
              topicMode = true;
              activeTopicIdx = idx;
              if (modeBtn) {
                modeBtn.textContent = isHi ? 'टॉपिक-दर-टॉपिक' : 'Topic-by-Topic';
                modeBtn.setAttribute('aria-pressed', 'true');
              }
              renderChapter(payload);
            },
          }));
        });

        reader.appendChild(el('div', { class: 'topic-stepper-card' },
          el('div', { class: 'topic-stepper-top' },
            el('div', { class: 'topic-stepper-label' },
              el('span', { text: canStep ? (isHi ? `टॉपिक ${activeTopicIdx + 1} / ${topics.length}` : `Topic ${activeTopicIdx + 1} of ${topics.length}`) : (isHi ? `पूरा अध्याय (${topics.length} टॉपिक)` : `Full Chapter (${topics.length} Topics)`) }),
              el('span', { class: 'topic-step-pct', text: `${pct}%` })
            ),
            el('button', {
              type: 'button',
              class: 'btn btn-sm',
              text: canStep ? (isHi ? 'पूरा अध्याय स्क्रॉल' : 'Full Chapter Scroll') : (isHi ? 'टॉपिक-दर-टॉपिक मोड' : 'Topic-by-Topic Mode'),
              onclick: () => {
                topicMode = !topicMode;
                if (modeBtn) {
                  modeBtn.textContent = topicMode ? (isHi ? 'टॉपिक-दर-टॉपिक' : 'Topic-by-Topic') : (isHi ? 'पूरा अध्याय' : 'Full Chapter');
                  modeBtn.setAttribute('aria-pressed', topicMode ? 'true' : 'false');
                }
                renderChapter(payload);
              },
            })
          ),
          el('div', { class: 'topic-progress-track' }, fill),
          pillRail
        ));
      }

      // Main Notes Prose Card (Sanitized DOM + KaTeX) — Full Notes panel
      const proseCard = el('div', {
        class: `card notes-prose chapter-panel${isUrdu ? ' rtl-urdu urdu-text' : ''}`,
        'data-chapter-tab': 'fullnotes',
        hidden: false,
        dir: isUrdu ? 'rtl' : null,
        lang: isUrdu ? 'ur' : medium,
      });
      if (canStep && activeTopic) {
        proseCard.appendChild(activeTopic.fragmentNode.cloneNode(true));
      } else {
        for (const t of topics) {
          proseCard.appendChild(t.fragmentNode.cloneNode(true));
        }
      }

      if (canStep) {
        const navBar = el('div', { class: 'topic-bottom-nav' },
          el('button', {
            type: 'button',
            class: 'btn btn-sm',
            disabled: activeTopicIdx <= 0,
            text: isHi ? '← पिछला टॉपिक' : '← Prev Topic',
            onclick: () => { if (activeTopicIdx > 0) { activeTopicIdx--; renderChapter(payload); window.scrollTo({ top: 120, behavior: 'smooth' }); } },
          }),
          el('span', { class: 'muted', text: activeTopic.title }),
          el('button', {
            type: 'button',
            class: 'btn btn-primary btn-sm',
            disabled: activeTopicIdx >= topics.length - 1,
            text: isHi ? 'अगला टॉपिक →' : 'Next Topic →',
            onclick: () => { if (activeTopicIdx < topics.length - 1) { activeTopicIdx++; renderChapter(payload); window.scrollTo({ top: 120, behavior: 'smooth' }); } },
          })
        );
        proseCard.appendChild(navBar);
      }

      reader.appendChild(proseCard);
      renderMathInContainer(proseCard);

      // Inline Tier-Wise Recall Questions (Foundation, Board, NEET, JEE) — inside Full Notes panel
      const allChapterMcqs = Array.isArray(ch.mcqs) ? ch.mcqs : [];
      const activeTier = tierSel.value || inlineTierFilter;
      const scopedAllTiers = filterInlineMcqs(allChapterMcqs, canStep ? activeTopic : null, '');
      const visibleMcqs = activeTier ? scopedAllTiers.filter((m) => mcqTierOf(m) === activeTier) : scopedAllTiers;

      const tierCounts = { all: scopedAllTiers.length, foundation: 0, board: 0, neet: 0, jee: 0 };
      scopedAllTiers.forEach((m) => { const k = mcqTierOf(m); tierCounts[k] = (tierCounts[k] || 0) + 1; });

      const recallShell = el('section', { class: 'inline-recall-shell', 'data-chapter-tab': 'fullnotes' });
      const tierRail = el('div', { class: 'tier-seg-rail', role: 'tablist', 'aria-label': 'Recall Tier Filter' });
      for (const [key, label] of [
        ['', isHi ? 'सभी स्तर' : 'All Tiers'],
        ['foundation', isHi ? 'फ़ाउंडेशन' : 'Foundation'],
        ['board', isHi ? 'बोर्ड' : 'Board'],
        ['neet', 'NEET'],
        ['jee', 'JEE'],
      ]) {
        const cnt = key === '' ? tierCounts.all : tierCounts[key];
        tierRail.appendChild(el('button', {
          type: 'button',
          class: `tier-seg-btn${activeTier === key ? ' is-active' : ''}`,
          text: `${label} (${cnt})`,
          onclick: () => {
            inlineTierFilter = key;
            if (tierSel) tierSel.value = key;
            renderChapter(payload);
          },
        }));
      }

      recallShell.appendChild(el('div', { class: 'section-head', style: 'margin-bottom:4px;' },
        el('div', {},
          el('p', { class: 'eyebrow', text: isHi ? 'इनलाइन रिकॉल जाँच' : 'Inline Topic Recall Check' }),
          el('h3', { style: 'margin:0;', text: canStep ? `${activeTopic.title} · (${visibleMcqs.length} MCQs)` : `${isHi ? 'अध्याय अभ्यास प्रश्न' : 'Chapter Recall Practice'} (${visibleMcqs.length} MCQs)` })
        ),
        tierRail
      ));

      if (visibleMcqs.length === 0) {
        recallShell.appendChild(el('p', {
          class: 'muted',
          text: isHi
            ? 'इस टॉपिक और परीक्षा स्तर के लिए कोई प्रश्न नहीं मिला। अन्य स्तर चुनें या फुल CBT टेस्ट चलाएँ।'
            : 'No recall MCQs matched this topic & tier combination. Switch tier above or practice all chapter tiers.',
        }));
      } else {
        visibleMcqs.slice(0, 20).forEach((m, idx) => {
          const qText = isHi ? (m.question || m.questionEn) : (m.questionEn || m.question);
          const opts = (isHi ? (m.options || m.optionsEn) : (m.optionsEn || m.options)) || [];
          const expl = isHi ? (m.explanation || m.explanationEn || '') : (m.explanationEn || m.explanation || '');
          const mTier = mcqTierOf(m).toUpperCase();

          const qNode = el('strong');
          renderSafeInline(qNode, qText || '');
          const feedback = el('p', { class: 'status' });
          const card = el('div', { class: 'card mcq-card stack' },
            el('div', { class: 'actions', style: 'justify-content:space-between;' },
              el('span', { class: 'muted', text: `Q${idx + 1}${m.topicCode ? ` · Topic ${m.topicCode}` : ''}${m.year ? ` · ${m.year}` : ''}` }),
              el('span', { class: 'badge', text: mTier })
            ),
            qNode
          );

          const optBtns = [];
          opts.forEach((opt, oi) => {
            const btn = el('button', {
              type: 'button',
              class: 'opt-btn',
              onclick: () => {
                const ok = oi === Number(m.correctIndex);
                optBtns.forEach((b, bi) => {
                  b.classList.remove('is-selected', 'is-correct', 'is-wrong');
                  if (bi === Number(m.correctIndex)) b.classList.add('is-correct');
                  else if (bi === oi && !ok) b.classList.add('is-wrong');
                });
                feedback.className = ok ? 'answer-ok' : 'answer-bad';
                const prefix = ok ? (isHi ? 'सही उत्तर! ' : 'Correct! ') : (isHi ? `गलत (सही: ${String.fromCharCode(65 + Number(m.correctIndex))}). ` : `Incorrect (Answer: ${String.fromCharCode(65 + Number(m.correctIndex))}). `);
                renderSafeInline(feedback, `${prefix}${expl}`);
              },
            });
            renderSafeInline(btn, `${String.fromCharCode(65 + oi)}. ${opt}`);
            optBtns.push(btn);
            card.appendChild(btn);
          });
          card.appendChild(feedback);
          recallShell.appendChild(card);
        });
      }

      reader.appendChild(recallShell);

      // --- Additional chapter section panels (hidden by default, shown via tabs) ---
      const defsPanel = renderDefinitionsSection(ch, isHi);
      if (defsPanel) reader.appendChild(defsPanel);

      const tablesPanel = renderTablesSection(ch, isHi);
      if (tablesPanel) reader.appendChild(tablesPanel);

      const diagramPanel = renderDiagramSection(ch, isHi, isUrdu);
      if (diagramPanel) reader.appendChild(diagramPanel);

      const subjectivePanel = renderSubjectiveSection(ch, isHi);
      if (subjectivePanel) reader.appendChild(subjectivePanel);

      const expectedPanel = renderExpected2027Section(ch, isHi);
      if (expectedPanel) reader.appendChild(expectedPanel);

      const allMcqsPanel = renderAllMcqsSection(ch, isHi);
      if (allMcqsPanel) reader.appendChild(allMcqsPanel);
    }

    async function refreshSubjectsForClass(preferredSubject = '') {
      try {
        const res = await api(`/api/subjects?class=${encodeURIComponent(cls.value)}`);
        const list = res.subjects || [];
        if (list.length > 0) {
          const prev = preferredSubject || subj.value;
          clear(subj);
          for (const s of list) {
            const label = medium === 'hi' ? `${s.h || s.e} (${s.e || s.i})` : `${s.e || s.h}`;
            subj.appendChild(el('option', { value: s.i, text: label }));
          }
          if (Array.from(subj.options).some((o) => o.value === prev)) {
            subj.value = prev;
          }
        }
      } catch (_e) { /* keep existing options */ }
    }

    async function refreshChaptersAndTopics(preferredCh = '') {
      try {
        const tax = await api(`/api/taxonomy?class=${encodeURIComponent(cls.value)}&subject=${encodeURIComponent(subj.value)}`);
        const chaptersMap = tax.chapters || {};
        currentChaptersMeta = Array.isArray(tax.chaptersMeta) ? tax.chaptersMeta : [];

        const prevCh = preferredCh || chSel.value || '1';
        clear(chSel);
        if (currentChaptersMeta.length > 0) {
          for (const cm of currentChaptersMeta) {
            const chLabel = medium === 'hi' ? (cm.titleHi || cm.titleEn) : (cm.titleEn || cm.titleHi);
            chSel.appendChild(el('option', { value: String(cm.id), text: `Ch ${cm.id}: ${chLabel}` }));
          }
        } else {
          const chKeys = Object.keys(chaptersMap);
          for (const k of (chKeys.length ? chKeys : ['1'])) {
            chSel.appendChild(el('option', { value: k, text: `Chapter ${k}` }));
          }
        }
        if (Array.from(chSel.options).some((o) => o.value === String(prevCh))) {
          chSel.value = String(prevCh);
        }

        clear(topicSel);
        topicSel.appendChild(el('option', { value: '', text: medium === 'hi' ? 'सभी टॉपिक' : 'All Topics' }));
        const topicList = chaptersMap[chSel.value] || [];
        for (const t of topicList) {
          topicSel.appendChild(el('option', {
            value: t.id,
            text: `${t.code || ''} ${medium === 'hi' ? (t.titleHi || t.titleEn) : (t.titleEn || t.titleHi)}`,
          }));
        }
      } catch (_e) { /* keep defaults */ }
    }

    async function loadChapter() {
      setStatus('notesStatus', medium === 'hi' ? 'अध्याय लोड हो रहा है...' : 'Loading chapter...');
      try {
        const qs = new URLSearchParams({
          class: cls.value,
          subject: subj.value,
          id: chSel.value || '1',
        });
        if (topicSel.value) qs.set('topicId', topicSel.value);
        // Only lock server tier filter if user explicitly chose a non-empty dropdown while in Full Chapter mode
        const data = await api(`/api/chapter?${qs.toString()}`);
        lastChapterData = data;
        activeTopicIdx = 0;
        renderChapter(data);
        setStatus('notesStatus', medium === 'hi' ? 'नोट्स व टॉपिक अभ्यास लोड हुए।' : 'Chapter & topic recall loaded.', 'ok');
      } catch (err) {
        clear(reader);
        reader.appendChild(el('div', { class: 'card empty-state', text: err.message }));
        setStatus('notesStatus', err.message, 'error');
      }
    }

    document.getElementById('loadChapterBtn')?.addEventListener('click', loadChapter);
    cls.addEventListener('change', async () => {
      await refreshSubjectsForClass();
      await refreshChaptersAndTopics('1');
      await loadChapter();
    });
    subj.addEventListener('change', async () => {
      await refreshChaptersAndTopics('1');
      await loadChapter();
    });
    chSel.addEventListener('change', async () => {
      await refreshChaptersAndTopics(chSel.value);
      await loadChapter();
    });
    topicSel.addEventListener('change', () => {
      if (lastChapterData) renderChapter(lastChapterData);
    });
    tierSel.addEventListener('change', () => {
      inlineTierFilter = tierSel.value;
      if (lastChapterData) renderChapter(lastChapterData);
    });
    modeBtn?.addEventListener('click', () => {
      topicMode = !topicMode;
      modeBtn.textContent = topicMode ? (medium === 'hi' ? 'टॉपिक-दर-टॉपिक' : 'Topic-by-Topic') : (medium === 'hi' ? 'पूरा अध्याय' : 'Full Chapter');
      modeBtn.setAttribute('aria-pressed', topicMode ? 'true' : 'false');
      if (lastChapterData) renderChapter(lastChapterData);
    });

    document.getElementById('langToggleBtn')?.addEventListener('click', () => {
      medium = medium === 'hi' ? 'en' : 'hi';
      try { localStorage.setItem('abhyas_lang', medium); } catch { /* ignore */ }
      applyGlobalLang();
      if (lastChapterData) renderChapter(lastChapterData);
      refreshChaptersAndTopics(chSel.value);
      window.dispatchEvent(new CustomEvent('abhyas:lang', { detail: { lang: medium } }));
    });
    document.getElementById('notesPrintBtn')?.addEventListener('click', () => { window.print(); });
    window.addEventListener('abhyas:lang', () => {
      if (lastChapterData) renderChapter(lastChapterData);
      refreshChaptersAndTopics(chSel.value);
    });

    document.getElementById('bookmarkChapterBtn')?.addEventListener('click', async () => {
      if (!authToken && !currentUser) { openAuthModal(); return; }
      if (!lastChapterData) return;
      const ch = lastChapterData.chapter || {};
      try {
        await api('/api/progress/sync', {
          method: 'POST',
          body: {
            bookmarks: [{
              itemKey: `${lastChapterData.class}:${lastChapterData.subjectId}:${lastChapterData.chapterId}`,
              classId: lastChapterData.class,
              subjectId: lastChapterData.subjectId,
              chapterId: lastChapterData.chapterId,
              title: ch.titleEnglish || ch.titleHindi || `Chapter ${lastChapterData.chapterId}`,
            }],
          },
        });
        toast(medium === 'hi' ? 'अध्याय बुकमार्क किया गया।' : 'Chapter bookmarked.', 'ok');
        setStatus('notesStatus', 'Chapter bookmarked to your account.', 'ok');
      } catch (err) {
        setStatus('notesStatus', err.message, 'error');
      }
    });

    (async () => {
      await refreshSubjectsForClass(urlSubj);
      await refreshChaptersAndTopics(urlCh || '1');
      await loadChapter();
    })();
  }

  // ---------------- CBT Exam ----------------

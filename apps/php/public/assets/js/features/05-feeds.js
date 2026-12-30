  // ---------------- Official Feeds & Ebooks ----------------
  function initFeeds() {
    const { api, el, clear, setStatus } = ctx();
    const box = document.getElementById('feedsContent');
    let activeTab = 'notices';
    let feedsAbort = null;
    const tabCache = {};

    const decodeText = (v) => (ctx().decodeHtmlEntities ? ctx().decodeHtmlEntities(v) : String(v ?? ''));
    let activeEbookClass = 'all';

    function isBrokenNoticeTitle(title) {
      const t = String(title || '').trim();
      return !t || /^(?:view|download)\s*\([^)]*\)\s*$/i.test(t);
    }

    function resolveNoticeYear(rawTitle, url, fallbackYear) {
      const title = String(rawTitle || '');
      const u = String(url || '');
      const explicitExam = title.match(/\b(?:JEE|NEET|CBSE|BSEB|NTA)[\s\-–—()A-Za-z]*(202[0-9]|203[0-5])\b/i)
        || title.match(/\b(202[0-9]|203[0-5])\s*(?:Session|Re-?Exam|Result|Admit|Bulletin|Syllabus)/i);
      if (explicitExam) return explicitExam[1];
      const upMatch = u.match(/\/uploads\/(20\d{2})\//);
      if (upMatch) return upMatch[1];
      const anyYear = title.match(/\b(202[0-9]|203[0-5])\b/);
      if (anyYear) return anyYear[1];
      return String(fallbackYear || '');
    }

    function formatOfficialNoticeTitle(item, tab, yr) {
      let t = decodeText(item.title || '').replace(/\s+/g, ' ').trim();
      if (/^(?:f\.?a\.?q\.?s?|information bulletin|syllabus|public notice)$/i.test(t)) {
        const exam = tab === 'neet' ? 'NEET (UG)' : 'JEE (Main)';
        t = `${exam} ${yr ? yr + ' — ' : ''}${t}`;
      }
      return t;
    }

    function getEbookClassBucket(subjId, info) {
      const id = String(subjId || '').toLowerCase();
      const title = `${info?.bookTitleEn || ''} ${info?.bookTitleHi || ''}`;
      if (/(?:^|\D)(?:cb|bseb)?12$/.test(id) || /Class\s*12|कक्षा\s*12/i.test(title) || ['biology', 'physics', 'chemistry', 'mathematics', 'hindi', 'english', 'urdu'].includes(id)) return '12';
      if (/(?:^|\D)(?:cb|bseb)?11$/.test(id) || /Class\s*11|कक्षा\s*11/i.test(title)) return '11';
      if (/10$/.test(id) || /Class\s*10|कक्षा\s*10/i.test(title)) return '10';
      if (/9$/.test(id) || /Class\s*9|कक्षा\s*9/i.test(title)) return '9';
      if (/8$/.test(id) || /Class\s*8|कक्षा\s*8/i.test(title)) return '8';
      if (/7$/.test(id) || /Class\s*7|कक्षा\s*7/i.test(title)) return '7';
      if (/6$/.test(id) || /Class\s*6|कक्षा\s*6/i.test(title)) return '6';
      return 'other';
    }

    function shortEbookLabel(subjId, info, isHi) {
      const raw = decodeText(isHi ? (info.bookTitleHi || info.bookTitleEn || subjId) : (info.bookTitleEn || info.bookTitleHi || subjId));
      return raw.replace(/^NCERT\s+/i, '').replace(/^BSEB\s+/i, '').replace(/\s*\+\s*(?:BSEB|CBSE).*$/i, '').replace(/\s*—\s*.*$/, '').trim();
    }

    function renderEbooksSection(subjectsObj, isHi) {
      clear(box);
      const entries = Object.entries(subjectsObj || {});
      const classOrder = ['12', '11', '10', '9', '8', '7', '6'];
      const buckets = {};
      for (const c of classOrder) buckets[c] = [];
      for (const pair of entries) {
        const cls = getEbookClassBucket(pair[0], pair[1]);
        if (!buckets[cls]) buckets[cls] = [];
        buckets[cls].push(pair);
      }

      const bar = el('div', { class: 'card ebook-filter-bar' });
      const filterRow = el('div', { class: 'ebook-filter-row', role: 'group', 'aria-label': isHi ? 'कक्षा फ़िल्टर' : 'Class Filter' });
      const addFilterBtn = (key, label) => {
        const btn = el('button', {
          type: 'button',
          class: `btn btn-sm ${activeEbookClass === key ? 'btn-primary is-active' : 'btn-ghost'}`,
          'data-ebook-class': key,
          'aria-pressed': activeEbookClass === key ? 'true' : 'false',
          text: label,
        });
        btn.addEventListener('click', () => {
          activeEbookClass = key;
          renderEbooksSection(subjectsObj, isHi);
        });
        filterRow.appendChild(btn);
      };
      addFilterBtn('all', isHi ? `सभी (${entries.length})` : `All (${entries.length})`);
      for (const c of classOrder) {
        if (buckets[c] && buckets[c].length) {
          addFilterBtn(c, isHi ? `कक्षा ${c} (${buckets[c].length})` : `Class ${c} (${buckets[c].length})`);
        }
      }
      bar.appendChild(filterRow);

      const filtered = activeEbookClass === 'all' ? entries : (buckets[activeEbookClass] || []);
      const jumpRow = el('div', { class: 'ebook-jump-row', 'aria-label': isHi ? 'त्वरित जंप लिंक' : 'Quick Jump Links' });
      jumpRow.appendChild(el('span', { class: 'muted ebook-jump-label', text: isHi ? 'त्वरित जंप:' : 'Quick jump:' }));
      if (activeEbookClass === 'all') {
        for (const c of classOrder) {
          if (buckets[c] && buckets[c].length) {
            jumpRow.appendChild(el('a', {
              class: 'badge badge-accent',
              href: `#ebook-class-${c}`,
              text: isHi ? `कक्षा ${c} ↓` : `Class ${c} ↓`,
            }));
          }
        }
      } else {
        for (const [subjId, info] of filtered) {
          jumpRow.appendChild(el('a', {
            class: 'badge badge-accent',
            href: `#ebook-subj-${subjId}`,
            text: shortEbookLabel(subjId, info, isHi),
          }));
        }
      }
      bar.appendChild(jumpRow);
      box.appendChild(bar);

      const renderClassGroup = (clsKey, groupEntries) => {
        if (!groupEntries.length) return;
        if (activeEbookClass === 'all') {
          box.appendChild(el('div', { class: 'ebook-class-anchor', id: `ebook-class-${clsKey}` },
            el('h3', { text: isHi ? `कक्षा ${clsKey} पाठ्यपुस्तकें (${groupEntries.length})` : `Class ${clsKey} Textbooks (${groupEntries.length})` })
          ));
        }
        for (const [subjId, info] of groupEntries) {
          const list = el('div', { class: 'stack' });
          const chapters = Array.isArray(info.chapters) ? info.chapters : [];
          const needsSource = info.mappingStatus === 'needs-source' || chapters.length === 0;
          if (needsSource) {
            list.appendChild(el('div', { class: 'row-item' },
              el('div', {},
                el('span', { class: 'badge', text: isHi ? 'स्रोत प्रतीक्षारत' : 'Pending Source' }),
                el('p', {
                  class: 'muted',
                  text: decodeText(info.sourceNote || (isHi
                    ? 'इस पाठ्यपुस्तक के सत्यापित अध्याय-वार आधिकारिक PDF अभी उपलब्ध नहीं हैं।'
                    : 'Official per-chapter PDFs for this textbook are pending source verification.'))
                })
              )
            ));
          } else {
            for (const ch of chapters.slice(0, 16)) {
              const hiUrl = safeUrl(ch.urlHi);
              const enUrl = safeUrl(ch.urlEn);
              list.appendChild(el('div', { class: 'row-item' },
                el('span', { text: `${isHi ? 'अध्याय' : 'Ch'} ${ch.ch}: ${decodeText(isHi ? (ch.titleHi || ch.titleEn || '') : (ch.titleEn || ch.titleHi || ''))}` }),
                el('div', { class: 'actions no-print' },
                  hiUrl ? el('a', { class: 'btn btn-sm btn-ghost', href: hiUrl, target: '_blank', rel: 'noopener noreferrer', text: isHi ? 'हिंदी PDF' : 'Hindi PDF' }) : null,
                  enUrl ? el('a', { class: 'btn btn-sm', href: enUrl, target: '_blank', rel: 'noopener noreferrer', text: isHi ? 'अंग्रेज़ी PDF' : 'English PDF' }) : null
                )
              ));
            }
          }
          box.appendChild(el('div', { class: 'card notice-card stack', id: `ebook-subj-${subjId}` },
            el('h3', { text: decodeText(isHi ? (info.bookTitleHi || info.bookTitleEn || subjId) : (info.bookTitleEn || info.bookTitleHi || subjId)) }),
            list
          ));
        }
      };

      if (activeEbookClass === 'all') {
        for (const c of classOrder) renderClassGroup(c, buckets[c] || []);
        if (buckets.other && buckets.other.length) renderClassGroup('other', buckets.other);
      } else {
        renderClassGroup(activeEbookClass, filtered);
      }
      setStatus('feedsStatus', isHi ? `${filtered.length} आधिकारिक पाठ्यपुस्तक संग्रह लोड हुए` : `Loaded ${filtered.length} official textbook collections`, 'ok');
    }

    function applyFeedsStaticI18n() {
      const lang = ctx().getLang ? ctx().getLang() : 'en';
      const isHi = lang === 'hi';
      const eyebrow = document.getElementById('feedsEyebrow');
      if (eyebrow) eyebrow.textContent = isHi ? 'सत्यापित अपडेट और पाठ्यपुस्तकें' : 'Verified Updates & Textbooks';
      const tabLabels = {
        notices: isHi ? 'BSEB 2027 सूचनाएँ' : 'BSEB 2027 Notices',
        cbse: isHi ? 'CBSE एवं प्रवेश सूचनाएँ' : 'CBSE & Entrance Notices',
        jee: isHi ? 'JEE आधिकारिक फ़ीड' : 'JEE Official Feed',
        neet: isHi ? 'NEET आधिकारिक फ़ीड' : 'NEET Official Feed',
        ebooks: isHi ? 'आधिकारिक ईबुक' : 'Official Ebooks',
      };
      document.querySelectorAll('[data-feed-tab]').forEach((b) => {
        const key = b.dataset.feedTab;
        if (key && tabLabels[key]) b.textContent = tabLabels[key];
      });
    }

    async function loadTab(tab) {
      activeTab = tab;
      if (feedsAbort) feedsAbort.abort();
      feedsAbort = new AbortController();
      const { signal } = feedsAbort;

      applyFeedsStaticI18n();
      document.querySelectorAll('[data-feed-tab]').forEach((b) => {
        const active = b.dataset.feedTab === tab;
        b.classList.toggle('is-active', active);
        b.setAttribute('aria-selected', active ? 'true' : 'false');
        b.setAttribute('tabindex', active ? '0' : '-1');
      });
      clear(box);
      const lang = ctx().getLang ? ctx().getLang() : 'en';
      const isHi = lang === 'hi';
      setStatus('feedsStatus', isHi ? 'आधिकारिक फ़ीड लोड हो रही है...' : 'Loading official feed...');
      try {
        const apiType = tab === 'notices' ? 'bseb' : tab;
        let res = tabCache[apiType];
        if (!res) {
          res = await api(`/api/feeds/official?type=${encodeURIComponent(apiType)}`, { signal });
          if (signal.aborted) return;
          tabCache[apiType] = res;
        }
        const d = res.data;
        let loadedCount = 0;

        if ((tab === 'notices' || tab === 'bseb' || tab === 'cbse') && Array.isArray(d)) {
          const items = d.filter((n) => {
            if (!n || typeof n !== 'object') return false;
            if (n.status === 'trash' || n.deletedAt) return false;
            const scope = String(n.scope || '').toLowerCase();
            if (tab === 'notices' || tab === 'bseb') return !scope || scope === 'bseb';
            return scope && scope !== 'bseb';
          });
          loadedCount = items.length;
          if (!items.length) {
            box.appendChild(el('div', { class: 'card notice-card stack' },
              el('p', { class: 'muted', text: isHi ? 'इस श्रेणी में कोई सूचना उपलब्ध नहीं है।' : 'No notices available in this category yet.' })
            ));
          }
          for (const n of items) {
            const href = safeUrl(n.url || n.pdfUrl);
            const title = decodeText(isHi ? (n.titleHi || n.titleEn || '') : (n.titleEn || n.titleHi || ''));
            const summary = decodeText(isHi ? (n.summaryHi || n.summaryEn || '') : (n.summaryEn || n.summaryHi || ''));
            box.appendChild(el('div', { class: 'card notice-card stack' },
              el('div', { class: 'actions' },
                el('span', { class: 'badge', text: decodeText(n.category || (isHi ? 'सूचना' : 'Notice')) }),
                el('span', { class: 'muted', text: `${n.issuedDate ? formatDateMedium(n.issuedDate, lang) : ''}${n.circularNo ? ` · ${decodeText(n.circularNo)}` : ''}` })
              ),
              el('h3', { text: title }),
              el('p', { class: 'muted', text: summary }),
              href ? el('a', { class: 'btn btn-sm', href, target: '_blank', rel: 'noopener noreferrer', text: isHi ? 'आधिकारिक परिपत्र खोलें' : 'Open Official Circular' }) : null
            ));
          }
          setStatus('feedsStatus', isHi ? `${loadedCount} आधिकारिक सूचनाएँ लोड हुईं` : `Loaded ${loadedCount} official notices`, 'ok');
        } else if ((tab === 'jee' || tab === 'neet') && d) {
          if (d.history) {
            const vals = Object.values(d.history).filter((v) => typeof v === 'string').map(decodeText);
            if (vals.length) box.appendChild(el('div', { class: 'card' }, el('p', { class: 'muted', text: vals.join(' · ') })));
          }
          const seen = new Set();
          const cleaned = [];
          for (const item of (d.notifications || [])) {
            const rawTitle = decodeText(item.title || '').replace(/\s+/g, ' ').trim();
            if (isBrokenNoticeTitle(rawTitle)) continue;
            const href = safeUrl(item.url);
            const yr = resolveNoticeYear(rawTitle, href, item.year);
            const title = formatOfficialNoticeTitle(item, tab, yr);
            const key = `${title.toLowerCase()}::${href || yr}`;
            if (seen.has(key)) continue;
            seen.add(key);
            cleaned.push({ ...item, title, year: yr, href });
          }
          const items = cleaned.slice(0, 30);
          loadedCount = items.length;
          for (const item of items) {
            box.appendChild(el('div', { class: 'card notice-card row-item' },
              el('div', { class: 'notice-meta' },
                el('strong', { text: item.title || (isHi ? 'आधिकारिक सूचना' : 'Official Notice') }),
                el('p', { class: 'muted', text: `${item.year || ''} · ${decodeText(item.source || '')}` })
              ),
              item.href ? el('a', { class: 'btn btn-sm btn-primary', href: item.href, target: '_blank', rel: 'noopener noreferrer', text: isHi ? 'PDF खोलें' : 'Open PDF' }) : null
            ));
          }
          setStatus('feedsStatus', isHi ? `${loadedCount} आधिकारिक सूचनाएँ लोड हुईं` : `Loaded ${loadedCount} official notices`, 'ok');
        } else if (tab === 'ebooks' && d && d.subjects) {
          loadedCount = Object.keys(d.subjects).length;
          renderEbooksSection(d.subjects, isHi);
        } else {
          setStatus('feedsStatus', isHi ? 'आधिकारिक फ़ीड लोड हुई।' : 'Official feed loaded.', 'ok');
        }
      } catch (err) {
        if (err && err.name === 'AbortError') return;
        setStatus('feedsStatus', err.message, 'error');
      }
    }

    document.querySelectorAll('[data-feed-tab]').forEach((btn) => {
      btn.addEventListener('click', () => loadTab(btn.dataset.feedTab));
    });
    window.addEventListener('abhyas:lang', () => loadTab(activeTab));
    loadTab(activeTab);
  }

package com.abhyasos.prep.print

import com.abhyasos.prep.PrintOptimizerState
import java.util.Locale

internal object PrintScriptBuilder {

    private const val STD_PX_PER_MM = 96.0f / 25.4f

    internal val RECALL_STOPWORDS: Set<String> = linkedSetOf(
        "the", "and", "for", "with", "from", "into", "that", "this", "their", "about",
        "between", "based", "basic", "part", "unit", "units", "chapter", "ncert", "bseb", "class",
        "what", "which", "when", "where", "how", "why", "who", "does", "are", "was", "were",
        "following", "value", "values", "find", "given", "two", "three", "one", "main", "formula",
        "dimensional", "dimension", "define", "state", "write", "explain", "type", "types",
        "properties", "property", "law", "introduction", "overview", "example", "examples",
        "solved", "exercise", "final", "summary", "topic", "section", "question", "questions", "answer",
        "ratio", "equal", "due", "body", "point", "space", "free", "form", "placed",
        "electric", "charge", "field", "effect", "system", "multiple", "uniform", "external",
        "एवं", "और", "के", "का", "की", "में", "पर", "से", "को", "द्वारा", "एक", "तथा",
        "है", "हैं", "था", "थे", "होता", "होती", "होते", "किया", "जाता", "क्या", "कौन", "कैसे",
        "क्यों", "निम्न", "निम्नलिखित", "लिए", "साथ", "सभी", "नहीं", "मात्रक", "विमा", "विमीय",
        "सूत्र", "मान", "अध्याय", "टॉपिक", "भूमिका", "परिचय", "उदाहरण", "अभ्यास", "प्रश्न",
        "गुण", "नियम", "परिभाषा", "सही", "बीच", "क्रमशः", "रूप", "अंतिम",
        "اور", "کے", "کی", "کا", "میں", "پر", "سے", "کو", "ہے", "ہیں", "ایک", "کیا", "نہیں"
    )

    internal data class TopicMcqCandidate(
        val question: String,
        val explanation: String = "",
        val options: List<String>,
        val correctIndex: Int = 0,
        val topicId: String = "",
        val topicCode: String = ""
    )

    internal fun stripTopicHtml(raw: String): String = raw
        .replace(Regex("<[^>]*>"), " ")
        .replace(Regex("""\\[a-zA-Z]+"""), " ")
        .replace(Regex("[{}\$]"), " ")
        .replace(Regex("\\s+"), " ")
        .trim()

    internal fun tokenizeTopicRecallTitle(rawTitle: String): List<String> =
        stripTopicHtml(rawTitle)
            .lowercase(Locale.US)
            .replace(Regex("[^a-z0-9\\u0900-\\u097f\\u0600-\\u06ff]+"), " ")
            .trim()
            .split(Regex("\\s+"))
            .filter { it.length >= 4 && it !in RECALL_STOPWORDS }
            .distinct()

    internal fun topicQuestionKey(question: String): String {
        val s = stripTopicHtml(question).lowercase(Locale.US)
        var h = 2166136261L
        for (ch in s) {
            h = h xor ch.code.toLong()
            h = (h * 16777619L) and 0xFFFFFFFFL
        }
        return "${h.toString(36)}:${s.length}"
    }

    internal fun pickStrictTopicMcqs(
        mcqs: List<TopicMcqCandidate>,
        topicTitle: String,
        topicId: String = "",
        topicCode: String = "",
        isPyq: Boolean = false,
        usedKeys: MutableSet<String> = mutableSetOf()
    ): List<TopicMcqCandidate> {
        if (isPyq) return emptyList()
        val pool = mcqs.filter { it.options.isNotEmpty() }
        if (pool.isEmpty()) return emptyList()
        val words = tokenizeTopicRecallTitle(topicTitle)
        val tId = topicId.trim()
        val tCode = topicCode.trim()

        data class Scored(val item: TopicMcqCandidate, val score: Int, val idx: Int, val key: String, val seen: Boolean)

        val scored = mutableListOf<Scored>()
        pool.forEachIndexed { idx, m ->
            val mId = m.topicId.trim()
            val mCode = m.topicCode.trim()
            val exactId = tId.isNotEmpty() && mId.isNotEmpty() && tId == mId
            val exactCode = tCode.isNotEmpty() && mCode.isNotEmpty() && (mCode == tCode || mCode.startsWith("$tCode."))
            val taggedOther = (tId.isNotEmpty() && mId.isNotEmpty() && mId != tId) ||
                (tCode.isNotEmpty() && mCode.isNotEmpty() && mCode != tCode && !mCode.startsWith("$tCode."))

            var score = 0
            if (exactId || exactCode) {
                score += 100
            } else if (taggedOther) {
                return@forEachIndexed
            } else {
                val hay = stripTopicHtml("${m.question} ${m.explanation}").lowercase(Locale.US)
                for (w in words) {
                    if (hay.contains(w)) score += 3
                }
                if (score < 3) return@forEachIndexed
            }
            val qk = topicQuestionKey(m.question)
            scored.add(Scored(m, score, idx, qk, qk in usedKeys))
        }

        scored.sortWith(compareBy<Scored>({ it.seen }, { -it.score }, { it.idx }))
        val picked = mutableListOf<TopicMcqCandidate>()
        val pickedKeys = HashSet<String>()
        for (entry in scored) {
            if (picked.size >= 3) break
            if (entry.key in pickedKeys) continue
            picked.add(entry.item)
            pickedKeys.add(entry.key)
            usedKeys.add(entry.key)
        }
        return picked
    }

    private fun buildRecallStopwordsJsLiteral(): String =
        RECALL_STOPWORDS.joinToString(",") { "'${it.replace("'", "\\'")}':1" }

    fun buildInlineScript(state: PrintOptimizerState, cssPxPerMmX: Float, enableMobileTopicMode: Boolean = false): String {
        val wMm = state.orientation.widthMm
        val hMm = state.orientation.heightMm
        val cols = state.effectiveColumns
        val logicalWidthPx = String.format(Locale.US, "%.2f", wMm * STD_PX_PER_MM)
        val logicalHeightPx = String.format(Locale.US, "%.2f", hMm * STD_PX_PER_MM)
        val isRealScale = if (state.realPhysicalScale) "true" else "false"

        return """
            window.notesPaginationReady = false;
            window.notesPaginationPageCount = 0;
            function openNativePhotoPicker(btn) {
              var slot = btn.closest('.diagram-slot');
              if (!slot) return;
              if (!slot.id) slot.id = 'slot-' + Math.random().toString(36).slice(2, 9);
              if (window.AndroidBridge && window.AndroidBridge.pickDiagramImage) {
                window.AndroidBridge.pickDiagramImage(slot.id);
              } else if (window.AndroidBridge && window.AndroidBridge.pickDiagramPhoto) {
                window.AndroidBridge.pickDiagramPhoto(slot.id);
              }
            }
            function applyDiagramPhoto(slotId, dataUrl) {
              document.querySelectorAll('.diagram-slot').forEach(function(slot) {
                if (slot.id === slotId || slot.getAttribute('data-origin-id') === slotId) {
                  var svgWrap = slot.querySelector('.diagram-svg-wrap');
                  var img = slot.querySelector('img.ncert-custom-img');
                  var resetBtn = slot.querySelector('.btn-img-reset');
                  if (img) { img.src = dataUrl; img.style.display = 'block'; }
                  if (svgWrap) svgWrap.style.display = 'none';
                  if (resetBtn) resetBtn.style.display = 'inline-block';
                }
              });
            }
            window.replaceDiagramImage = applyDiagramPhoto;
            function restoreDiagramSvg(btn) {
              var slot = btn.closest('.diagram-slot');
              if (!slot) return;
              var targetId = slot.id || slot.getAttribute('data-origin-id');
              document.querySelectorAll('.diagram-slot').forEach(function(s) {
                if (s.id === targetId || s.getAttribute('data-origin-id') === targetId) {
                  var svgWrap = s.querySelector('.diagram-svg-wrap');
                  var img = s.querySelector('img.ncert-custom-img');
                  var resetBtn = s.querySelector('.btn-img-reset');
                  if (img) { img.removeAttribute('src'); img.style.display = 'none'; }
                  if (svgWrap) svgWrap.style.display = 'block';
                  if (resetBtn) resetBtn.style.display = 'none';
                }
              });
            }
            function isVisibleEl(el) {
              return !!(el && el.offsetParent !== null && !el.closest('.is-packed-hidden'));
            }
            window.jumpToNotesSection = function(target) {
              var selector = '.header-banner, .box-ncert, .sec-banner';
              if (target === 'tables') {
                selector = '.table-wrapper-block, table, .diagram-slot, svg';
              } else if (target === 'pyqs') {
                selector = '.pyq-banner, .pyq-item, .pyq-subj-item';
              }
              var all = Array.from(document.querySelectorAll(selector));
              var found = all.find(isVisibleEl) || all[0];
              if (found) {
                found.scrollIntoView({ behavior: 'smooth', block: 'start' });
                return 'ok';
              }
              return 'none';
            };
            var __searchHits = [];
            var __searchIdx = -1;
            var __lastSearchTerm = '';
            window.clearNotesSearch = function() {
              document.querySelectorAll('mark.notes-search-mark').forEach(function(m) {
                var parent = m.parentNode;
                if (!parent) return;
                parent.replaceChild(document.createTextNode(m.textContent || ''), m);
                parent.normalize();
              });
              __searchHits = [];
              __searchIdx = -1;
              __lastSearchTerm = '';
              return '0/0';
            };
            window.searchInNotes = function(rawQuery, stepDir) {
              var q = (rawQuery || '').trim();
              if (!q) return window.clearNotesSearch();
              if (q !== __lastSearchTerm) {
                window.clearNotesSearch();
                __lastSearchTerm = q;
                var lowerQ = q.toLowerCase();
                var roots = Array.from(document.querySelectorAll('.a4-sheet'));
                roots.forEach(function(root) {
                  var walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null);
                  var nodes = [];
                  var n;
                  while ((n = walker.nextNode())) {
                    if (!n.nodeValue || !n.parentElement) continue;
                    var p = n.parentElement;
                    if (p.closest('script, style, svg, .no-print, .is-packed-hidden')) continue;
                    if (n.nodeValue.toLowerCase().indexOf(lowerQ) !== -1) nodes.push(n);
                  }
                  nodes.forEach(function(txtNode) {
                    var val = txtNode.nodeValue;
                    var low = val.toLowerCase();
                    var frag = document.createDocumentFragment();
                    var cursor = 0;
                    var pos = low.indexOf(lowerQ, cursor);
                    while (pos !== -1) {
                      if (pos > cursor) frag.appendChild(document.createTextNode(val.slice(cursor, pos)));
                      var mark = document.createElement('mark');
                      mark.className = 'notes-search-mark';
                      mark.textContent = val.slice(pos, pos + q.length);
                      frag.appendChild(mark);
                      __searchHits.push(mark);
                      cursor = pos + q.length;
                      pos = low.indexOf(lowerQ, cursor);
                    }
                    if (cursor < val.length) frag.appendChild(document.createTextNode(val.slice(cursor)));
                    if (txtNode.parentNode) txtNode.parentNode.replaceChild(frag, txtNode);
                  });
                });
                __searchIdx = __searchHits.length > 0 ? 0 : -1;
              } else if (__searchHits.length > 0) {
                var dir = Number(stepDir || 1);
                __searchIdx = (__searchIdx + dir + __searchHits.length) % __searchHits.length;
              }
              __searchHits.forEach(function(m, idx) {
                if (idx === __searchIdx) {
                  m.classList.add('current');
                  m.scrollIntoView({ behavior: 'smooth', block: 'center' });
                } else {
                  m.classList.remove('current');
                }
              });
              return __searchHits.length > 0 ? ((__searchIdx + 1) + '/' + __searchHits.length) : '0/0';
            };
            window.setPdfCaptureMode = function(active) {
              if (active) {
                document.body.classList.add('pdf-export-capture');
              } else {
                document.body.classList.remove('pdf-export-capture');
              }
            };
            var logicalPageWidth = Number($logicalWidthPx);
            var logicalPageHeight = Number($logicalHeightPx);
            var physicalRulerMode = $isRealScale;
            function normalizeInlineSvg(root) {
              var svgs = Array.from(root.querySelectorAll('svg'));
              root.querySelectorAll('template').forEach(function(template) {
                svgs = svgs.concat(Array.from(template.content.querySelectorAll('svg')));
              });
              svgs.forEach(function(svg) {
                var viewBox = (svg.getAttribute('viewBox') || '').trim().split(/[\s,]+/).map(Number);
                if (viewBox.length !== 4 || !viewBox.every(Number.isFinite) || viewBox[2] <= 0 || viewBox[3] <= 0) {
                  var width = parseFloat(svg.getAttribute('width')) || 100;
                  var height = parseFloat(svg.getAttribute('height')) || 100;
                  svg.setAttribute('viewBox', '0 0 ' + width + ' ' + height);
                }
                svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
              });
            }
            function normalizeDiagramPresentation(root) {
              root.querySelectorAll('.diagram-slot').forEach(function(slot) {
                slot.querySelectorAll(
                  '.diagram-controls, .btn-img-load, .btn-img-reset, [data-ncert-load-btn], ' +
                  '[data-ncert-reset-btn], .diagram-icon, .image-badge, [data-image-badge]'
                ).forEach(function(control) {
                  control.remove();
                });
                var seenCaptions = new Set();
                slot.querySelectorAll('.diagram-caption').forEach(function(caption) {
                  caption.textContent = caption.textContent
                    .replace(/^[\s🖼️📷]+/, '')
                    .replace(/\s+/g, ' ')
                    .trim();
                  var text = caption.textContent;
                  if (!text || seenCaptions.has(text)) {
                    caption.remove();
                  } else {
                    seenCaptions.add(text);
                  }
                });
              });
            }
            window.prepareNotesForPrint = function() {
              normalizeInlineSvg(document);
              normalizeDiagramPresentation(document);
              return true;
            };
            function selectedAtomicBlocks(source) {
              var selector = '[data-pdf-block], [data-pdf-table], .diagram-slot, .table-wrapper-block, .overflow-x-auto, .svg-box, .box-vvi, .vvi-box, svg';
              var candidates = Array.from(source.querySelectorAll(selector));
              var blocks = candidates.filter(function(node) {
                return !node.parentElement.closest(selector);
              });
              if (blocks.length) return blocks;
              var root = source.querySelector('.theory-content') || source;
              if (root.children.length === 1 && /^(SECTION|DIV)$/.test(root.firstElementChild.tagName)) {
                root = root.firstElementChild;
              }
              return Array.from(root.children);
            }
            var sectionHeadingSelector = 'h2, h3, .topic-title, .section-heading';
            function hasVisibleContent(node) {
              if (node.nodeType === Node.TEXT_NODE) return !!node.nodeValue.trim();
              if (node.nodeType !== Node.ELEMENT_NODE) return false;
              if (window.getComputedStyle(node).display === 'none') return false;
              if (node.matches(sectionHeadingSelector)) return false;
              if (node.matches('img, svg, table')) return true;
              return Array.from(node.childNodes).some(hasVisibleContent);
            }
            function headingLevel(heading) {
              return heading.tagName === 'H2' ? 2 : 3;
            }
            function hasVisibleFollowingContent(heading) {
              var level = headingLevel(heading);
              var sibling = heading.nextElementSibling;
              while (sibling) {
                if (sibling.matches(sectionHeadingSelector)) {
                  if (headingLevel(sibling) <= level) return false;
                  if (hasVisibleFollowingContent(sibling)) return true;
                } else if (hasVisibleContent(sibling)) {
                  return true;
                }
                sibling = sibling.nextElementSibling;
              }
              return false;
            }
            function hideEmptySectionHeadings(root) {
              Array.from(root.querySelectorAll(sectionHeadingSelector)).forEach(function(heading) {
                heading.classList.toggle('content-filter-empty', !hasVisibleFollowingContent(heading));
              });
            }
            function makeMeasuredPage(sheet, header, footer, measurementHost, firstPage) {
              var page = document.createElement('article');
              page.className = sheet.className + ' preview-page';
              if (sheet.getAttribute('dir')) page.setAttribute('dir', sheet.getAttribute('dir'));
              if (sheet.getAttribute('lang')) page.setAttribute('lang', sheet.getAttribute('lang'));
              page.style.width = logicalPageWidth + 'px';
              page.style.height = logicalPageHeight + 'px';
              page.style.minHeight = logicalPageHeight + 'px';
              if (firstPage && header) page.appendChild(header.cloneNode(true));
              var flow = document.createElement('div');
              flow.className = 'preview-page-columns';
              page.appendChild(flow);
              if (footer) page.appendChild(footer.cloneNode(true));
              measurementHost.appendChild(page);
              var headerHeight = firstPage && header ? header.offsetHeight : 0;
              var footerHeight = footer ? footer.offsetHeight : 0;
              var style = window.getComputedStyle(page);
              var verticalPadding = parseFloat(style.paddingTop) + parseFloat(style.paddingBottom);
              var gap = 12;
              flow.style.height = Math.max(
                160,
                logicalPageHeight - verticalPadding - headerHeight - footerHeight - gap
              ) + 'px';
              return { page: page, flow: flow };
            }
            function overflowsColumns(flow, block) {
              var flowBounds = flow.getBoundingClientRect();
              var blockBounds = block.getBoundingClientRect();
              return blockBounds.left < flowBounds.left - 1 || blockBounds.right > flowBounds.right + 1;
            }
            function paginateChapter(sheet, measurementHost) {
              var source = sheet.querySelector('.notes-body-source');
              if (!source) return [];
              var header = sheet.querySelector(':scope > .header-banner');
              var footer = sheet.querySelector(':scope > .sheet-footer');
              var atomic = selectedAtomicBlocks(source);
              var pages = [];
              var pageState;
              function newPage(firstPage) {
                pageState = makeMeasuredPage(sheet, header, footer, measurementHost, firstPage);
                pages.push(pageState.page);
              }
              newPage(true);
              atomic.forEach(function(node) {
                var clone = node.cloneNode(true);
                if (clone.classList && clone.classList.contains('diagram-slot') && node.id) {
                  clone.setAttribute('data-origin-id', node.id);
                }
                if (clone.tagName && clone.tagName.toLowerCase() === 'li') {
                  var list = document.createElement('ul');
                  list.className = 'note-list';
                  list.appendChild(clone);
                  clone = list;
                }
                var flow = pageState.flow;
                flow.appendChild(clone);
                if (overflowsColumns(flow, clone) && flow.children.length > 1) {
                  flow.removeChild(clone);
                  newPage(false);
                  pageState.flow.appendChild(clone);
                }
              });
              return pages;
            }
            function decoratePage(page, index, total) {
              page.setAttribute('data-page-number', index + 1);
              page.setAttribute('data-page-total', total);
              if (index === total - 1) page.setAttribute('data-last-page', 'true');
              var footerNumber = page.querySelector('.sheet-page-number');
              if (footerNumber) footerNumber.textContent = 'Page ' + (index + 1) + ' of ' + total;
              var badge = document.createElement('div');
              badge.className = 'physical-page-badge';
              badge.textContent = 'Page ' + (index + 1) + ' of ' + total;
              if (page.classList.contains('hide-page-header')) badge.style.display = 'none';
              return badge;
            }
            function makePhysicalCard(page, index, total, host, topRuler, leftRuler) {
              var card = document.createElement('div');
              card.className = 'physical-page-card';
              var corner = document.createElement('div');
              corner.className = 'physical-page-corner no-print';
              corner.textContent = 'mm';
              var top = topRuler ? topRuler.cloneNode(true) : null;
              var left = leftRuler ? leftRuler.cloneNode(true) : null;
              var scaler = document.createElement('div');
              scaler.className = 'physical-page-scaler';
              scaler.appendChild(page);
              card.appendChild(corner);
              if (top) card.appendChild(top);
              if (left) card.appendChild(left);
              card.appendChild(scaler);
              card.appendChild(decoratePage(page, index, total));
              host.appendChild(card);
            }
            function makeFitCard(page, index, total, host) {
              var card = document.createElement('div');
              card.className = 'preview-page-card';
              var scaler = document.createElement('div');
              scaler.className = 'fit-page-scaler';
              scaler.appendChild(page);
              card.appendChild(scaler);
              card.appendChild(decoratePage(page, index, total));
              host.appendChild(card);
            }
            function updateFitPageScale() {
              if (physicalRulerMode) return;
              var stage = document.querySelector('.stage-frame');
              if (!stage) return;
              var scale = Math.min(1, stage.clientWidth / logicalPageWidth);
              document.querySelectorAll('.preview-page-card').forEach(function(card) {
                var scaler = card.querySelector('.fit-page-scaler');
                if (!scaler) return;
                scaler.style.transform = 'scale(' + scale + ')';
                scaler.style.height = (logicalPageHeight * scale) + 'px';
                card.style.width = (logicalPageWidth * scale) + 'px';
              });
            }
            function paginateDocument() {
              normalizeInlineSvg(document);
              normalizeDiagramPresentation(document);
              Array.from(document.querySelectorAll('.a4-sheet')).forEach(hideEmptySectionHeadings);
              var measurementHost = document.createElement('div');
              measurementHost.style.cssText = 'position:absolute;left:-100000px;top:0;visibility:hidden;width:' +
                logicalPageWidth + 'px;pointer-events:none;';
              document.body.appendChild(measurementHost);
              var pages = [];
              Array.from(document.querySelectorAll('.a4-sheet')).forEach(function(sheet) {
                if (sheet.getAttribute('data-toc-sheet') === 'true') {
                  sheet.classList.add('preview-page');
                  sheet.style.width = logicalPageWidth + 'px';
                  sheet.style.height = logicalPageHeight + 'px';
                  sheet.style.minHeight = logicalPageHeight + 'px';
                  pages.push(sheet);
                  return;
                }
                pages = pages.concat(paginateChapter(sheet, measurementHost));
                sheet.remove();
              });
              pages.forEach(function(page) {
                if (page.parentNode) page.parentNode.removeChild(page);
              });
              measurementHost.remove();
              var displayHost = physicalRulerMode
                ? document.getElementById('physicalPagesHost')
                : document.querySelector('.stage-frame');
              if (!displayHost) return;
              var topTemplate = document.getElementById('physicalTopRuler');
              var leftTemplate = document.getElementById('physicalLeftRuler');
              var topRuler = topTemplate && topTemplate.content.firstElementChild
                ? topTemplate.content.firstElementChild.cloneNode(true) : null;
              var leftRuler = leftTemplate && leftTemplate.content.firstElementChild
                ? leftTemplate.content.firstElementChild.cloneNode(true) : null;
              displayHost.innerHTML = '';
              pages.forEach(function(page, index) {
                if (physicalRulerMode) {
                  makePhysicalCard(page, index, pages.length, displayHost, topRuler, leftRuler);
                }
                else makeFitCard(page, index, pages.length, displayHost);
              });
              updateFitPageScale();
              window.notesPaginationPageCount = pages.length;
              window.notesPaginationReady = true;
              if (typeof window.__initMobileTopicReader === 'function') {
                window.__initMobileTopicReader();
              }
            }
            window.addEventListener('resize', updateFitPageScale);
            window.addEventListener('load', function() {
              var run = function() {
                if (typeof requestAnimationFrame === 'function') {
                  requestAnimationFrame(paginateDocument);
                } else {
                  setTimeout(paginateDocument, 16);
                }
              };
              if (document.fonts && document.fonts.ready) document.fonts.ready.then(run, run);
              else run();
            });
            ${if (enableMobileTopicMode) buildMobileTopicReaderInlineJs() else ""}
        """.trimIndent()
    }

    private fun buildMobileTopicReaderInlineJs(): String {
        return """
            (function() {
              var rawEl = document.getElementById('mobileTopicRecallData');
              if (!rawEl) return;
              var meta = null;
              try { meta = JSON.parse(rawEl.textContent || '{}'); } catch (e) { return; }
              if (!meta || !meta.subjectId) return;

              var initialTopics = [];
              var fullChapterBodyHtml = '';
              function adoptBalancedHtml(rawHtml) {
                var box = document.createElement('div');
                box.innerHTML = rawHtml || '';
                Array.from(box.querySelectorAll('table')).forEach(function(tbl) {
                  if (tbl.parentElement && tbl.parentElement.classList && tbl.parentElement.classList.contains('tm-table-scroll')) return;
                  var wrap = document.createElement('div');
                  wrap.className = 'tm-table-scroll';
                  tbl.parentNode.insertBefore(wrap, tbl);
                  wrap.appendChild(tbl);
                });
                return box.innerHTML;
              }
              (function captureTopicsBeforePaginate() {
                var sheet = document.querySelector('.a4-sheet');
                if (!sheet) return;
                var src = sheet.querySelector('.notes-body-source');
                if (!src) return;
                fullChapterBodyHtml = adoptBalancedHtml(src.innerHTML);
                var ncertSecs = Array.from(src.querySelectorAll('section.ncert-subtopic'));
                if (ncertSecs.length > 0) {
                  var pyqHtmlParts = [];
                  ncertSecs.forEach(function(sec, sIdx) {
                    var h = sec.querySelector('h2, h3');
                    var ttl = (h ? h.textContent : ('Topic ' + (sIdx + 1))).replace(/\s+/g, ' ').trim().slice(0, 76);
                    initialTopics.push({ title: ttl, html: adoptBalancedHtml(sec.outerHTML) });
                  });
                  Array.from(src.children).forEach(function(el) {
                    if (el.matches && (el.matches('section.ncert-subtopic') || el.querySelector('section.ncert-subtopic'))) return;
                    if (el.classList && (el.classList.contains('pyq-banner') || el.classList.contains('pyq-mcq') || el.classList.contains('pyq-short') || el.classList.contains('pyq-long') || el.classList.contains('pyq-item') || el.classList.contains('pyq-subj-item') || el.classList.contains('expected-2027-banner') || el.classList.contains('expected-2027-item'))) {
                      pyqHtmlParts.push(el.outerHTML);
                    } else if (el.getAttribute && el.getAttribute('data-section') === 'expected2027') {
                      pyqHtmlParts.push(el.outerHTML);
                    }
                  });
                  if (pyqHtmlParts.length > 0) {
                    initialTopics.push({
                      title: meta.isUrdu ? '⚡ انٹرایکٹو MCQ کوئز اور بورڈ PYQs' : (meta.useEnglish ? '⚡ Interactive MCQ Quiz & Board PYQs' : '⚡ इंटरएक्टिव MCQ क्विज़ एवं बोर्ड PYQ'),
                      html: adoptBalancedHtml(pyqHtmlParts.join('')),
                      isPyq: true
                    });
                  }
                } else {
                  var children = Array.from(src.children);
                  var current = null;
                  var idx = 0;
                  children.forEach(function(el) {
                    var tag = el.tagName ? el.tagName.toUpperCase() : '';
                    var isHeading = tag === 'H2' || (el.classList && (el.classList.contains('sec-banner') || el.classList.contains('pyq-banner')));
                    var nestedH2 = (!isHeading && el.querySelector) ? el.querySelector(':scope > h2, :scope > h3') : null;
                    if (isHeading) {
                      if (current && current.html.trim()) { current.html = adoptBalancedHtml(current.html); initialTopics.push(current); }
                      idx += 1;
                      current = { title: (el.textContent || ('Topic ' + idx)).trim().slice(0, 72), html: el.outerHTML, isPyq: !!(el.classList && el.classList.contains('pyq-banner')) };
                    } else if (nestedH2 && tag === 'SECTION') {
                      if (current && current.html.trim()) { current.html = adoptBalancedHtml(current.html); initialTopics.push(current); }
                      idx += 1;
                      current = { title: (nestedH2.textContent || ('Topic ' + idx)).trim().slice(0, 72), html: el.outerHTML };
                    } else {
                      if (!current) {
                        idx += 1;
                        current = { title: meta.useEnglish ? 'Overview & Core Concepts' : 'अध्याय परिचय व मुख्य अवधारणाएँ', html: '' };
                      }
                      current.html += el.outerHTML;
                    }
                  });
                  if (current && current.html.trim()) { current.html = adoptBalancedHtml(current.html); initialTopics.push(current); }
                }
                if (initialTopics.length < 2 && fullChapterBodyHtml.trim()) {
                  initialTopics = [{ title: meta.useEnglish ? 'Complete Chapter' : 'संपूर्ण अध्याय', html: fullChapterBodyHtml }];
                }
              })();

              function getRecallSeconds(subjectId, level) {
                if (subjectId === 'physics' || subjectId === 'mathematics') {
                  return level === 'hard' ? 45 : (level === 'moderate' ? 30 : 20);
                }
                if (subjectId === 'chemistry') {
                  return level === 'hard' ? 35 : (level === 'moderate' ? 25 : 15);
                }
                return level === 'hard' ? 25 : (level === 'moderate' ? 18 : 12);
              }

              function classifyLevel(qObj) {
                var txt = ((qObj.q || '') + ' ' + (qObj.expl || '')).replace(/<[^>]*>/g, ' ').toLowerCase();
                if (/numerical|calculate|find the value|assertion|reason|कथन|कारण|गणना|मान ज्ञात|\d+\s*(cm|m|kg|v|a|ohm|mol|ev|hz|k|j)/.test(txt)) return 'hard';
                if (/why|mechanism|compare|statement|because|क्यों|क्रियाविधि|तुलना|कथन|अंतर/.test(txt) || txt.length > 95) return 'moderate';
                return 'easy';
              }

              function levelLabel(subjectId, level, useEn) {
                if (subjectId === 'physics' || subjectId === 'mathematics') {
                  if (level === 'hard') return useEn ? 'Hard · Numerical' : 'कठिन · न्यूमेरिकल';
                  if (level === 'moderate') return useEn ? 'Moderate · Conceptual' : 'मध्यम · अवधारणा';
                  return useEn ? 'Easy · Formula' : 'आसान · सूत्र';
                }
                if (subjectId === 'chemistry') {
                  if (level === 'hard') return useEn ? 'Hard · Numerical' : 'कठिन · न्यूमेरिकल';
                  if (level === 'moderate') return useEn ? 'Moderate · Mechanism' : 'मध्यम · क्रियाविधि';
                  return useEn ? 'Easy · Fact' : 'आसान · तथ्य';
                }
                if (level === 'hard') return useEn ? 'Hard · Assertion-Reason' : 'कठिन · कथन-कारण';
                if (level === 'moderate') return useEn ? 'Moderate · Statement' : 'मध्यम · कथन';
                return useEn ? 'Easy · Direct NCERT' : 'आसान · सीधा NCERT';
              }

              window.__initMobileTopicReader = function() {
                if (!initialTopics.length) return;
                if (window.innerWidth > 767) return;
                if (document.getElementById('topicMobileShell')) return;

                if (meta.isUrdu) document.body.classList.add('is-urdu-doc');
                document.body.classList.add('mobile-topic-active');

                var shell = document.createElement('div');
                shell.id = 'topicMobileShell';
                shell.className = 'topic-mobile-shell';
                document.body.insertBefore(shell, document.body.firstChild);

                var state = {
                  topicMode: initialTopics.length > 1,
                  activeIdx: 0,
                  passed: {},
                  usedQ: {},
                  quizAnswers: {},
                  gate: null,
                  timer: null
                };

                function stopTimer() {
                  if (state.timer) { clearInterval(state.timer); state.timer = null; }
                }

                function questionKey(m) {
                  var s = String((m && m.q) || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim().toLowerCase();
                  var h = 2166136261;
                  for (var i = 0; i < s.length; i++) {
                    h ^= s.charCodeAt(i);
                    h = Math.imul(h, 16777619);
                  }
                  return (h >>> 0).toString(36) + ':' + s.length;
                }

                var RECALL_STOPWORDS = {${buildRecallStopwordsJsLiteral()}};

                function stripTags(s) {
                  return String(s || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
                }

                function pickQuestionsForTopic(topicObj, tIdx) {
                  if (topicObj && topicObj.isPyq) return [];
                  var rawPool = Array.isArray(meta.mcqs) ? meta.mcqs : [];
                  var pool = rawPool.filter(function(m) { return m && Array.isArray(m.opts) && m.opts.length > 0; });
                  if (!pool.length) return [];
                  var rawTitle = stripTags(topicObj && topicObj.title || '').toLowerCase();
                  var words = rawTitle.replace(/[^a-z0-9\u0900-\u097f\u0600-\u06ff]+/g, ' ').split(/\s+/).filter(function(w) {
                    return w.length >= 4 && !RECALL_STOPWORDS[w];
                  });
                  var titleCodeM = rawTitle.match(/\b(\d+\.\d+)\b/);
                  var tCode = String((topicObj && topicObj.topicCode) || (titleCodeM ? titleCodeM[1] : '')).trim();
                  var tId = String((topicObj && topicObj.topicId) || '').trim();
                  var scored = [];
                  for (var i = 0; i < pool.length; i++) {
                    var m = pool[i];
                    var mId = String(m.topicId || '').trim();
                    var mCode = String(m.topicCode || '').trim();
                    var exactId = Boolean(tId && mId && tId === mId);
                    var exactCode = Boolean(tCode && mCode && (mCode === tCode || mCode.indexOf(tCode + '.') === 0));
                    var taggedOther = Boolean(
                      (tId && mId && mId !== tId) ||
                      (tCode && mCode && mCode !== tCode && mCode.indexOf(tCode + '.') !== 0)
                    );
                    var s = 0;
                    if (exactId || exactCode) {
                      s += 100;
                    } else if (taggedOther) {
                      continue;
                    } else {
                      var qTxt = stripTags(m.q || '').toLowerCase();
                      var explTxt = stripTags(m.expl || '').toLowerCase();
                      words.forEach(function(w) {
                        if (qTxt.indexOf(w) !== -1) s += (w.length >= 6 ? 6 : 4);
                        else if (explTxt.indexOf(w) !== -1) s += (w.length >= 6 ? 3 : 2);
                      });
                      if (s < 3) continue;
                    }
                    var qk = questionKey(m);
                    var seen = !!state.usedQ[qk];
                    scored.push({ m: m, s: s, i: i, qk: qk, seen: seen });
                  }
                  scored.sort(function(a, b) {
                    if (a.seen !== b.seen) return a.seen ? 1 : -1;
                    if (b.s !== a.s) return b.s - a.s;
                    return a.i - b.i;
                  });
                  // Strictly pick ONLY topic-matching MCQs (never pad with random unrelated questions)
                  var picked = [];
                  var pickedKeys = {};
                  for (var a = 0; a < scored.length && picked.length < 3; a++) {
                    if (!pickedKeys[scored[a].qk]) {
                      picked.push(scored[a]);
                      pickedKeys[scored[a].qk] = true;
                    }
                  }
                  return picked.slice(0, 3).map(function(entry) {
                    var m = entry.m;
                    state.usedQ[entry.qk] = true;
                    var lvl = classifyLevel(m);
                    var ansIdx = (typeof m.ans === 'number' && Number.isFinite(m.ans) && m.ans >= 0 && m.ans < m.opts.length) ? m.ans : 0;
                    return {
                      q: m.q, opts: m.opts, ans: ansIdx, expl: m.expl || '',
                      level: lvl, sec: getRecallSeconds(meta.subjectId, lvl)
                    };
                  });
                }

                function startGateTimer() {
                  stopTimer();
                  if (!state.gate || state.gate.answered) return;
                  if (!state.gate.deadline) state.gate.deadline = Date.now() + (state.gate.rem * 1000);
                  state.timer = setInterval(function() {
                    if (!state.gate || state.gate.answered) { stopTimer(); return; }
                    state.gate.rem = Math.max(0, Math.ceil((state.gate.deadline - Date.now()) / 1000));
                    if (state.gate.rem <= 0) {
                      state.gate.answered = true;
                      state.gate.timedOut = true;
                      state.gate.picked = -1;
                      stopTimer();
                      render();
                      return;
                    }
                    var ringFg = shell.querySelector('#tmRingFg');
                    var ringTxt = shell.querySelector('#tmRingTxt');
                    var barFill = shell.querySelector('#tmBarFill');
                    var pct = state.gate.tot > 0 ? Math.max(0, Math.min(100, (state.gate.rem / state.gate.tot) * 100)) : 0;
                    var col = pct <= 28 ? '#dc2626' : (pct <= 55 ? '#d97706' : '#0f4c5c');
                    if (ringFg) {
                      ringFg.setAttribute('stroke-dashoffset', (131.95 * (1 - pct / 100)).toFixed(1));
                      ringFg.setAttribute('stroke', col);
                    }
                    if (ringTxt) ringTxt.textContent = state.gate.rem + 's';
                    if (barFill) {
                      barFill.style.width = pct.toFixed(1) + '%';
                      barFill.style.background = col;
                    }
                  }, 1000);
                }

                function openGate(nextIdx) {
                  var topic = initialTopics[state.activeIdx];
                  var qs = pickQuestionsForTopic(topic, state.activeIdx);
                  if (!qs.length) {
                    state.passed[state.activeIdx] = true;
                    state.activeIdx = nextIdx;
                    render();
                    window.scrollTo(0, 0);
                    return;
                  }
                  state.gate = {
                    nextIdx: nextIdx,
                    topicTitle: topic.title,
                    qs: qs,
                    qIdx: 0,
                    rem: qs[0].sec,
                    tot: qs[0].sec,
                    deadline: Date.now() + (qs[0].sec * 1000),
                    answered: false,
                    timedOut: false,
                    picked: -1
                  };
                  render();
                  startGateTimer();
                }

                function render() {
                  var useEn = !!meta.useEnglish;
                  var total = initialTopics.length;
                  var cur = initialTopics[state.activeIdx] || initialTopics[0];
                  var progPct = Math.round(((state.activeIdx + 1) / Math.max(1, total)) * 100);
                  var html = '';

                  if (state.topicMode && total > 1) {
                    html += '<div class="tm-stepper-card">';
                    html += '<div class="tm-stepper-top"><div>';
                    html += '<div class="tm-kicker">' + (useEn ? 'Topic ' + (state.activeIdx + 1) + ' of ' + total : 'टॉपिक ' + (state.activeIdx + 1) + ' / ' + total) + '</div>';
                    html += '<div class="tm-title">' + cur.title + '</div></div>';
                    html += '<button type="button" class="tm-toggle-btn" id="tmToggleFull">' + (useEn ? '📄 Full Chapter Scroll' : '📄 पूरा अध्याय स्क्रॉल') + '</button></div>';
                    html += '<div class="tm-prog-track"><div class="tm-prog-fill" style="width:' + progPct + '%"></div></div>';
                    html += '<div class="tm-pills">';
                    initialTopics.forEach(function(tp, ti) {
                      var cls = 'tm-pill' + (ti === state.activeIdx ? ' active' : '') + (state.passed[ti] ? ' passed' : '');
                      html += '<button type="button" class="' + cls + '" data-tm-idx="' + ti + '" title="' + String(tp.title || '').replace(/"/g, '&quot;') + '">' + (state.passed[ti] ? '✓ ' : (ti + 1) + '. ') + tp.title + '</button>';
                    });
                    html += '</div></div>';
                    html += '<div class="tm-sheet">' + cur.html + '</div>';
                    html += '<div class="tm-bottom-nav">';
                    html += '<button type="button" class="tm-prev-btn" id="tmPrev" ' + (state.activeIdx <= 0 ? 'disabled' : '') + '>← ' + (useEn ? 'Previous' : 'पिछला') + '</button>';
                    html += '<button type="button" class="tm-next-btn" id="tmNext">' + (state.activeIdx + 1 < total ? (useEn ? '⚡ Next Topic (Recall Check) →' : '⚡ अगला टॉपिक (रिकॉल जाँच) →') : (useEn ? '🎯 Complete Chapter Recall →' : '🎯 अध्याय रिकॉल पूरा करें →')) + '</button>';
                    html += '</div>';
                  } else {
                    html += '<div class="tm-stepper-card" style="display:flex;justify-content:space-between;align-items:center;gap:8px;">';
                    html += '<span class="tm-kicker">' + (useEn ? '📄 Full Chapter 1-Column Scroll' : '📄 संपूर्ण अध्याय 1-कॉलम व्यू') + '</span>';
                    if (total > 1) {
                      html += '<button type="button" class="tm-toggle-btn" id="tmToggleFull">' + (useEn ? '🧭 Topic-by-Topic Mode' : '🧭 टॉपिक-दर-टॉपिक मोड') + '</button>';
                    }
                    html += '</div>';
                    html += '<div class="tm-sheet">' + fullChapterBodyHtml + '</div>';
                    if (total <= 1) {
                      html += '<div class="tm-bottom-nav">';
                      html += '<button type="button" class="tm-next-btn" id="tmSingleChapterRecall">' + (useEn ? '🎯 Complete Chapter Recall →' : '🎯 अध्याय रिकॉल पूरा करें →') + '</button>';
                      html += '</div>';
                    }
                  }

                  if (state.gate) {
                    var g = state.gate;
                    var q = g.qs[g.qIdx];
                    var pct = g.tot > 0 ? Math.max(0, Math.min(100, (g.rem / g.tot) * 100)) : 0;
                    var col = pct <= 28 ? '#dc2626' : (pct <= 55 ? '#d97706' : '#0f4c5c');
                    var dash = (131.95 * (1 - pct / 100)).toFixed(1);
                    var labels = ['A', 'B', 'C', 'D'];
                    html += '<div class="tm-recall-backdrop"><div class="tm-recall-modal">';
                    html += '<div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;"><div>';
                    html += '<div class="tm-kicker">⚡ ' + (useEn ? 'Timed Active-Recall Gate' : 'टाइम्ड एक्टिव-रिकॉल गेट') + '</div>';
                    html += '<div class="tm-title">' + g.topicTitle + '</div></div>';
                    html += '<button type="button" class="tm-toggle-btn" id="tmCloseGate">✕</button></div>';
                    html += '<div class="tm-recall-timer-row">';
                    html += '<div class="tm-ring-box"><svg viewBox="0 0 48 48"><circle cx="24" cy="24" r="21" fill="none" stroke="#e2e8f0" stroke-width="4.5"/><circle id="tmRingFg" cx="24" cy="24" r="21" fill="none" stroke="' + col + '" stroke-width="4.5" stroke-linecap="round" stroke-dasharray="131.95" stroke-dashoffset="' + dash + '"/></svg><span id="tmRingTxt" class="tm-ring-txt">' + g.rem + 's</span></div>';
                    html += '<div style="flex:1;min-width:0;"><div style="display:flex;justify-content:space-between;font-size:11.5px;font-weight:800;color:#0f4c5c;"><span>' + levelLabel(meta.subjectId, q.level, useEn) + '</span><span>Q' + (g.qIdx + 1) + '/' + g.qs.length + '</span></div>';
                    html += '<div class="tm-bar-track"><div id="tmBarFill" class="tm-bar-fill" style="width:' + pct.toFixed(1) + '%;background:' + col + ';"></div></div></div></div>';
                    html += '<div style="font-size:15px;font-weight:800;line-height:1.52;">' + q.q + '</div>';
                    html += '<div style="display:flex;flex-direction:column;gap:8px;">';
                    q.opts.forEach(function(opt, oi) {
                      var oCls = 'tm-opt';
                      if (g.answered) {
                        if (oi === q.ans) oCls += ' correct';
                        else if (oi === g.picked) oCls += ' wrong';
                      }
                      html += '<button type="button" class="' + oCls + '" data-tm-opt="' + oi + '"' + (g.answered ? ' disabled' : '') + '><strong>(' + (labels[oi] || oi) + ')</strong> ' + opt + '</button>';
                    });
                    html += '</div>';
                    if (g.answered) {
                      var ok = g.picked === q.ans;
                      html += '<div class="tm-fb ' + (ok ? 'ok' : 'bad') + '"><strong>' + (ok ? (useEn ? '✓ Correct Recall!' : '✓ बिल्कुल सही!') : (g.timedOut ? (useEn ? '⏱ Time Up!' : '⏱ समय समाप्त!') : (useEn ? '✕ Incorrect' : '✕ गलत उत्तर'))) + '</strong>';
                      if (q.expl) html += '<div style="margin-top:4px;font-size:12.2px;color:#334155;">' + q.expl + '</div>';
                      html += '</div>';
                    }
                    html += '<div class="tm-foot"><button type="button" class="tm-skip" id="tmSkipGate">' + (useEn ? 'Skip to Topic →' : 'सीधे टॉपिक पर जाएं →') + '</button>';
                    if (g.answered) {
                      html += '<button type="button" class="tm-next-btn" style="flex:0 0 auto;min-height:38px;padding:7px 14px;" id="tmGateContinue">' + (g.qIdx + 1 < g.qs.length ? (useEn ? 'Next Q →' : 'अगला प्रश्न →') : (useEn ? 'Continue →' : 'आगे बढ़ें →')) + '</button>';
                    }
                    html += '</div></div></div>';
                  }

                  shell.innerHTML = html;

                  // Transform all static .pyq-item MCQs inside the sheet into Interactive Tap-to-Attempt Quiz Cards
                  (function hydrateInteractiveMcqQuizzes() {
                    var sheetEl = shell.querySelector('.tm-sheet');
                    if (!sheetEl) return;
                    var pyqItems = Array.from(sheetEl.querySelectorAll('.pyq-item'));
                    if (!pyqItems.length) return;
                    if (!state.quizAnswers) state.quizAnswers = {};
                    var labels = meta.isUrdu ? ['الف', 'ب', 'ج', 'د'] : ['A', 'B', 'C', 'D'];
                    var firstItem = pyqItems[0];
                    var scoreBar = document.createElement('div');
                    scoreBar.className = 'tm-quiz-scorebar';
                    firstItem.parentNode.insertBefore(scoreBar, firstItem);

                    function updateScoreBar() {
                      var attempted = 0, correct = 0;
                      pyqItems.forEach(function(item, qIdx) {
                        var ansKey = state.activeIdx + ':' + qIdx;
                        var chosen = state.quizAnswers[ansKey];
                        var ansIdx = parseInt(item.getAttribute('data-correct-idx') || '0', 10);
                        if (typeof chosen === 'number') {
                          attempted++;
                          if (chosen === ansIdx) correct++;
                        }
                      });
                      var scTxt = meta.isUrdu
                        ? '⚡ اسکور: ' + correct + ' / ' + attempted + ' · حل شدہ: ' + attempted + '/' + pyqItems.length
                        : (useEn ? '⚡ Score: ' + correct + ' / ' + attempted + ' · Attempted: ' + attempted + '/' + pyqItems.length
                                 : '⚡ स्कोर: ' + correct + ' / ' + attempted + ' · हल: ' + attempted + '/' + pyqItems.length);
                      var hintTxt = meta.isUrdu
                        ? 'جواب جانچنے کے لیے کسی آپشن پر ٹیپ کریں'
                        : (useEn ? 'Tap any option to check your answer' : 'उत्तर जांचने के लिए किसी भी विकल्प पर टैप करें');
                      var rstTxt = meta.isUrdu ? '↺ دوبارہ شروع' : (useEn ? '↺ Reset Quiz' : '↺ रीसेट क्विज़');
                      scoreBar.innerHTML = '<div><div class="tm-quiz-score-val">' + scTxt + '</div><span class="tm-quiz-score-hint">' + hintTxt + '</span></div>'
                        + '<button type="button" class="tm-quiz-reset-btn" id="tmQuizResetBtn">' + rstTxt + '</button>';
                      var rstBtn = scoreBar.querySelector('#tmQuizResetBtn');
                      if (rstBtn) {
                        rstBtn.onclick = function() {
                          var prefix = state.activeIdx + ':';
                          Object.keys(state.quizAnswers).forEach(function(k) {
                            if (k.indexOf(prefix) === 0) delete state.quizAnswers[k];
                          });
                          var sy = window.scrollY;
                          render();
                          window.scrollTo(0, sy);
                        };
                      }
                    }

                    pyqItems.forEach(function(item, qIdx) {
                      var ansKey = state.activeIdx + ':' + qIdx;
                      var qEl = item.querySelector('.pyq-q');
                      var optsSpans = Array.from(item.querySelectorAll('.pyq-opts > span'));
                      var ansEl = item.querySelector('.pyq-direct-ans');
                      var ansIdx = parseInt(item.getAttribute('data-correct-idx') || '0', 10);
                      if (isNaN(ansIdx) || ansIdx < 0) ansIdx = 0;
                      var explHtml = ansEl ? ansEl.innerHTML : '';
                      var chosen = state.quizAnswers[ansKey];
                      var isAnswered = typeof chosen === 'number';
                      var isRight = isAnswered && chosen === ansIdx;

                      var card = document.createElement('div');
                      card.className = 'tm-quiz-card' + (isAnswered ? (isRight ? ' ok' : ' bad') : '');

                      var qDiv = document.createElement('div');
                      qDiv.className = 'tm-quiz-q';
                      qDiv.innerHTML = qEl ? qEl.innerHTML : '';
                      card.appendChild(qDiv);

                      var optsDiv = document.createElement('div');
                      optsDiv.className = 'tm-quiz-opts';
                      optsSpans.forEach(function(sp, oi) {
                        var rawHtml = sp.innerHTML.replace(/^\s*<strong>[^<]*<\/strong>\s*/i, '');
                        var btn = document.createElement('button');
                        btn.type = 'button';
                        var cls = 'tm-quiz-opt';
                        var statusTag = '';
                        if (isAnswered) {
                          if (oi === ansIdx) {
                            cls += ' correct';
                            statusTag = '<span style="margin-inline-start:auto;font-size:11.5px;font-weight:800;color:#047857;">✓</span>';
                          } else if (oi === chosen) {
                            cls += ' wrong';
                            statusTag = '<span style="margin-inline-start:auto;font-size:11.5px;font-weight:800;color:#b91c1c;">✕</span>';
                          } else {
                            cls += ' dimmed';
                          }
                        }
                        btn.className = cls;
                        btn.innerHTML = '<span class="tm-quiz-letter">' + (labels[oi] || String.fromCharCode(65 + oi)) + '</span><span style="flex:1;min-width:0;">' + rawHtml + '</span>' + statusTag;
                        if (!isAnswered) {
                          btn.onclick = function() {
                            state.quizAnswers[ansKey] = oi;
                            if (oi !== ansIdx) {
                              try {
                                var qTxtPlain = (qEl ? qEl.textContent : '').trim();
                                var key = 'bseb_quickrev_state_v1';
                                var qr = JSON.parse(localStorage.getItem(key) || '{}');
                                if (!Array.isArray(qr.mistakes)) qr.mistakes = [];
                                var mId = meta.subjectId + '_' + (meta.chapterId || 1) + '_' + qIdx;
                                qr.mistakes = qr.mistakes.filter(function(x) { return x && x.id !== mId; });
                                qr.mistakes.unshift({
                                  id: mId,
                                  subjectId: meta.subjectId,
                                  chapterId: meta.chapterId || 1,
                                  kind: 'mcq',
                                  question: qTxtPlain,
                                  options: optsSpans.map(function(s) { return (s.textContent || '').trim(); }),
                                  correctIndex: ansIdx,
                                  explanation: ansEl ? (ansEl.textContent || '').trim() : '',
                                  missedAt: Date.now()
                                });
                                qr.mistakes = qr.mistakes.slice(0, 80);
                                localStorage.setItem(key, JSON.stringify(qr));
                              } catch (e) {}
                            }
                            var sy = window.scrollY;
                            render();
                            window.scrollTo(0, sy);
                          };
                        }
                        optsDiv.appendChild(btn);
                      });
                      card.appendChild(optsDiv);

                      if (isAnswered) {
                        var explDiv = document.createElement('div');
                        explDiv.className = 'tm-quiz-expl ' + (isRight ? 'ok' : 'bad');
                        var headTxt = isRight
                          ? (meta.isUrdu ? '✓ بالکل درست جواب!' : (useEn ? '✓ Correct Answer!' : '✓ बिल्कुल सही उत्तर!'))
                          : (meta.isUrdu ? '✕ غلط جواب' : (useEn ? '✕ Incorrect' : '✕ गलत उत्तर'));
                        var mistakeHint = !isRight
                          ? '<div style="margin-top:5px;font-size:11.2px;font-weight:700;color:#b91c1c;">📕 ' + (meta.isUrdu ? 'غلطی بک میں محفوظ کر دیا گیا' : (useEn ? 'Logged to Weak Topics & Mistake Book' : 'कमज़ोर टॉपिक व मिस्टेक बुक में दर्ज')) + '</div>'
                          : '';
                        explDiv.innerHTML = '<div style="font-weight:800;margin-bottom:4px;">' + headTxt + '</div><div>' + explHtml + '</div>' + mistakeHint;
                        card.appendChild(explDiv);
                      }

                      item.parentNode.replaceChild(card, item);
                    });

                    updateScoreBar();
                  })();

                  var tog = shell.querySelector('#tmToggleFull');
                  if (tog) tog.onclick = function() { state.topicMode = !state.topicMode; render(); window.scrollTo(0, 0); };
                  shell.querySelectorAll('[data-tm-idx]').forEach(function(btn) {
                    btn.onclick = function() { state.activeIdx = Number(btn.getAttribute('data-tm-idx')) || 0; render(); window.scrollTo(0, 0); };
                  });
                  var prev = shell.querySelector('#tmPrev');
                  if (prev) prev.onclick = function() { if (state.activeIdx > 0) { state.activeIdx -= 1; render(); window.scrollTo(0, 0); } };
                  var next = shell.querySelector('#tmNext');
                  if (next) next.onclick = function() {
                    var targetIdx = state.activeIdx + 1 < initialTopics.length ? state.activeIdx + 1 : state.activeIdx;
                    openGate(targetIdx);
                  };
                  var singleRecall = shell.querySelector('#tmSingleChapterRecall');
                  if (singleRecall) singleRecall.onclick = function() { openGate(0); };
                  shell.querySelectorAll('[data-tm-opt]').forEach(function(btn) {
                    btn.onclick = function() {
                      if (!state.gate || state.gate.answered) return;
                      stopTimer();
                      state.gate.picked = Number(btn.getAttribute('data-tm-opt'));
                      state.gate.answered = true;
                      render();
                    };
                  });
                  var closeG = shell.querySelector('#tmCloseGate');
                  if (closeG) closeG.onclick = function() { stopTimer(); state.gate = null; render(); };
                  var skipG = shell.querySelector('#tmSkipGate');
                  if (skipG) skipG.onclick = function() {
                    stopTimer();
                    var nxt = state.gate ? state.gate.nextIdx : state.activeIdx;
                    state.gate = null;
                    state.activeIdx = nxt;
                    render();
                    window.scrollTo(0, 0);
                  };
                  var contG = shell.querySelector('#tmGateContinue');
                  if (contG) contG.onclick = function() {
                    if (!state.gate) return;
                    if (state.gate.qIdx + 1 < state.gate.qs.length) {
                      state.gate.qIdx += 1;
                      var nq = state.gate.qs[state.gate.qIdx];
                      state.gate.rem = nq.sec;
                      state.gate.tot = nq.sec;
                      state.gate.deadline = Date.now() + (nq.sec * 1000);
                      state.gate.answered = false;
                      state.gate.timedOut = false;
                      state.gate.picked = -1;
                      render();
                      startGateTimer();
                    } else {
                      stopTimer();
                      state.passed[state.activeIdx] = true;
                      var nxt = state.gate.nextIdx;
                      state.gate = null;
                      state.activeIdx = nxt;
                      render();
                      window.scrollTo(0, 0);
                    }
                  };
                }

                render();
              };
            })();
        """.trimIndent()
    }
}

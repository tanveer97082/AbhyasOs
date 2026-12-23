// Theme-aware bottom-sheet picker extracted from src/main.ts (bundle split
// Part 2, docs/BUNDLE-SPLIT-PLAN.md). The function body is moved verbatim;
// every shell dependency arrives through BottomSheetPickerDeps, and the
// chunk loads on demand via getBottomSheetPickerModule() in main.ts. The
// wrapper only triggers the import while a sheet is open, and the
// [data-open-sheet] binder pre-warms it on pointerdown, so opening a sheet
// does not wait on the network in practice.
import { esc } from '@shared/utils/mathSanitizer';
import {
  computeTreeSelectionStates,
  countSelectedHierarchy,
  getChapterNcertTopics,
} from '@shared/data/topicTaxonomyTools';
import { isUrduSubjectId } from '@shared/utils/subjectScopeShared';
import { renderSubjectIndicatorBadgeHtml } from './studentAvatars';
import type { AppState, BottomSheetPickerShellFns } from '../main';

export type BottomSheetPickerState = Pick<
  AppState,
  | 'activeSubjectId'
  | 'sheetPicker'
  | 'subjectCache'
  | 'topicTaxonomy'
>;

export interface BottomSheetPickerDeps extends BottomSheetPickerShellFns {
  state: BottomSheetPickerState;
}

export function renderBottomSheetPickerHtml(deps: BottomSheetPickerDeps): string {
  const { formatUnitHeading, getVisibleSubjects, renderBottomSheetShellHtml, renderEmptyStateHtml, state, ui, uiCount, useEnglishFor } = deps;
  const sp = state.sheetPicker;
  if (!sp) return '';

  const q = sp.searchQuery.trim().toLowerCase();

  if (sp.mode === 'single') {
    const filtered = sp.options.filter(
      (opt) =>
        !q ||
        opt.label.toLowerCase().includes(q) ||
        (opt.sublabel || '').toLowerCase().includes(q),
    );
    return renderBottomSheetShellHtml(
      sp.title,
      `
          ${
            sp.searchable
              ? `<div class="bs-search-wrap">
                   <input type="text" class="bs-search-input" id="bsSearchInput" placeholder="${ui('Search...', 'खोजें...')}" value="${esc(sp.searchQuery)}" />
                 </div>`
              : ''
          }
          <div class="bs-list">
            ${
              filtered.length === 0
                ? renderEmptyStateHtml(ui('No matching options.', 'कोई विकल्प नहीं मिला।'), false, 'bs-empty-state')
                : filtered
                    .map((opt) => {
                      const sel = opt.value === sp.selectedValue;
                      return `
                        <button type="button" class="bs-option ${sel ? 'selected' : ''}" data-bs-option="${esc(opt.value)}">
                          <span style="min-width:0;flex:1;">
                            <span>${esc(opt.label)}</span>
                            ${opt.sublabel ? `<span class="bs-option-sub">${esc(opt.sublabel)}</span>` : ''}
                          </span>
                          <span style="flex-shrink:0;color:var(--brand);font-weight:800;">${sel ? '✓' : ''}</span>
                        </button>
                      `;
                    })
                    .join('')
            }
          </div>
      `,
    );
  }

  // 4-LEVEL HIERARCHICAL SUBJECT -> MULTI-UNIT -> MULTI-CHAPTER -> MULTI-TOPIC -> MULTI-SUB-TOPIC PICKER
  const subs = getVisibleSubjects();
  const activeSubId = sp.subjectId || state.activeSubjectId;
  const subSummary = subs.find((s) => s.id === activeSubId) || subs[0];
  const loadedSub = state.subjectCache.get(activeSubId);
  const selectedSet = new Set<number>(sp.selectedChapterIds || []);
  const selectedTopicSet = new Set<string>(sp.selectedTopicIds || []);
  const selectedSubTopicSet = new Set<string>(sp.selectedSubTopicIds || []);
  const expandedUnitSet = new Set<string>(sp.expandedUnitIds || []);
  const expandedChSet = new Set<number>(sp.expandedChapterIds || []);
  const expandedTopicSet = new Set<string>(sp.expandedTopicIds || []);
  const isUr = subSummary ? isUrduSubjectId(subSummary.id) : false;
  const useEn = subSummary ? useEnglishFor(subSummary.id) : false;

  const counts = countSelectedHierarchy(
    subSummary?.units || [],
    selectedSet,
    selectedTopicSet,
    selectedSubTopicSet,
  );
  const treeStates = computeTreeSelectionStates(
    state.topicTaxonomy,
    activeSubId,
    subSummary?.units || [],
    selectedSet,
    selectedTopicSet,
    selectedSubTopicSet,
  );

  const unitsHtml = (subSummary?.units || [])
    .map((u) => {
      const unitChs = (subSummary?.chapterSummaries || []).filter((ch) => u.chapterIds.includes(ch.id));
      const matchedChs = q
        ? unitChs.filter((ch) => {
            const chFull = loadedSub?.chapters.find((c) => c.id === ch.id);
            const chTopics = getChapterNcertTopics(state.topicTaxonomy, activeSubId, ch.id, chFull);
            const topicMatches = chTopics.some(
              (t) =>
                t.code.toLowerCase().includes(q) ||
                t.titleEn.toLowerCase().includes(q) ||
                t.titleHi.toLowerCase().includes(q) ||
                (t.subTopics || []).some(
                  (st) =>
                    st.code.toLowerCase().includes(q) ||
                    st.titleEn.toLowerCase().includes(q) ||
                    st.titleHi.toLowerCase().includes(q),
                ),
            );
            return (
              topicMatches ||
              ch.titleHindi.toLowerCase().includes(q) ||
              ch.titleEnglish.toLowerCase().includes(q) ||
              String(ch.id).includes(q) ||
              u.titleHindi.toLowerCase().includes(q) ||
              u.titleEnglish.toLowerCase().includes(q)
            );
          })
        : unitChs;
      if (q && matchedChs.length === 0) return '';

      const uState = treeStates.units.get(u.id);
      const allChecked = Boolean(uState?.checked);
      const unitIndet = Boolean(uState?.indeterminate);
      const activeChInUnit = unitChs.filter((c) => {
        const cs = treeStates.chapters.get(c.id);
        return Boolean(cs?.checked || cs?.indeterminate || selectedSet.has(c.id));
      }).length;
      const someChecked = activeChInUnit > 0;
      const isExpanded = q ? true : expandedUnitSet.has(u.id);
      const unitLbl = formatUnitHeading(u, isUr, useEn);

      return `
        <div class="bs-unit-group ${isUr ? 'rtl-urdu urdu-text' : ''}" ${isUr ? 'dir="rtl" lang="ur"' : ''}>
          <div class="bs-unit-head">
            <input type="checkbox" data-bs-unit-check="${esc(u.id)}" ${allChecked ? 'checked' : ''} ${unitIndet ? 'data-indeterminate="true"' : ''} style="width:17px;height:17px;accent-color:var(--brand);flex-shrink:0;" />
            <button type="button" class="bs-unit-toggle" data-bs-toggle-unit="${esc(u.id)}">
              <span style="flex:1;min-width:0;">${esc(unitLbl)}</span>
              <span style="font-size:11px;color:${someChecked ? 'var(--brand)' : 'var(--muted)'};flex-shrink:0;">
                ${activeChInUnit}/${unitChs.length} ${isExpanded ? '▴' : '▾'}
              </span>
            </button>
          </div>
          ${
            isExpanded
              ? `<div class="bs-ch-list">
                  ${matchedChs
                    .map((ch) => {
                      const chFull = loadedSub?.chapters.find((c) => c.id === ch.id);
                      const chTopics = getChapterNcertTopics(state.topicTaxonomy, activeSubId, ch.id, chFull);
                      const chExpanded = q ? chTopics.length > 0 : expandedChSet.has(ch.id);
                      const chSt = treeStates.chapters.get(ch.id);
                      const chChecked = Boolean(chSt?.checked);
                      const chIndet = Boolean(chSt?.indeterminate);
                      const pickedTopicsInCh = chTopics.filter((t) => {
                        const ts = treeStates.topics.get(t.id);
                        return Boolean(ts?.checked || ts?.indeterminate);
                      }).length;
                      const chLbl = isUr
                        ? `سبق ${ch.id}. ${ch.titleHindi}`
                        : useEn
                          ? `Ch ${ch.id}. ${ch.titleEnglish || ch.titleHindi}`
                          : `अध्याय ${ch.id}. ${ch.titleHindi}`;

                      const topicsHtml =
                        chExpanded && chTopics.length > 0
                          ? `<div class="bs-topic-list">
                              ${chTopics
                                .map((t) => {
                                  const subsList = t.subTopics || [];
                                  const tExpanded = q ? subsList.length > 0 : expandedTopicSet.has(t.id);
                                  const tSt = treeStates.topics.get(t.id);
                                  const tChecked = Boolean(tSt?.checked);
                                  const tIndet = Boolean(tSt?.indeterminate);
                                  const pickedSubsCount = tSt?.selectedCount || 0;
                                  const tTitle = useEn ? t.titleEn : t.titleHi || t.titleEn;
                                  return `
                                    <div class="bs-topic-wrap">
                                      <div class="bs-topic-head">
                                        <input type="checkbox" data-bs-topic-check="${esc(t.id)}" data-bs-topic-ch="${ch.id}" ${tChecked ? 'checked' : ''} ${tIndet ? 'data-indeterminate="true"' : ''} style="width:15px;height:15px;accent-color:var(--brand);flex-shrink:0;" />
                                        <button type="button" class="bs-topic-toggle" data-bs-toggle-topic="${esc(t.id)}">
                                          <span class="bs-topic-code">${esc(t.code)}</span>
                                          <span style="flex:1;min-width:0;">${esc(tTitle)}</span>
                                          ${
                                            subsList.length > 0
                                              ? `<span style="font-size:10.5px;color:${pickedSubsCount > 0 ? 'var(--brand)' : 'var(--muted)'};flex-shrink:0;">${pickedSubsCount > 0 ? `${pickedSubsCount}/${subsList.length}` : subsList.length} ${tExpanded ? '▴' : '▾'}</span>`
                                              : ''
                                          }
                                        </button>
                                      </div>
                                      ${
                                        tExpanded && subsList.length > 0
                                          ? `<div class="bs-subtopic-list">
                                              ${subsList
                                                .map((st) => {
                                                  const stTitle = useEn ? st.titleEn : st.titleHi || st.titleEn;
                                                  const stChecked = selectedSubTopicSet.has(st.id) || tChecked;
                                                  return `
                                                    <label class="bs-subtopic-row">
                                                      <input type="checkbox" data-bs-subtopic-check="${esc(st.id)}" data-bs-subtopic-topic="${esc(t.id)}" data-bs-subtopic-ch="${ch.id}" ${stChecked ? 'checked' : ''} />
                                                      <span class="bs-topic-code">${esc(st.code)}</span>
                                                      <span style="flex:1;min-width:0;">${esc(stTitle)}</span>
                                                    </label>
                                                  `;
                                                })
                                                .join('')}
                                            </div>`
                                          : ''
                                      }
                                    </div>
                                  `;
                                })
                                .join('')}
                            </div>`
                          : '';

                      return `
                        <div class="bs-ch-wrap" data-sub-id="${esc(activeSubId)}">
                          <div class="bs-ch-head">
                            <label class="bs-ch-row" style="flex:1;min-width:0;">
                              <input type="checkbox" data-bs-ch-check="${ch.id}" ${chChecked ? 'checked' : ''} ${chIndet ? 'data-indeterminate="true"' : ''} />
                              ${renderSubjectIndicatorBadgeHtml(activeSubId, useEn)}
                              <span style="flex:1;min-width:0;">${esc(chLbl)}</span>
                            </label>
                            ${
                              chTopics.length > 0
                                ? `<button type="button" class="bs-ch-expand-btn" data-bs-toggle-ch="${ch.id}">${pickedTopicsInCh > 0 ? `🎯 ${pickedTopicsInCh}/${chTopics.length}` : `${ui('Topics', 'टॉपिक')} (${chTopics.length})`} ${chExpanded ? '▴' : '▾'}</button>`
                                : ''
                            }
                          </div>
                          ${topicsHtml}
                        </div>
                      `;
                    })
                    .join('')}
                </div>`
              : ''
          }
        </div>
      `;
    })
    .filter(Boolean)
    .join('');

  const applyDisabled = sp.target === 'testsHierarchy' ? false : selectedSet.size === 0;
  // Compute effective selected NCERT topic count (specific topics if picked for a chapter, else all NCERT topics in that selected chapter)
  let effectiveTopicsCount = 0;
  for (const chId of selectedSet) {
    const chFull = loadedSub?.chapters.find((c) => c.id === chId);
    const chTopics = getChapterNcertTopics(state.topicTaxonomy, activeSubId, chId, chFull);
    const pickedInCh = chTopics.filter((t) => selectedTopicSet.has(t.id)).length;
    effectiveTopicsCount += pickedInCh > 0 ? pickedInCh : Math.max(1, chTopics.length);
  }

  const applySummary =
    counts.subTopicsCount > 0
      ? `${counts.chaptersCount} Ch · ${counts.topicsCount}T · ${counts.subTopicsCount}S`
      : counts.topicsCount > 0
        ? `${counts.chaptersCount} Ch · ${counts.topicsCount} Topics`
        : counts.chaptersCount > 0
          ? `${counts.chaptersCount} Ch`
          : ui('Full Syllabus', 'पूर्ण पाठ्यक्रम');

  const isLockedCustomStudy = Boolean(sp.lockedSubject);
  const lockedSubName = subSummary
    ? isUr
      ? subSummary.nameHindi
      : useEn
        ? subSummary.nameEnglish
        : subSummary.nameHindi
    : '';
  const applyBtnLabel =
    sp.target === 'notesHierarchy' && isLockedCustomStudy
      ? sp.returnToPdfBuilder
        ? `✓ ${ui('Use in PDF Builder', 'PDF स्टूडियो में लागू करें')} (${counts.chaptersCount} ${ui('Ch', 'अध्याय')})`
        : `📖 ${ui('Start Focused Reading', 'फोकस्ड रीडिंग शुरू करें')}`
      : `✓ ${ui('Apply', 'लागू करें')} (${esc(applySummary)})`;

  return renderBottomSheetShellHtml(
    sp.title,
    `
        ${
          isLockedCustomStudy
            ? `<div class="bs-locked-sub-bar" data-sub-id="${esc(activeSubId)}">
                 <div class="bs-locked-sub-left">
                   ${renderSubjectIndicatorBadgeHtml(activeSubId, useEn)}
                   <span class="bs-locked-sub-name">${esc(lockedSubName)}</span>
                 </div>
                 <span class="bs-live-topics-pill">${effectiveTopicsCount} ${ui('Topics Selected', 'टॉपिक चुने गए')}</span>
               </div>`
            : `<div class="bs-sub-strip">
                 ${subs
                   .map(
                     (s) =>
                       `<button type="button" class="bs-sub-chip ${s.id === activeSubId ? 'active' : ''}" data-bs-sub="${esc(s.id)}">${esc(isUrduSubjectId(s.id) ? s.nameHindi : useEnglishFor(s.id) ? s.nameEnglish : s.nameHindi)}</button>`,
                   )
                   .join('')}
               </div>`
        }
        <div class="bs-search-wrap">
          <input type="text" class="bs-search-input" id="bsSearchInput" placeholder="${ui('Search units, chapters, NCERT topics or sub-topics...', 'इकाई, अध्याय, NCERT टॉपिक या उप-टॉपिक खोजें...')}" value="${esc(sp.searchQuery)}" />
        </div>
        <div class="bs-scope-summary">
          <span class="scope-count-badge">${uiCount(counts.unitsCount, 'Unit', 'Units', 'इकाई')}</span>
          <span class="scope-count-badge">${counts.chaptersCount} ${ui('Ch', 'अध्याय')}</span>
          <span class="scope-count-badge">${uiCount(effectiveTopicsCount, 'Topic', 'Topics', 'टॉपिक')}</span>
          ${counts.subTopicsCount > 0 ? `<span class="scope-count-badge">${uiCount(counts.subTopicsCount, 'Sub-Topic', 'Sub-Topics', 'उप-टॉपिक')}</span>` : ''}
        </div>
        <div class="bs-list">
          ${unitsHtml || renderEmptyStateHtml(ui('No matching chapters or topics.', 'कोई अध्याय या टॉपिक नहीं मिला।'), false, 'bs-empty-state')}
        </div>
        <div class="bs-footer">
          <div style="display:flex;gap:6px;">
            <button type="button" class="btn btn-sm" id="btnBsHierarchyAll">${ui('Select All', 'सभी चुनें')}</button>
            <button type="button" class="btn btn-sm" id="btnBsHierarchyClear">${ui('Clear', 'साफ')}</button>
          </div>
          <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;justify-content:flex-end;">
            ${
              sp.target === 'notesHierarchy' && isLockedCustomStudy && !sp.returnToPdfBuilder
                ? `<button type="button" class="btn btn-sm sb-live-btn" id="btnCustomStudyGoLive" ${applyDisabled ? 'disabled' : ''}>🔴 ${ui('Go Live', 'लाइव टेस्ट')}</button>`
                : ''
            }
            <button type="button" class="btn btn-primary btn-sm" id="btnBsHierarchyApply" ${applyDisabled ? 'disabled' : ''}>
              ${applyBtnLabel}
            </button>
          </div>
        </div>
    `,
  );
}

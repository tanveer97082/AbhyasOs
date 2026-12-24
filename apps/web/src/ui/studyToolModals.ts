// Snap-to-Flashcard, Chapter Terminology Flashcards, and All-Formula Pocket
// Sheet modals extracted from src/main.ts. Loaded on demand when any of the
// three study tools is opened, keeping @shared/data/formulaPocketSheet out of the
// initial entry bundle.
import {
  CURATED_FORMULA_BANK,
  FORMULA_SUBJECT_TABS,
  splitFormulaExpression,
  type FormulaPocketEntry,
} from '@shared/data/formulaPocketSheet';
import type { ChapterModel, SubjectFull } from '@shared/types/appTypes';
import { esc, escMath, sanitizeHtmlAllowlist } from '@shared/utils/mathSanitizer';
import { isUrduSubjectId } from '@shared/utils/subjectScopeShared';
import type { AppState, StudyToolModalsShellFns } from '../main';

export type StudyToolModalsState = Pick<
  AppState,
  | 'activeChapterId'
  | 'activeSubjectId'
  | 'chapterFlashcardsFilter'
  | 'chapterFlashcardsFlipped'
  | 'chapterFlashcardsIdx'
  | 'chapterFlashcardsOpen'
  | 'chapterFlashcardsSessionRatings'
  | 'chapterFlashcardsShuffleSeed'
  | 'customFlashcards'
  | 'formulaSheetHideRhs'
  | 'formulaSheetModalOpen'
  | 'formulaSheetRevealed'
  | 'formulaSheetSubjectId'
  | 'formulaSheetUnitId'
  | 'quickRev'
  | 'settings'
  | 'snapFlashcardBack'
  | 'snapFlashcardChapterId'
  | 'snapFlashcardFront'
  | 'snapFlashcardModalOpen'
  | 'snapFlashcardStatus'
  | 'snapFlashcardSubjectId'
  | 'subjectCache'
  | 'ttsActiveSource'
  | 'ttsPlaying'
>;

export interface StudyToolModalsDeps extends StudyToolModalsShellFns {
  state: StudyToolModalsState;
}

export interface FormulaPocketSection {
  chapterId: number;
  title: string;
  unitId: string;
  unitLabel: string;
  formulas: string[];
  diagramCaption?: string;
}

export interface ChapterTermFlashcard {
  id: string;
  term: string;
  definition: string;
  tag: string;
  isUrdu: boolean;
}

export function renderSnapFlashcardModalHtml(deps: StudyToolModalsDeps): string {
  const { containsUrduScript, formatSubjectOptionLabel, getVisibleSubjects, state, ui } = deps;
  if (!state.snapFlashcardModalOpen) return '';
  const visibleSubs = getVisibleSubjects();
  const activeSub = visibleSubs.find((s) => s.id === state.snapFlashcardSubjectId) || visibleSubs[0];
  const chList = activeSub?.chapterSummaries || [];
  const isUrduFront = containsUrduScript(state.snapFlashcardFront) || isUrduSubjectId(state.snapFlashcardSubjectId);
  const isUrduBack = containsUrduScript(state.snapFlashcardBack) || isUrduSubjectId(state.snapFlashcardSubjectId);
  const savedForSub = state.customFlashcards.filter((c) => c.subjectId === (activeSub?.id || state.snapFlashcardSubjectId));

  return `
    <div class="modal-backdrop no-print" id="snapFlashcardBackdrop">
      <div class="modal-panel" style="max-width:540px;">
        <div class="modal-head">
          <div style="font-weight:800;font-size:14.2px;">📷 ${ui('Snap-to-Flashcard (Personal Note Scanner)', 'स्नैप-टू-फ्लैशकार्ड (पर्सनल नोट स्कैनर)')}</div>
          <button type="button" class="btn btn-sm" id="btnCloseSnapFlashcard">✕</button>
        </div>
        <div class="modal-body" style="padding:12px 14px;display:flex;flex-direction:column;gap:9px;">
          <input type="file" id="snapFlashcardWebOcrInput" accept="image/*" capture="environment" style="display:none;" />
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
            <select id="snapFcSubjectSelect" class="form-select" style="padding:7px 8px;border-radius:8px;border:1px solid var(--border-subtle);background:var(--bg-card);color:var(--text-primary);font-size:12px;font-weight:700;">
              ${visibleSubs.map((s) => `<option value="${esc(s.id)}" ${s.id === (activeSub?.id || '') ? 'selected' : ''}>${esc(formatSubjectOptionLabel(s))}</option>`).join('')}
            </select>
            <select id="snapFcChapterSelect" class="form-select" style="padding:7px 8px;border-radius:8px;border:1px solid var(--border-subtle);background:var(--bg-card);color:var(--text-primary);font-size:12px;font-weight:700;">
              ${chList.map((c) => `<option value="${c.id}" ${c.id === state.snapFlashcardChapterId ? 'selected' : ''}>Ch ${c.id}. ${esc((state.settings.studyMedium === 'en' ? c.titleEnglish || c.titleHindi : c.titleHindi).slice(0, 34))}</option>`).join('')}
            </select>
          </div>
          <button type="button" class="btn btn-primary btn-sm" id="btnSnapFcScanOcr">📷 ${ui('Scan Class Note Photo (Hindi · English · Urdu OCR)', 'नोट की फ़ोटो स्कैन करें (हिंदी · English · उर्दू OCR)')}</button>
          ${state.snapFlashcardStatus ? `<div style="font-size:11.4px;font-weight:700;color:var(--brand);">${esc(state.snapFlashcardStatus)}</div>` : ''}
          <div>
            <label style="font-size:11.4px;font-weight:800;color:var(--muted);display:block;margin-bottom:3px;">${ui('Front (Question / Formula Heading)', 'सामने (प्रश्न / सूत्र शीर्षक)')}</label>
            <textarea id="snapFcFrontInput" class="snap-fc-textarea ${isUrduFront ? 'rtl-urdu' : ''}" ${isUrduFront ? 'dir="rtl" lang="ur"' : ''} style="min-height:54px;" placeholder="${ui('e.g., State Gauss Theorem / Ohm Law...', 'जैसे: गॉस प्रमेय का सूत्र और मात्रक...')}">${esc(state.snapFlashcardFront)}</textarea>
          </div>
          <div>
            <label style="font-size:11.4px;font-weight:800;color:var(--muted);display:block;margin-bottom:3px;">${ui('Back (OCR Scanned Answer / Key Note)', 'पीछे (OCR स्कैन किया उत्तर / नोट)')}</label>
            <textarea id="snapFcBackInput" class="snap-fc-textarea ${isUrduBack ? 'rtl-urdu' : ''}" ${isUrduBack ? 'dir="rtl" lang="ur"' : ''} placeholder="${ui('Scanned OCR text appears here — edit freely before saving...', 'OCR से स्कैन किया टेक्स्ट यहाँ आएगा — सहेजने से पहले संपादित कर सकते हैं...')}">${esc(state.snapFlashcardBack)}</textarea>
          </div>
          <div style="display:flex;gap:8px;justify-content:flex-end;">
            <button type="button" class="btn btn-sm" id="btnCancelSnapFlashcard">${ui('Close', 'बंद करें')}</button>
            <button type="button" class="btn btn-ok btn-sm" id="btnSaveSnapFlashcard">💾 ${ui('Save Personal Flashcard', 'पर्सनल फ्लैशकार्ड सहेजें')}</button>
          </div>
          ${
            savedForSub.length > 0
              ? `<div style="border-top:1px solid var(--border-subtle);padding-top:8px;">
                  <div style="font-size:11.4px;font-weight:800;color:var(--brand-dark);margin-bottom:5px;">📚 ${ui(`My Snap Flashcards (${savedForSub.length})`, `मेरे स्नैप फ्लैशकार्ड (${savedForSub.length})`)}</div>
                  <div style="max-height:140px;overflow-y:auto;display:flex;flex-direction:column;gap:5px;">
                    ${savedForSub
                      .slice(0, 12)
                      .map(
                        (c) => `
                        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:6px 8px;border-radius:8px;border:1px solid var(--border-subtle);background:var(--bg-elevated);">
                          <div style="min-width:0;flex:1;" ${c.isUrdu ? 'dir="rtl" lang="ur"' : ''}>
                            <div style="font-size:11.6px;font-weight:800;color:var(--text-primary);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">Ch ${c.chapterId} · ${esc(c.front)}</div>
                            <div style="font-size:10.8px;color:var(--muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(c.back)}</div>
                          </div>
                          <button type="button" class="btn btn-sm settings-danger-btn" data-delete-snap-card="${esc(c.id)}">🗑</button>
                        </div>`,
                      )
                      .join('')}
                  </div>
                </div>`
              : ''
          }
        </div>
      </div>
    </div>
  `;
}

export function buildFormulaPocketSections(subject: SubjectFull, unitIdFilter: string, useEn: boolean): FormulaPocketSection[] {
  const formulaPattern = /[=∝∫∑√±^²³λΩμπεΔΦ×÷]|SI|मात्रक|unit|constant|नियतांक|सूत्र|formula|law|नियम|equation|समीकरण|reaction|अभिक्रिया|→|⇌|pH|mol|Hz|N·m|J\/|V\/|C²|m\/s|kg/i;
  const chapters = unitIdFilter && unitIdFilter !== 'all'
    ? subject.chapters.filter((c) => c.unitId === unitIdFilter)
    : subject.chapters;

  return chapters.map((ch) => {
    const facts = useEn && ch.importantFactsEn?.length ? ch.importantFactsEn : ch.importantFacts || [];
    const keyGroups = useEn && ch.keyPointGroupsEn?.length ? ch.keyPointGroupsEn : ch.keyPointGroups || [];
    const pool: string[] = [];
    facts.forEach((f) => {
      const s = String(f || '').trim();
      if (s) pool.push(s);
    });
    keyGroups.forEach((g) => {
      (g.points || []).forEach((pt) => {
        const s = String(pt || '').trim();
        if (s && formulaPattern.test(s)) pool.push(`${g.heading}: ${s}`);
      });
    });
    if (!useEn && Array.isArray(ch.definitions)) {
      ch.definitions.slice(0, 4).forEach((d) => {
        if (d?.term && d?.definition && formulaPattern.test(`${d.term} ${d.definition}`)) {
          pool.push(`${d.term}: ${d.definition}`);
        }
      });
    }
    const prioritized = [
      ...pool.filter((x) => formulaPattern.test(x)),
      ...pool.filter((x) => !formulaPattern.test(x)),
    ];
    const unique: string[] = [];
    const seen = new Set<string>();
    for (const item of prioritized) {
      const k = item.toLowerCase().slice(0, 48);
      if (!seen.has(k)) {
        seen.add(k);
        unique.push(item);
      }
      if (unique.length >= 6) break;
    }
    return {
      chapterId: ch.id,
      title: useEn ? ch.titleEnglish || ch.titleHindi : ch.titleHindi,
      unitId: ch.unitId,
      unitLabel: useEn && ch.unitLabelEn ? ch.unitLabelEn : ch.unitLabel,
      formulas: unique,
      diagramCaption: ch.diagram?.title ? (useEn && ch.diagram.titleEn ? ch.diagram.titleEn : ch.diagram.title) : undefined,
    };
  }).filter((s) => s.formulas.length > 0 || Boolean(s.diagramCaption));
}

export function buildFormulaPocketA4PrintHtml(
  subjectTitle: string,
  unitLabel: string,
  curatedEntries: FormulaPocketEntry[],
  sections: FormulaPocketSection[],
  isUrdu: boolean,
  useEn: boolean,
): string {
  const curatedCardsHtml = curatedEntries
    .map(
      (item) => `
      <div class="fp-card">
        <div class="fp-head"><span>${esc(useEn ? item.nameEn : item.nameHi)}</span><span class="fp-tag">${esc(item.chapterTag)}</span></div>
        <div class="fp-eq"><strong>${item.lhsHtml}</strong> <span class="fp-op">${esc(item.op)}</span> <span>${item.rhsHtml}</span></div>
        <div class="fp-si"><strong>SI / Key:</strong> ${escMath(item.siUnit)}</div>
        <div class="fp-tip"><strong>VVI Tip:</strong> ${escMath(useEn ? item.vviTipEn : item.vviTipHi)}</div>
      </div>`,
    )
    .join('');

  const chapterCardsHtml = sections
    .slice(0, curatedEntries.length ? 8 : 16)
    .map(
      (s) => `
      <div class="fp-card">
        <div class="fp-head"><span>Ch ${s.chapterId}. ${esc(s.title)}</span></div>
        <ul>${s.formulas.slice(0, curatedEntries.length ? 4 : 6).map((f) => `<li>${escMath(f)}</li>`).join('')}</ul>
        ${s.diagramCaption ? `<div class="fp-diag">🔬 Diagram: ${esc(s.diagramCaption)}</div>` : ''}
      </div>`,
    )
    .join('');

  return `<!DOCTYPE html><html lang="${isUrdu ? 'ur' : useEn ? 'en' : 'hi'}"><head><meta charset="utf-8" /><meta name="color-scheme" content="light only" />
    <title>${esc(subjectTitle)} — 1-Page Exam-Day Formula Pocket Sheet</title>
    <style>
      :root { color-scheme: light only; }
      @page { size: A4 portrait; margin: 8mm; }
      * { box-sizing: border-box; }
      html, body { margin: 0; padding: 3mm; background: #FFFFFF !important; color: #000000 !important; -webkit-print-color-adjust: exact; print-color-adjust: exact; font-family: ${isUrdu ? "'Noto Nastaliq Urdu', 'Noto Naskh Arabic', serif" : "'Noto Sans Devanagari', 'Segoe UI', Arial, sans-serif"}; font-size: ${isUrdu ? '12.5pt' : '8.6pt'}; line-height: ${isUrdu ? '2.05' : '1.3'}; }
      .fp-banner { border-bottom: 2px solid #0F4C5C; padding-bottom: 4px; margin-bottom: 6px; display: flex; justify-content: space-between; align-items: baseline; direction: ltr; }
      .fp-banner h1 { margin: 0; font-size: 12pt; color: #0F4C5C; }
      .fp-banner span { font-size: 8pt; color: #1E293B; font-weight: 700; }
      .fp-grid { column-count: ${isUrdu ? '1' : '2'}; column-gap: 7px; ${isUrdu ? 'direction: rtl; text-align: right;' : ''} }
      .fp-card { break-inside: avoid; border: 1px solid #CBD5E1; border-radius: 5px; padding: ${isUrdu ? '10px 12px' : '5px 7px'}; margin-bottom: 6px; background: #FFFFFF; color: #000000; }
      .fp-head { display: flex; justify-content: space-between; align-items: baseline; gap: 4px; font-weight: 800; font-size: ${isUrdu ? '12.5pt' : '8.9pt'}; color: #0F4C5C; border-bottom: 1px solid #E2E8F0; padding-bottom: 2px; margin-bottom: 3px; }
      .fp-tag { font-size: 7.4pt; color: #475569; background: #F1F5F9; padding: 1px 4px; border-radius: 4px; }
      .fp-eq { background: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 4px; padding: 3px 5px; margin-bottom: 3px; font-size: 9pt; line-height: 1.4; }
      .fp-op { color: #0F4C5C; font-weight: 900; }
      .fp-si { font-size: 7.9pt; color: #334155; margin-bottom: 2px; }
      .fp-tip { font-size: 7.9pt; color: #92400E; background: #FFFBEB; border-left: 2.5px solid #F59E0B; padding: 2px 5px; border-radius: 3px; }
      .math-vec { display: inline-flex; flex-direction: column; align-items: center; justify-content: flex-end; font-style: italic; font-weight: 700; padding: 0 0.08em; line-height: 1; vertical-align: baseline; }
      .math-vec::before { content: "→"; display: block; font-style: normal; font-size: 0.62em; line-height: 0.55; margin-bottom: 0.05em; }
      .math-frac { display: inline-flex; flex-direction: column; align-items: center; vertical-align: middle; margin: 0 0.14em; line-height: 1.06; font-size: 0.86em; }
      .math-frac .math-num { border-bottom: 1px solid currentColor; padding: 0 0.18em 0.05em; }
      .math-frac .math-den { padding: 0.05em 0.18em 0; }
      ul { margin: ${isUrdu ? '0 16px 0 0' : '0 0 0 13px'}; padding: 0; }
      li { margin-bottom: 2px; }
      .fp-diag { margin-top: 3px; font-size: 7.9pt; font-weight: 700; color: #0369A1; }
    </style></head><body>
      <div class="fp-banner">
        <h1>📐 ${esc(subjectTitle)} — 1-Page Exam-Day Formula Pocket Sheet</h1>
        <span>${esc(unitLabel)} · BSEB Class 12 (2027)</span>
      </div>
      <div class="fp-grid"${isUrdu ? ' dir="rtl" lang="ur"' : ''}>${curatedCardsHtml}${chapterCardsHtml}</div>
    </body></html>`;
}

export function extractChapterTerminologyCards(
  deps: StudyToolModalsDeps,
  subjectId: string,
  chapter: ChapterModel,
  useEn: boolean,
): ChapterTermFlashcard[] {
  const { containsUrduScript, state } = deps;
  const isUrdu = isUrduSubjectId(subjectId);
  const cards: ChapterTermFlashcard[] = [];
  const seen = new Set<string>();

  const pushCard = (rawTerm: string, rawDef: string, tag: string) => {
    const term = rawTerm.replace(/\s+/g, ' ').replace(/^[\d.\s•\-–—]+/, '').replace(/[:：\-–—]+$/, '').trim();
    const def = rawDef.replace(/\s+/g, ' ').trim();
    if (!term || !def || term.length < 2 || def.length < 4) return;
    if (term.length > 130) return;
    const key = term.toLowerCase().slice(0, 56);
    if (seen.has(key)) return;
    seen.add(key);
    cards.push({
      id: `chfc_${subjectId}_${chapter.id}_${cards.length + 1}`,
      term,
      definition: def.length > 360 ? `${def.slice(0, 357)}…` : def,
      tag,
      isUrdu: isUrdu || containsUrduScript(`${term} ${def}`),
    });
  };

  if (Array.isArray(chapter.definitions)) {
    chapter.definitions.forEach((d) => {
      const lbl = d.englishTerm && d.englishTerm !== d.term ? `${d.term} (${d.englishTerm})` : d.term;
      pushCard(lbl, d.definition, isUrdu ? 'اصطلاح و تعریف' : useEn ? 'NCERT Definition' : 'NCERT परिभाषा');
    });
  }

  const htmlSrc =
    useEn && chapter.fullNotesHtmlEn && chapter.fullNotesHtmlEn.trim()
      ? chapter.fullNotesHtmlEn
      : chapter.fullNotesHtml || '';
  if (htmlSrc && typeof document !== 'undefined') {
    const host = document.createElement('div');
    host.innerHTML = sanitizeHtmlAllowlist(htmlSrc);

    host.querySelectorAll('li, p').forEach((node) => {
      if (cards.length >= 26) return;
      if (node.closest('.ncert-examples-sec, .ncert-exercise-sec')) return;
      const bold = node.querySelector('b, strong');
      if (!bold) return;
      const boldTxt = (bold.textContent || '').replace(/\s+/g, ' ').trim();
      const fullTxt = (node.textContent || '').replace(/\s+/g, ' ').trim();
      if (!boldTxt || fullTxt.length <= boldTxt.length + 6) return;
      const idx = fullTxt.indexOf(boldTxt);
      if (idx > 6) return;
      const rest = fullTxt
        .slice(idx + boldTxt.length)
        .replace(/^[\s:：\-–—=→]+/, '')
        .trim();
      if (rest.length >= 8) {
        const isFormula = /[=∑∫λμΩαβγ°√^]|SI|unit|मात्रक|सूत्र/i.test(`${boldTxt} ${rest}`);
        pushCard(
          boldTxt,
          rest,
          isUrdu
            ? 'اہم اصطلاح'
            : isFormula
              ? useEn
                ? 'Formula / Law'
                : 'सूत्र / नियम'
              : useEn
                ? 'Key Term'
                : 'मुख्य शब्दावली',
        );
      }
    });

    host.querySelectorAll('table tbody tr').forEach((tr) => {
      if (cards.length >= 28) return;
      const cells = Array.from(tr.querySelectorAll('td')).map((td) => (td.textContent || '').replace(/\s+/g, ' ').trim());
      if (cells.length >= 2 && cells[0] && cells[1] && cells[0].length <= 85) {
        const defVal = cells.slice(1).filter(Boolean).join(' · ');
        pushCard(cells[0], defVal, isUrdu ? 'جدول نکتہ' : useEn ? 'Quick Table Fact' : 'सारणी तथ्य');
      }
    });
  }

  const groups =
    useEn && chapter.keyPointGroupsEn?.length ? chapter.keyPointGroupsEn : chapter.keyPointGroups || [];
  groups.forEach((g) => {
    (g.points || []).forEach((pt) => {
      if (cards.length >= 28) return;
      const split = pt.match(/^([^:：\-–—]{3,85})[:：\-–—]\s*(.{8,})$/);
      if (split) {
        pushCard(split[1], split[2], g.heading.slice(0, 32));
      }
    });
  });

  const facts =
    useEn && chapter.importantFactsEn?.length ? chapter.importantFactsEn : chapter.importantFacts || [];
  facts.forEach((f, idx) => {
    if (cards.length >= 30) return;
    const split = f.match(/^([^:：\-–—]{3,85})[:：\-–—]\s*(.{8,})$/);
    if (split) {
      pushCard(split[1], split[2], isUrdu ? 'بورڈ VVI نکتہ' : useEn ? 'VVI Exam Fact' : 'बोर्ड VVI तथ्य');
    } else if (cards.length < 10) {
      pushCard(
        isUrdu ? `اہم نکتہ #${idx + 1}` : useEn ? `Key Concept #${idx + 1}` : `मुख्य तथ्य #${idx + 1}`,
        f,
        isUrdu ? 'بورڈ VVI' : 'VVI Recall',
      );
    }
  });

  if (state.chapterFlashcardsShuffleSeed > 0 && cards.length > 1) {
    let seed = state.chapterFlashcardsShuffleSeed;
    for (let i = cards.length - 1; i > 0; i--) {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      const j = seed % (i + 1);
      const tmp = cards[i];
      cards[i] = cards[j];
      cards[j] = tmp;
    }
  }

  return cards.slice(0, 28);
}

export function getFilteredChapterFlashcards(deps: StudyToolModalsDeps): {
  sub: SubjectFull | undefined;
  chapter: ChapterModel | undefined;
  allCards: ChapterTermFlashcard[];
  filteredCards: ChapterTermFlashcard[];
  knownCount: number;
  reviseCount: number;
} {
  const { state, useEnglishFor } = deps;
  const sub = state.subjectCache.get(state.activeSubjectId);
  const chapter = sub?.chapters.find((c) => c.id === state.activeChapterId) || sub?.chapters[0];
  if (!sub || !chapter) {
    return { sub, chapter, allCards: [], filteredCards: [], knownCount: 0, reviseCount: 0 };
  }
  const useEn = useEnglishFor(sub.id);
  const allCards = extractChapterTerminologyCards(deps, sub.id, chapter, useEn);
  let knownCount = 0;
  let reviseCount = 0;
  allCards.forEach((c) => {
    const r = state.chapterFlashcardsSessionRatings[c.id] || state.quickRev.cardMastery[c.id]?.status;
    if (r === 'known') knownCount++;
    else if (r === 'revise') reviseCount++;
  });
  const filteredCards = allCards.filter((c) => {
    if (state.chapterFlashcardsFilter === 'all') return true;
    const r = state.chapterFlashcardsSessionRatings[c.id] || state.quickRev.cardMastery[c.id]?.status;
    if (state.chapterFlashcardsFilter === 'known') return r === 'known';
    return r !== 'known';
  });
  return { sub, chapter, allCards, filteredCards, knownCount, reviseCount };
}

export function renderChapterFlashcardsModalHtml(deps: StudyToolModalsDeps): string {
  const { state, ui, useEnglishFor } = deps;
  if (!state.chapterFlashcardsOpen) return '';
  const { sub, chapter, allCards, filteredCards, knownCount, reviseCount } = getFilteredChapterFlashcards(deps);
  if (!sub || !chapter) return '';
  const isUrdu = isUrduSubjectId(sub.id);
  const useEn = useEnglishFor(sub.id);
  const chTitle = isUrdu
    ? chapter.titleHindi
    : useEn
      ? chapter.titleEnglish || chapter.titleHindi
      : chapter.titleHindi;
  const total = filteredCards.length;
  const isComplete = total > 0 && state.chapterFlashcardsIdx >= total;
  const activeCard = !isComplete && total > 0 ? filteredCards[state.chapterFlashcardsIdx] : null;
  const pct = allCards.length > 0 ? Math.round((knownCount / allCards.length) * 100) : 0;

  return `
    <div class="modal-backdrop no-print" id="chapterFlashcardsBackdrop" dir="ltr">
      <div class="modal-panel ch-fc-modal-panel" role="dialog" aria-modal="true" aria-label="${ui('Chapter Terminology Flashcards', 'अध्याय शब्दावली फ्लैशकार्ड')}">
        <div class="modal-head fc-modal-head" dir="ltr">
          <div style="min-width:0;flex:1;">
            <div style="font-weight:900;font-size:14.2px;">🃏 ${ui('Swipeable Terminology Flashcards', 'स्वाइप शब्दावली फ्लैशकार्ड')}</div>
            <div style="font-size:11.6px;color:var(--muted);margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;" ${isUrdu ? 'class="urdu-text" dir="rtl" lang="ur"' : ''}>
              ${isUrdu ? `سبق ${chapter.id}: ${esc(chTitle)}` : `Ch ${chapter.id}: ${esc(chTitle)}`}
            </div>
          </div>
          <button type="button" class="btn btn-sm" id="btnCloseChapterFlashcards" aria-label="${ui('Close', 'बंद करें')}">✕</button>
        </div>

        <div class="ch-fc-modal-body">
          <div class="ch-fc-deck-meta">
            <span>${activeCard ? `${ui('Card', 'कार्ड')} <strong>${state.chapterFlashcardsIdx + 1} / ${total}</strong>` : `${allCards.length} ${ui('Terms', 'शब्दावली')}`}</span>
            <span>
              <strong style="color:var(--ok);">✓ ${knownCount}</strong> ·
              <strong style="color:var(--warn);">↻ ${reviseCount}</strong> ·
              <strong>${pct}%</strong>
            </span>
          </div>

          <div class="ch-fc-progress-track" aria-hidden="true">
            <div class="ch-fc-progress-fill" style="width:${pct}%;"></div>
          </div>

          <div class="ch-fc-filter-bar">
            <button type="button" class="ch-fc-filter-btn ${state.chapterFlashcardsFilter === 'all' ? 'active' : ''}" data-ch-fc-filter="all">${ui('All', 'सभी')} (${allCards.length})</button>
            <button type="button" class="ch-fc-filter-btn ${state.chapterFlashcardsFilter === 'revise' ? 'active' : ''}" data-ch-fc-filter="revise">${ui('To Revise', 'दोहराएं')} (${allCards.length - knownCount})</button>
            <button type="button" class="ch-fc-filter-btn ${state.chapterFlashcardsFilter === 'known' ? 'active' : ''}" data-ch-fc-filter="known">${ui('Mastered', 'याद')} (${knownCount})</button>
            <button type="button" class="ch-fc-filter-btn" id="btnChFcShuffle" style="margin-left:auto;">🔀 ${ui('Shuffle', 'शफल')}</button>
          </div>

          ${
            allCards.length === 0
              ? `<div class="ch-fc-done-box">
                   <div style="font-size:28px;margin-bottom:6px;">📘</div>
                   <div style="font-weight:800;font-size:14px;">${ui('No terminology cards found for this chapter yet.', 'इस अध्याय के लिए शब्दावली कार्ड उपलब्ध नहीं हैं।')}</div>
                 </div>`
              : total === 0
                ? `<div class="ch-fc-done-box">
                     <div style="font-size:28px;margin-bottom:6px;">✨</div>
                     <div style="font-weight:800;font-size:14.5px;margin-bottom:6px;">${ui('No cards in this filter!', 'इस फ़िल्टर में कोई कार्ड नहीं है!')}</div>
                     <button type="button" class="btn btn-primary btn-sm" data-ch-fc-filter="all">${ui('Show All Chapter Terms', 'सभी शब्दावली दिखाएं')}</button>
                   </div>`
                : isComplete
                  ? `<div class="ch-fc-done-box">
                       <div style="font-size:34px;margin-bottom:6px;">🎉</div>
                       <div style="font-weight:900;font-size:16px;color:var(--ok);margin-bottom:6px;">${ui('Chapter Terminology Round Complete!', 'अध्याय शब्दावली रिवीज़न पूर्ण!')}</div>
                       <div style="font-size:12.6px;color:var(--muted);margin-bottom:14px;">
                         ${ui('Mastered', 'याद')}: <strong>${knownCount}/${allCards.length}</strong> (${pct}%) · ${ui('Revise Again', 'फिर दोहराएं')}: <strong>${reviseCount}</strong>
                       </div>
                       <div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap;">
                         ${allCards.length - knownCount > 0 ? `<button type="button" class="btn btn-primary btn-sm" id="btnChFcPracticeMissed">↻ ${ui('Practice Unmastered', 'बाकी दोहराएं')} (${allCards.length - knownCount})</button>` : ''}
                         <button type="button" class="btn btn-sm" id="btnChFcRestartAll">↺ ${ui('Review All Again', 'सभी फिर से देखें')}</button>
                       </div>
                     </div>`
                  : activeCard
                    ? `
                      <div class="fc-swipe-gesture-hint" aria-hidden="true">
                        <span class="hint-left">← ${ui('Swipe Left: Revise', 'बाएँ स्वाइप: दोहराएं')}</span>
                        <span>${ui('Tap Card: Flip', 'टैप: पलटें')}</span>
                        <span class="hint-right">${ui('Swipe Right: Mastered', 'दाएँ स्वाइप: याद')} →</span>
                      </div>
                      <div class="ch-fc-stage">
                        <div class="fc-swipe-wrap">
                          <div class="fc-swipe-card-shell" id="chFcSwipeShell" data-ch-fc-id="${esc(activeCard.id)}">
                            <div class="fc-swipe-stamp stamp-right">✓ ${ui('Mastered', 'याद')}</div>
                            <div class="fc-swipe-stamp stamp-left">↻ ${ui('Revise', 'दोहराएं')}</div>
                            <div class="fc-scene ${activeCard.isUrdu ? 'rtl-urdu urdu-text' : ''}" ${activeCard.isUrdu ? 'dir="rtl" lang="ur"' : ''}>
                              <div class="fc-card ${state.chapterFlashcardsFlipped ? 'flipped' : ''}" id="chFcFlipCard">
                                <div class="fc-face fc-front">
                                  <div class="fc-tag">${esc(activeCard.tag)}</div>
                                  <div class="fc-body">${escMath(activeCard.term)}</div>
                                  <div class="fc-hint"><span>${activeCard.isUrdu ? 'تعریف دیکھنے کے لیے ٹیپ کریں' : ui('Tap to reveal definition / formula', 'परिभाषा / सूत्र देखने के लिए टैप करें')}</span><span>↻</span></div>
                                </div>
                                <div class="fc-face fc-back">
                                  <div class="fc-tag">${activeCard.isUrdu ? 'تعریف / اہم وضاحت' : ui('NCERT Definition / Key', 'NCERT परिभाषा / मुख्य उत्तर')}</div>
                                  <div class="fc-body">${escMath(activeCard.definition)}</div>
                                  <div class="fc-hint"><span>${activeCard.isUrdu ? 'دائیں سوائپ: یاد · بائیں سوائپ: دوبارہ' : ui('Swipe right if known · left to revise', 'याद हो तो दाएँ · दोहराने हेतु बाएँ स्वाइप')}</span><span>✓</span></div>
                                </div>
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                      <div class="ch-fc-controls fc-modal-controls" dir="ltr">
                        <button type="button" class="ch-fc-action-btn revise" id="btnChFcMarkRevise">↻ ${ui('Revise', 'दोहराएं')}</button>
                        <button type="button" class="ch-fc-action-btn flip" id="btnChFcFlip">🔄 ${ui('Flip', 'पलटें')}</button>
                        <button type="button" class="ch-fc-action-btn known" id="btnChFcMarkKnown">✓ ${ui('Mastered', 'याद है')}</button>
                      </div>
                    `
                    : ''
          }
        </div>
      </div>
    </div>
  `;
}

export function getActiveFormulaSheetData(deps: StudyToolModalsDeps): {
  subjectId: string;
  useEn: boolean;
  isUrdu: boolean;
  units: Array<{ id: string; label: string }>;
  curated: FormulaPocketEntry[];
  chapterSections: FormulaPocketSection[];
} {
  const { getVisibleSubjects, state, useEnglishFor } = deps;
  const visibleSubs = getVisibleSubjects();
  const activeSubId = state.formulaSheetSubjectId || 'physics';
  const fullSub = state.subjectCache.get(activeSubId);
  const isUrdu = isUrduSubjectId(activeSubId);
  const useEn = useEnglishFor(activeSubId);
  const curatedAll = CURATED_FORMULA_BANK[activeSubId] || [];

  const unitMap = new Map<string, string>();
  if (curatedAll.length) {
    curatedAll.forEach((item) => {
      if (!unitMap.has(item.unitId)) {
        unitMap.set(item.unitId, useEn ? item.unitLabelEn : item.unitLabelHi);
      }
    });
  } else {
    const summary = visibleSubs.find((s) => s.id === activeSubId);
    (fullSub?.chapters || []).forEach((ch) => {
      if (!unitMap.has(ch.unitId)) unitMap.set(ch.unitId, useEn && ch.unitLabelEn ? ch.unitLabelEn : ch.unitLabel);
    });
    if (unitMap.size === 0 && summary) {
      summary.units.forEach((u) => {
        unitMap.set(u.id, useEn ? u.titleEnglish : u.titleHindi);
      });
    }
  }

  const unitFilter = state.formulaSheetUnitId === 'all' || unitMap.has(state.formulaSheetUnitId)
    ? state.formulaSheetUnitId
    : 'all';

  const curated = unitFilter === 'all'
    ? curatedAll
    : curatedAll.filter((item) => item.unitId === unitFilter);

  const chapterSections = fullSub
    ? buildFormulaPocketSections(
        fullSub,
        curatedAll.length ? 'all' : unitFilter,
        useEn,
      )
    : [];

  return {
    subjectId: activeSubId,
    useEn,
    isUrdu,
    units: Array.from(unitMap.entries()).map(([id, label]) => ({ id, label })),
    curated,
    chapterSections,
  };
}

export function buildFormulaPocketPrintHtmlForState(deps: StudyToolModalsDeps): {
  subjectId: string;
  html: string;
} {
  const { formatSubjectDisplayName, state, ui } = deps;
  const data = getActiveFormulaSheetData(deps);
  const tabMeta = FORMULA_SUBJECT_TABS.find((t) => t.id === data.subjectId);
  const fullSub = state.subjectCache.get(data.subjectId);
  const subjectTitle = tabMeta
    ? (data.useEn ? tabMeta.labelEn : tabMeta.labelHi)
    : fullSub
      ? formatSubjectDisplayName(fullSub)
      : data.subjectId;
  const unitLbl =
    state.formulaSheetUnitId === 'all'
      ? ui('All Units', 'सभी इकाइयाँ')
      : data.units.find((u) => u.id === state.formulaSheetUnitId)?.label || state.formulaSheetUnitId;
  const html = buildFormulaPocketA4PrintHtml(
    subjectTitle,
    unitLbl,
    data.curated,
    data.chapterSections,
    data.isUrdu,
    data.useEn,
  );
  return { subjectId: data.subjectId, html };
}

export function renderFormulaPocketSheetModalHtml(deps: StudyToolModalsDeps): string {
  const { state, ui, uiCount } = deps;
  if (!state.formulaSheetModalOpen) return '';
  const { subjectId, useEn, isUrdu, units, curated, chapterSections } = getActiveFormulaSheetData(deps);
  const isReadingFormulas = state.ttsPlaying && state.ttsActiveSource === 'formula_sheet';
  const hideRhs = state.formulaSheetHideRhs;

  const totalRecallable =
    curated.length +
    chapterSections.slice(0, curated.length ? 6 : 16).reduce((acc, s) => acc + s.formulas.length, 0);
  const revealedCount = Object.values(state.formulaSheetRevealed).filter(Boolean).length;

  const renderRecallableRow = (key: string, lhsHtml: string, op: string, rhsHtml: string) => {
    const isRevealed = !hideRhs || Boolean(state.formulaSheetRevealed[key]);
    if (!hideRhs) {
      return `
        <div class="fp-formula-row">
          <span class="fp-lhs">${lhsHtml}</span>
          <span class="fp-op">${esc(op)}</span>
          <span class="fp-rhs">${rhsHtml}</span>
        </div>`;
    }
    return `
      <button type="button" class="fp-formula-row recall-clickable ${isRevealed ? 'recall-revealed' : ''}" data-fp-reveal-id="${esc(key)}" aria-pressed="${isRevealed ? 'true' : 'false'}">
        <span class="fp-lhs">${lhsHtml}</span>
        <span class="fp-op">${esc(op)}</span>
        ${
          isRevealed
            ? `<span class="fp-rhs">${rhsHtml}</span>`
            : `<span class="fp-rhs-hidden-wrap"><span class="fp-rhs">${rhsHtml}</span><span class="fp-rhs-tap-hint">👁 ${ui('Tap to Reveal', 'देखने हेतु टैप')}</span></span>`
        }
      </button>`;
  };

  return `
    <div class="modal-backdrop no-print" id="formulaSheetBackdrop">
      <div class="modal-panel formula-pocket-modal-panel" role="dialog" aria-modal="true" aria-label="${ui('All-Formula Pocket Sheet', 'ऑल-फ़ॉर्मूला पॉकेट शीट')}">
        <div class="modal-head">
          <div>
            <div style="font-weight:900;font-size:14.4px;">📐 ${ui('All-Formula Pocket Sheet', 'ऑल-फ़ॉर्मूला पॉकेट शीट')}</div>
            <div style="font-size:11.2px;color:var(--text-secondary);margin-top:2px;">${ui('1-Page Exam-Day Cheat Sheet · Formulas, SI Units, Constants & Board VVI Tips', '1-पेज परीक्षा-दिन चीट शीट · सूत्र, SI मात्रक, नियतांक व बोर्ड VVI टिप्स')}</div>
          </div>
          <button type="button" class="btn btn-sm" id="btnCloseFormulaSheet" aria-label="${ui('Close', 'बंद करें')}">✕</button>
        </div>

        <div class="modal-body" style="padding:12px 14px;overflow-y:auto;flex:1;">
          <div class="fp-subject-pills" role="tablist" aria-label="${ui('Formula Sheet Subjects', 'फ़ॉर्मूला शीट विषय')}">
            ${FORMULA_SUBJECT_TABS.map(
              (tab) => `
              <button type="button" role="tab" aria-selected="${subjectId === tab.id ? 'true' : 'false'}" class="fp-subject-pill ${subjectId === tab.id ? 'active' : ''}" data-fp-sub="${tab.id}">
                <span>${tab.icon}</span>
                <span>${useEn ? tab.labelEn : tab.labelHi}</span>
              </button>`,
            ).join('')}
          </div>

          <div class="fp-toolbar-row">
            <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;flex:1;min-width:170px;">
              <select id="formulaSheetUnitSelect" style="flex:1;min-width:155px;padding:6px 8px;border-radius:8px;border:1px solid var(--border-subtle);background:var(--bg-card);color:var(--text-primary);font-size:12px;font-weight:700;">
                <option value="all" ${state.formulaSheetUnitId === 'all' ? 'selected' : ''}>${ui('All Units (Complete Sheet)', 'सभी इकाइयाँ (पूर्ण शीट)')}</option>
                ${units
                  .map((u) => `<option value="${esc(u.id)}" ${state.formulaSheetUnitId === u.id ? 'selected' : ''}>${esc(u.label)}</option>`)
                  .join('')}
              </select>
            </div>
            <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">
              <button type="button" class="btn btn-sm fp-recall-btn ${hideRhs ? 'active' : ''}" id="btnToggleFormulaHideRhs">
                ${hideRhs ? `👁 ${ui('Show All RHS', 'सभी सूत्र दिखाएँ')}` : `👁 ${ui('Hide RHS to Test Memory', 'याददाश्त टेस्ट (RHS छिपाएँ)')}`}
              </button>
              <button type="button" class="btn btn-sm" id="btnListenFormulaSheet">${isReadingFormulas ? `⏹ ${ui('Stop', 'रोकें')}` : `🔊 ${ui('Listen', 'सुनें')}`}</button>
              <button type="button" class="btn btn-primary btn-sm" id="btnPrintFormulaPocketSheet">📥 ${ui('Save 1-Page A4 PDF', '1-पेज A4 PDF सेव')}</button>
            </div>
          </div>

          ${
            hideRhs
              ? `<div class="fp-recall-banner">
                   <span>🧠 ${ui(`Memory Test Active · Tap any blurred formula to reveal (${revealedCount}/${totalRecallable} revealed)`, `मेमोरी टेस्ट चालू · किसी भी छिपे सूत्र पर टैप करें (${revealedCount}/${totalRecallable} जाँचे)`)}</span>
                   <div style="display:flex;gap:6px;">
                     <button type="button" class="btn btn-sm" id="btnFormulaHideAll">↺ ${ui('Hide All', 'सब छिपाएँ')}</button>
                     <button type="button" class="btn btn-sm" id="btnFormulaRevealAll">✓ ${ui('Reveal All', 'सब दिखाएँ')}</button>
                   </div>
                 </div>`
              : ''
          }

          ${
            curated.length > 0
              ? `<div class="formula-pocket-grid">
                  ${curated
                    .map(
                      (entry) => `
                    <article class="formula-pocket-card">
                      <div class="formula-pocket-head">
                        <span>${esc(useEn ? entry.nameEn : entry.nameHi)}</span>
                        <span class="fp-ch-badge">${esc(entry.chapterTag)}</span>
                      </div>
                      ${renderRecallableRow(entry.id, entry.lhsHtml, entry.op, entry.rhsHtml)}
                      <div class="fp-si-meta"><strong>${ui('SI Unit & Constants:', 'SI मात्रक व नियतांक:')}</strong> ${escMath(entry.siUnit)}</div>
                      <div class="fp-vvi-tip"><strong>⚡ ${ui('Board VVI Tip:', 'बोर्ड VVI टिप:')}</strong> ${escMath(useEn ? entry.vviTipEn : entry.vviTipHi)}</div>
                    </article>`,
                    )
                    .join('')}
                </div>`
              : ''
          }

          ${
            chapterSections.length > 0 && (state.formulaSheetUnitId === 'all' || curated.length === 0)
              ? `
                ${curated.length > 0 ? `<div class="fp-section-divider"><span>📚 ${ui('NCERT Chapter Quick-Facts & Key Laws', 'NCERT अध्याय मुख्य सूत्र व नियम')}</span><span>${uiCount(chapterSections.length, 'Chapter', 'Chapters', 'अध्याय')}</span></div>` : ''}
                <div class="formula-pocket-grid ${isUrdu ? 'rtl-urdu' : ''}" ${isUrdu ? 'dir="rtl" lang="ur"' : ''}>
                  ${chapterSections
                    .slice(0, curated.length ? 6 : 16)
                    .map(
                      (s) => `
                    <article class="formula-pocket-card">
                      <div class="formula-pocket-head">
                        <span>Ch ${s.chapterId}. ${esc(s.title)}</span>
                        <span class="fp-ch-badge">NCERT</span>
                      </div>
                      <ul class="formula-pocket-list">
                        ${s.formulas
                          .slice(0, curated.length ? 3 : 6)
                          .map((f, idx) => {
                            const sp = splitFormulaExpression(f);
                            return `<li>${renderRecallableRow(`ch-${subjectId}-${s.chapterId}-${idx}`, escMath(sp.lhs), sp.op, escMath(sp.rhs))}</li>`;
                          })
                          .join('')}
                      </ul>
                      ${s.diagramCaption ? `<div style="margin-top:3px;font-size:11px;font-weight:700;color:var(--brand);">🔬 ${ui('Key Diagram:', 'मुख्य आरेख:')} ${esc(s.diagramCaption)}</div>` : ''}
                    </article>`,
                    )
                    .join('')}
                </div>`
              : curated.length === 0
                ? `<div style="padding:20px;text-align:center;color:var(--text-secondary);font-size:12.5px;">⏳ ${ui('Loading subject formulas...', 'विषय के सूत्र लोड हो रहे हैं...')}</div>`
                : ''
          }
        </div>
      </div>
    </div>
  `;
}

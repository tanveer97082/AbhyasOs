import type {
  BoardBlueprint,
  McqItem,
  PyqFilterMode,
  QuestionVariant,
  SubjectSummary,
  ChapterModel,
  SubjectFull,
  UnitModel,
  ChapterSummary,
} from '../types/appTypes';

export function classifyMcqLayer(m: McqItem): 1 | 2 | 3 | 4 {
  if (m.layer === 1 || m.layer === 2 || m.layer === 3 || m.layer === 4) return m.layer;
  const src = String(m._source || m.source || '').toLowerCase();
  const diff = String(m._difficulty || m.difficulty || '').toLowerCase();
  const qText = `${m.question || ''} ${m.questionEn || ''}`.toLowerCase();
  const yr = String(m.year || '');
  if (
    diff.includes('hard') ||
    diff.includes('hots') ||
    src.includes('hots') ||
    /assertion|अभिकथन|calculate|गणना|numerical|evaluate|ज्ञात करें|मान ज्ञात/.test(qText)
  ) {
    return 4;
  }
  if (
    diff === 'vvi' ||
    src === 'expected2027' ||
    src === 'pyq' ||
    (m.variants && m.variants.length > 0) ||
    yr.split(',').length >= 2 ||
    /202[1-7]/.test(yr)
  ) {
    return 3;
  }
  if (
    diff === 'easy' ||
    diff === 'foundation' ||
    /si\s*(unit|मात्रक)|मात्रक|इकाई|definition|परिभाषा|कहलाता है|is called|formula|सूत्र|खोज|discovered|father of/.test(qText)
  ) {
    return 1;
  }
  return 2;
}

export function baseSubjectIdOf(subjectId: string): string {
  const m = subjectId.match(/^(physics|chemistry|mathematics|biology|english|hindi|urdu|socialscience|sanskrit|history|politicalscience|economics)(10|[6-9]|(cb|bseb)?1[12])$/);
  return m ? m[1] : subjectId;
}

export function subjectBoardOf(subjectId: string): 'CBSE' | 'BSEB' | null {
  if (/bseb11$/.test(subjectId)) return 'BSEB';
  if (/cb1[12]$/.test(subjectId)) return 'CBSE';
  if (/^(physics|chemistry|mathematics|biology|english|hindi|urdu)11$/.test(subjectId)) return 'CBSE';
  return null;
}

export function board11SuffixOf(board: 'CBSE' | 'BSEB' | string): string {
  return board === 'BSEB' ? 'bseb11' : 'cb11';
}

export function isHundredMarkSubject(subjectId: string): boolean {
  return ['mathematics', 'hindi', 'english', 'urdu'].includes(baseSubjectIdOf(subjectId));
}

export function getBoardBlueprint(subjectId: string): BoardBlueprint {
  const is100 = isHundredMarkSubject(subjectId);
  return is100
    ? {
        is100: true,
        totalMarks: 100,
        durationMin: 195,
        mcqTotal: 100,
        mcqCap: 50,
        shortTotal: 30,
        shortCap: 15,
        longTotal: 8,
        longCap: 4,
      }
    : {
        is100: false,
        totalMarks: 70,
        durationMin: 195,
        mcqTotal: 70,
        mcqCap: 35,
        shortTotal: 20,
        shortCap: 10,
        longTotal: 6,
        longCap: 3,
      };
}

export function supportsMediumToggle(subjectId: string): boolean {
  return ['biology', 'physics', 'chemistry', 'mathematics'].includes(baseSubjectIdOf(subjectId));
}

export function countDistinctYears(yearText?: string, variants?: QuestionVariant[]): number {
  const years = new Set<string>();
  const scan = (txt?: string) => {
    if (!txt) return;
    const matches = txt.match(/\b(?:19|20)\d{2}\b/g);
    if (matches) matches.forEach((y) => years.add(y));
  };
  scan(yearText);
  (variants || []).forEach((v) => scan(v.year));
  return years.size;
}

export function matchesPyqFilter(mode: PyqFilterMode, yearText?: string, variants?: QuestionVariant[]): boolean {
  if (mode === 'all') return true;
  const distinct = countDistinctYears(yearText, variants);
  if (mode === 'repeated_vvi') return distinct >= 2;
  return distinct === 1;
}

export function resolveMcqQuestion(m: McqItem, useEn: boolean): string {
  return useEn && m.questionEn && m.questionEn.trim() ? m.questionEn : m.question;
}

export function resolveMcqOptions(m: McqItem, useEn: boolean): string[] {
  return useEn && Array.isArray(m.optionsEn) && m.optionsEn.length >= 2 ? m.optionsEn : m.options || [];
}

export function resolveMcqExplanation(m: McqItem, useEn: boolean): string {
  return useEn && m.explanationEn && m.explanationEn.trim() ? m.explanationEn : m.explanation || '';
}

function escAdv(s: string): string {
  return String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Level-2 advanced question body (Assertion-Reason, Match-the-Following,
 * Statement-based, Case-study). Returns '' for plain MCQs (legacy banks have
 * no `type`). Callers place this BEFORE the standard question line, so for
 * advanced items the generator keeps `question` as the short instruction
 * (e.g. "सही विकल्प चुनिए") and the real content lives in these fields.
 */
export function buildAdvancedMcqHtml(m: McqItem, useEn: boolean, isUrdu = false): string {
  const urduAttr = isUrdu ? ' dir="rtl" lang="ur"' : '';
  const urduCls = isUrdu ? ' urdu-text rtl-urdu' : '';
  if (m.type === 'assertion_reason') {
    const a = useEn && m.assertionEn ? m.assertionEn : m.assertion || resolveMcqQuestion(m, useEn);
    const r = useEn && m.reasonEn ? m.reasonEn : m.reason || '';
    return `<div class="adv-q-container${urduCls}"${urduAttr}>
      <div class="adv-q-assertion"><span class="adv-label">${useEn && !isUrdu ? 'Assertion (A):' : 'अभिकथन (A):'}</span><span class="adv-text"> ${escAdv(a)}</span></div>
      <div class="adv-q-reason"><span class="adv-label">${useEn && !isUrdu ? 'Reason (R):' : 'कारण (R):'}</span><span class="adv-text"> ${escAdv(r)}</span></div>
    </div>`;
  }
  if (m.type === 'match_following') {
    const pairs = Array.isArray(m.matchPairs) ? m.matchPairs : [];
    if (!pairs.length) return '';
    const rows = pairs
      .map((p) => {
        const left = useEn && p.leftEn ? p.leftEn : p.left || '';
        const right = useEn && p.rightEn ? p.rightEn : p.right || '';
        return `<div class="match-row"><div class="match-col left">${escAdv(left)}</div><div class="match-col right">${escAdv(right)}</div></div>`;
      })
      .join('');
    return `<div class="adv-q-container match-following${urduCls}"${urduAttr}><div class="match-grid">${rows}</div></div>`;
  }
  if (m.type === 'statement_based') {
    const ctx = useEn && m.caseStudyContextEn ? m.caseStudyContextEn : m.caseStudyContext || '';
    if (!ctx) return '';
    const lines = ctx
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => `<div class="stat-line">${escAdv(line)}</div>`)
      .join('');
    return `<div class="adv-q-container statement-list${urduCls}"${urduAttr}>${lines}</div>`;
  }
  if (m.type === 'case_study') {
    const ctx = useEn && m.caseStudyContextEn ? m.caseStudyContextEn : m.caseStudyContext || '';
    if (!ctx) return '';
    return `<div class="adv-q-container case-study-box${urduCls}"${urduAttr}><div class="case-study-context">${escAdv(ctx)}</div></div>`;
  }
  return '';
}

export function hashStr(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h) || 1;
}

export function seededShuffle<T>(items: T[], seedInput: number): T[] {
  const arr = [...items];
  let seed = (seedInput >>> 0) || 12345;
  for (let i = arr.length - 1; i > 0; i--) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const j = seed % (i + 1);
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

export function normalizeSubjectsIndex(raw: unknown): SubjectSummary[] {
  if (!Array.isArray(raw)) throw new Error('Invalid subjects index: expected a JSON array.');
  return raw.map((entry: Record<string, unknown>) => {
    const units = Array.isArray(entry.r)
      ? entry.r.map((unit: unknown[]) => ({
          id: String(unit[0] || ''),
          roman: String(unit[1] || ''),
          titleHindi: String(unit[2] || ''),
          titleEnglish: String(unit[3] || ''),
          bsebWeightage: String(unit[4] || ''),
          chapterIds: Array.isArray(unit[5]) ? unit[5].map(Number) : [],
        }))
      : (entry.units as UnitModel[] | undefined) || [];
    const chapterSummaries = Array.isArray(entry.c)
      ? entry.c.map((chapter: Record<string, unknown>) => ({
          id: Number(chapter.i),
          unitId: String(chapter.u || ''),
          unitLabel: String(chapter.l || ''),
          titleHindi: String(chapter.h || ''),
          titleEnglish: String(chapter.e || ''),
          bsebMarksRange: String(chapter.m || ''),
          file: String(chapter.f || ''),
        }))
      : (entry.chapterSummaries as ChapterSummary[] | undefined) || [];
    return {
      id: String(entry.i || entry.id || ''),
      nameHindi: String(entry.h || entry.nameHindi || ''),
      nameEnglish: String(entry.e || entry.nameEnglish || ''),
      shortCode: String(entry.s || entry.shortCode || ''),
      totalMarksLabel: String(entry.t || entry.totalMarksLabel || ''),
      subtitleHindi: String(entry.u || entry.subtitleHindi || ''),
      units,
      chapterSummaries,
    };
  });
}

export function readabilityLabel(fontPx: number): string {
  const f = fontPx.toFixed(1);
  if (fontPx <= 9.5) return `${f}px — Pocket Cheat-Sheet`;
  if (fontPx <= 11.5) return `${f}px — Ideal Exam Print`;
  if (fontPx <= 13.5) return `${f}px — Comfortable Standard`;
  return `${f}px — Large Print`;
}

export type { SubjectFull, ChapterModel };

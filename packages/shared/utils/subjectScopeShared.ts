// Subject scope & class-level helpers shared by the web app (src/main.ts) and
// the Android portal (src/portal/portalRuntime.js). Single source of truth for
// the subject ID lists per class and the "is this subject enabled" rule so the
// two runtimes cannot drift (portal previously kept its own duplicate sets).

import { baseSubjectIdOf } from './bsebBlueprint';

export const CLASS6_SUBJECT_IDS = ['physics6', 'chemistry6', 'mathematics6', 'biology6', 'english6', 'hindi6', 'urdu6', 'socialscience6', 'sanskrit6'] as const;
export const CLASS7_SUBJECT_IDS = ['physics7', 'chemistry7', 'mathematics7', 'biology7', 'english7', 'hindi7', 'urdu7', 'socialscience7', 'sanskrit7'] as const;
export const CLASS8_SUBJECT_IDS = ['physics8', 'chemistry8', 'mathematics8', 'biology8', 'english8', 'hindi8', 'urdu8', 'socialscience8', 'sanskrit8'] as const;
export const CLASS9_SUBJECT_IDS = ['physics9', 'chemistry9', 'mathematics9', 'biology9', 'english9', 'hindi9', 'urdu9', 'socialscience9', 'sanskrit9'] as const;
export const CLASS10_SUBJECT_IDS = ['physics10', 'chemistry10', 'mathematics10', 'biology10', 'english10', 'hindi10', 'urdu10', 'socialscience10', 'sanskrit10'] as const;
export const CLASS11_CBSE_IDS = ['physicscb11', 'chemistrycb11', 'mathematicscb11', 'biologycb11', 'englishcb11', 'hindicb11', 'urducb11'] as const;
export const CLASS11_BSEB_IDS = ['physicsbseb11', 'chemistrybseb11', 'mathematicsbseb11', 'biologybseb11', 'englishbseb11', 'hindibseb11', 'urdubseb11'] as const;
export const LEGACY_CLASS11_IDS = ['physics11', 'chemistry11', 'mathematics11', 'biology11', 'english11', 'hindi11', 'urdu11'] as const;
export const CLASS12_CBSE_IDS = ['physicscb12', 'chemistrycb12', 'mathematicscb12', 'biologycb12', 'hindicb12', 'englishcb12', 'urducb12'] as const;
export const HUMANITIES11_IDS = ['history11', 'politicalscience11', 'economics11'] as const;
export const HUMANITIES12_IDS = ['history12', 'politicalscience12', 'economics12'] as const;
export const CLASS11_SUBJECT_IDS = [...CLASS11_CBSE_IDS, ...CLASS11_BSEB_IDS, ...LEGACY_CLASS11_IDS, ...HUMANITIES11_IDS] as const;
export const ALL_SUBJECT_IDS = [
  'physics', 'chemistry', 'mathematics', 'biology', 'english', 'hindi', 'urdu',
  ...CLASS6_SUBJECT_IDS, ...CLASS7_SUBJECT_IDS, ...CLASS8_SUBJECT_IDS, ...CLASS9_SUBJECT_IDS,
  ...CLASS10_SUBJECT_IDS, ...CLASS11_CBSE_IDS, ...CLASS11_BSEB_IDS, ...CLASS12_CBSE_IDS,
  ...HUMANITIES11_IDS, ...HUMANITIES12_IDS,
] as const;
export const DEFAULT_ENABLED_SUBJECTS = ['physics', 'chemistry', 'mathematics', 'biology', 'english', 'hindi'] as const;

export type SubjectClassLevel = '6' | '7' | '8' | '9' | '10' | '11' | '12';

export function subjectClassLevelOf(subjectId: string): SubjectClassLevel {
  if ((CLASS6_SUBJECT_IDS as readonly string[]).includes(subjectId)) return '6';
  if ((CLASS7_SUBJECT_IDS as readonly string[]).includes(subjectId)) return '7';
  if ((CLASS8_SUBJECT_IDS as readonly string[]).includes(subjectId)) return '8';
  if ((CLASS9_SUBJECT_IDS as readonly string[]).includes(subjectId)) return '9';
  if ((CLASS10_SUBJECT_IDS as readonly string[]).includes(subjectId)) return '10';
  return (CLASS11_SUBJECT_IDS as readonly string[]).includes(subjectId) ? '11' : '12';
}

export function subjectBoardOf11(subjectId: string): 'CBSE' | 'BSEB' {
  return (CLASS11_BSEB_IDS as readonly string[]).includes(subjectId) ? 'BSEB' : 'CBSE';
}

export function classSubjectSuffix(level: string, board11?: string): string {
  if (level === '6' || level === '7' || level === '8' || level === '9') return level;
  if (level === '10') return '10';
  if (level === '11') return board11 === 'BSEB' ? 'bseb11' : 'cb11';
  return '';
}

export function normalizeClassLevel(level: unknown): SubjectClassLevel {
  return level === '6' || level === '7' || level === '8' || level === '9' || level === '10' || level === '11' ? level : '12';
}

export function isUrduSubjectId(subjectId: string): boolean {
  return baseSubjectIdOf(String(subjectId || '')) === 'urdu';
}

export interface SubjectScopeContext {
  classLevel?: string | null;
  board11?: string | null;
  /** Class 12 board selector ('CBSE' shows cb12 set; anything else/unset shows the default BSEB set). */
  board12?: string | null;
  enabledSubjects?: readonly string[] | null;
  activeLanguageSubject?: string | null;
}

/** Exactly the rule both shells used: class level → class-11 board → enabled
 *  list → language subject (hindi/urdu) → default enabled. */
export function isSubjectEnabledForScope(subjectId: string, ctx: SubjectScopeContext): boolean {
  const lvl = subjectClassLevelOf(subjectId);
  if (lvl !== (ctx.classLevel || '12')) return false;
  // Board set decides WHICH variant of a subject is visible, so it must be
  // checked before the enabled list: a stale enabled id from the other board
  // must not resurrect a hidden set (this was the "class/board change does
  // nothing" bug). Humanities books are identical for CBSE/BSEB.
  const isHumanities = (HUMANITIES11_IDS as readonly string[]).includes(subjectId) ||
    (HUMANITIES12_IDS as readonly string[]).includes(subjectId);
  if (!isHumanities && lvl === '11' && subjectBoardOf11(subjectId) !== (ctx.board11 || 'CBSE')) return false;
  if (!isHumanities && lvl === '12') {
    // Class 12 has the default (BSEB) ids + cb12 ids; board12 selects the set.
    // Unset board12 preserves the historic default (BSEB set) — deliberately
    // NOT piggybacking board11 (its CBSE default would hide BSEB Class 12).
    const isCb12 = (CLASS12_CBSE_IDS as readonly string[]).includes(subjectId);
    if (isCb12 && ctx.board12 !== 'CBSE') return false;
    if (!isCb12 && ctx.board12 === 'CBSE') return false;
  }
  const enabled = ctx.enabledSubjects;
  if (Array.isArray(enabled) && enabled.length > 0) {
    return enabled.includes(subjectId);
  }
  const base = baseSubjectIdOf(subjectId);
  if (base === 'hindi') return ctx.activeLanguageSubject === 'hindi';
  if (base === 'urdu') return isUrduSubjectId(String(ctx.activeLanguageSubject || ''));
  return true;
}

import { esc } from '../mathSanitizer';
import type { CompetitivePyq } from '../../data/competitivePyqSets';
import type { CompetitiveExamId } from '../../data/syllabusScope';

// Shared Exam-Pack card styles and cross-module types/helpers used by both
// runtimes (web main.ts + Android portalRuntime.js).
// Self-contained styles (ep- prefix) so it renders identically in both builds.

export const EP_STYLE = `<style>
.ep-card{background:#fff;border:2px solid #f59e0b;border-radius:16px;padding:14px;margin:14px 0;color:#0f172a;box-shadow:0 6px 20px rgba(15,23,42,.12)}
.ep-card.ep-foundation{border-color:#2563eb}
.ep-head{display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:space-between}
.ep-title{font-size:17px;font-weight:900;margin:0}
.ep-badge{display:inline-block;font-size:11px;font-weight:900;border-radius:20px;padding:3px 10px;background:#f59e0b;color:#221a02}
.ep-foundation .ep-badge{background:#2563eb;color:#fff}
.ep-pattern{font-size:12.5px;color:#475569;margin:8px 0 4px;line-height:1.5}
.ep-note{font-size:11.5px;color:#94a3b8;margin:0 0 10px}
.ep-select{font-size:13px;padding:7px 9px;border-radius:10px;border:1.5px solid #cbd5e1;background:#f8fafc;max-width:100%}
.ep-tabs{display:flex;flex-wrap:wrap;gap:6px;margin:10px 0}
.ep-tab{border:1.5px solid #cbd5e1;background:#f8fafc;color:#334155;font-weight:700;font-size:13px;border-radius:20px;padding:7px 13px;cursor:pointer}
.ep-tab.ep-active{background:#0f172a;color:#fff;border-color:#0f172a}
.ep-panel{display:block}
.ep-panel.ep-hidden{display:none}
.ep-h4{font-size:14px;margin:12px 0 4px;color:#0f172a}
.ep-ul{margin:4px 0 8px;padding-left:18px;font-size:13px;line-height:1.6;color:#334155}
.ep-openbtn{border:1.5px solid #0f172a;background:#0f172a;color:#fff;font-weight:700;font-size:12.5px;border-radius:10px;padding:8px 12px;cursor:pointer;margin-top:6px}
.ep-q{background:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;padding:11px;margin:9px 0}
.ep-qtext{font-weight:700;font-size:13.5px;margin:0 0 8px}
.adv-q-container{background:#eff6ff;border:1px solid #bfdbfe;border-left:4px solid #2563eb;border-radius:10px;padding:9px 11px;margin:0 0 9px;font-size:13.5px;line-height:1.55;color:#0f172a}
.adv-label{font-weight:900}
.match-grid{display:flex;flex-direction:column;gap:4px;margin-top:4px}
.match-row{display:grid;grid-template-columns:1fr 1fr;gap:8px;padding:5px 7px;background:#fff;border:1px solid #e2e8f0;border-radius:7px;font-size:13px}
.match-col.right{text-align:right}
.case-study-context{white-space:pre-line}
.ep-subj{font-size:10.5px;font-weight:900;color:#b45309;text-transform:uppercase;letter-spacing:.04em}
.ep-opts{display:grid;gap:6px}
.ep-opt{text-align:left;border:1.5px solid #cbd5e1;background:#fff;border-radius:10px;padding:8px 10px;font-size:13px;cursor:pointer;color:#0f172a}
.ep-opt.ep-correct{background:#dcfce7;border-color:#16a34a;color:#14532d;font-weight:700}
.ep-opt.ep-wrong{background:#fee2e2;border-color:#dc2626;color:#7f1d1d;font-weight:700}
.ep-opt.ep-chosen{border-color:#0f172a;background:#e2e8f0;font-weight:700}
.ep-explain{display:none;font-size:12.5px;color:#334155;background:#fff;border:1px dashed #94a3b8;border-radius:10px;padding:8px 10px;margin-top:8px;line-height:1.5}
.ep-explain.ep-show{display:block}
.ep-score{font-size:13px;font-weight:800;color:#0f172a;margin:4px 0}
.ep-rev{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:9px;margin-top:8px}
.ep-revcard{background:#fffbeb;border:1px solid #fde68a;border-radius:12px;padding:10px}
.ep-revcard b{display:block;font-size:12.5px;color:#92400e;margin-bottom:4px}
.ep-revcard span{font-size:12.5px;color:#334155;line-height:1.5}
.ep-timer{font-size:15px;font-weight:900;color:#b91c1c}
.ep-result{display:none;background:#eff6ff;border:1.5px solid #2563eb;border-radius:12px;padding:10px;font-weight:800;font-size:14px;margin:10px 0}
.ep-result.ep-show{display:block}
</style>`;

export interface ExamPackRenderOptions {
  isEn: boolean;
  selectedTrackId: string;
}

export interface QuestionMistakeItem {
  subjectId: string;
  chapterId: number;
  question: string;
  questionEn: string;
  options: string[];
  optionsEn: string[];
  correctIndex: number;
  explanation?: string;
  explanationEn?: string;
}

export type QuestionReportStatus = 'open' | 'reviewing' | 'resolved' | 'dismissed';

export interface QuestionReport {
  id: string;
  ts: number;
  subject: string;
  subjectId?: string;
  chapter: string;
  chapterId?: number;
  qtype: string;
  questionText: string;
  reason: 'wrong-answer' | 'wrong-question' | 'out-of-syllabus' | 'typo' | 'diagram-issue' | 'difficulty' | 'other';
  details: string;
  expectedAnswer: string;
  reporterName: string;
  status?: QuestionReportStatus;
  adminNote?: string;
}

export interface OpenReportContext {
  subject?: string;
  subjectId?: string;
  chapter?: string;
  chapterId?: number;
  qtype?: string;
  questionText: string;
}

export interface TeamRoomMember {
  name: string;
  classLevel?: string;
  joinedAt: number;
  result?: { name: string; score: number; correct: number; wrong: number; skipped: number; total: number; timeSec: number };
}

export interface TeamTestConfig {
  v: 1;
  exam: 'board' | 'NEET' | 'JEE' | 'competitive';
  classLevel: string;
  subject: string; // 'ALL' or subject display name (NEET/JEE) / subjectId (board)
  subjectId?: string;
  level: string; // all | easy | normal | hard
  count: number;
  countMode: string; // full | 45 | 30 | 10
  durationSec: number;
  seed: number;
  maxMembers: number;
  hostName: string;
}

export interface TeamRoom extends TeamTestConfig {
  code: string;
  /** Auth uid of the host who created the room (rules: only host controls lifecycle/config). Legacy rooms may lack it. */
  hostUid?: string;
  /** Per-member submitted results mirrored at top level for the leaderboard view. */
  results?: Record<string, TeamRoomMember['result']>;
  status: 'lobby' | 'live' | 'finished';
  startAt?: number;
  createdAt: number;
  expiresAt: number;
  members: Record<string, TeamRoomMember>;
}

export interface TeamTransport {
  userName: () => string;
  userClass: () => string;
  userId: () => string;
  createRoom: (_room: TeamRoom) => Promise<boolean>;
  fetchRoom: (_code: string) => Promise<TeamRoom | null>;
  updateRoom: (_code: string, _partial: Partial<TeamRoom>) => Promise<boolean>;
  submitResult: (_code: string, _uid: string, _result: NonNullable<TeamRoomMember['result']>) => Promise<boolean>;
}

export interface ExamPackBindCallbacks {
  onTrackChange?: (_trackId: string) => void;
  onOpenTab?: (_tab: 'notes' | 'revision' | 'tests') => void;
  onOpenNotes?: (_subjectId: string, _chapterId: number) => void;
  onOpenRevision?: (_subjectId: string) => void;
  onQuestionMistakes?: (_items: QuestionMistakeItem[]) => void;
  onDataChanged?: () => void;
  onSubmitReport?: (_report: QuestionReport) => void;
  teamTransport?: TeamTransport;
  /** Web-only resolver for the Team Test Subject/Pattern dropdown scope, keyed by selected
   *  Exam + Class. Returns visible subject options, or null to fall back to the built-in list. */
  getTeamTestSubjectScope?: (_exam: string, _classLevel: string) => Array<{ value: string; label: string }> | null;
}

export interface AttemptRecord {
  id: string;
  ts: number;
  scope: 'board' | 'NEET' | 'JEE';
  source: 'chapterwise' | 'mock' | 'boardtest' | 'pyq';
  subject: string;
  subjectId?: string;
  chapterId?: number;
  chapterTitle: string;
  correct: boolean;
  attempted: boolean;
  timeSec?: number;
  topic?: string;
  batchId?: string;
  batchPct?: number;
}

export interface WeakChapterGroup {
  subject: string;
  subjectId?: string;
  chapterId?: number;
  label: string;
  total: number;
  correct: number;
  acc: number;
}

export interface DualProgressSummary {
  boardPct: number;
  neetPct: number;
  jeePct: number;
  overallPct: number;
  weakest: Array<{ subject: string; chapter: string; acc: number }>;
  updatedAt: string;
}

export type ExamDateKey = 'board' | 'neet' | 'jee';

export interface AbhyasBankQuestion {
  question?: string;
  questionEn?: string;
  options?: string[];
  optionsEn?: string[];
  correctIndex?: number;
  explanation?: string;
  explanationEn?: string;
  chapterId?: number;
  qtype?: string;
  level?: string;
  topicId?: string;
  topicCode?: string;
  stemClusterId?: string;
  qualityTier?: 'high_yield' | 'core' | 'drill' | string;
}

export function qualityTierRank(tier: string | undefined): 0 | 1 | 2 {
  if (tier === 'high_yield') return 0;
  if (tier === 'drill') return 2;
  return 1;
}

/**
 * Orders candidates by qualityTier (`high_yield` -> `core`/untagged -> `drill`),
 * applying `orderBucket` within each tier so drills are soft-demoted without
 * ever dropping them if a pool needs more items than higher tiers supply.
 */
export function prioritizeByQualityTier<T>(
  items: T[],
  getTier: (_item: T) => string | undefined,
  orderBucket: (_bucket: T[]) => T[] = (bucket) => bucket,
): T[] {
  const highYield: T[] = [];
  const core: T[] = [];
  const drill: T[] = [];
  for (const item of items) {
    const rank = qualityTierRank(getTier(item));
    if (rank === 0) highYield.push(item);
    else if (rank === 2) drill.push(item);
    else core.push(item);
  }
  return [...orderBucket(highYield), ...orderBucket(core), ...orderBucket(drill)];
}

export interface AbhyasChapterData {
  subjectId: string;
  chapterId: number;
  classLabel: string;
  titleEn: string;
  titleHi: string;
  status: 'current' | 'extra';
  questions: AbhyasBankQuestion[];
}

export function competitiveQuestionHtml(item: CompetitivePyq, isEn: boolean, idx: number): string {
  const qText = isEn ? item.qEn : item.qHi;
  const explain = isEn ? item.explainEn : item.explainHi;
  const opts = item.options
    .map(
      (op, oi) =>
        `<button type="button" class="ep-opt" data-ep-opt data-correct="${oi === item.answer ? '1' : '0'}">${String.fromCharCode(65 + oi)}. ${esc(op)}</button>`,
    )
    .join('');
  const extraTag =
    item.status === 'extra'
      ? ` · <span style="color:#b91c1c;font-weight:900">${isEn ? 'EXTRA SYLLABUS (hidden section)' : 'EXTRA SYLLABUS (छिपा हुआ भाग)'}</span>`
      : '';
  const typeTag = item.qtype ? ` · <span style="background:#e0e7ff;color:#3730a3;border-radius:8px;padding:1px 6px">${esc(item.qtype.toUpperCase())}</span>` : '';
  const lvl = item.level === 'easy' || item.level === 'hard' ? item.level : item.level === 'normal' ? 'normal' : '';
  const lvlTag = lvl
    ? ` · <span style="background:${lvl === 'easy' ? '#dcfce7;color:#166534' : lvl === 'hard' ? '#fee2e2;color:#991b1b' : '#fef3c7;color:#92400e'};border-radius:8px;padding:1px 6px;font-weight:900">${esc(lvl.toUpperCase())}</span>`
    : '';
  return `<div class="ep-q" data-ep-question>
    <div class="ep-subj">${esc(item.subject)} · ${esc(item.chapter)} · Q${idx + 1}${typeTag}${lvlTag}${extraTag}</div>
    <p class="ep-qtext">${esc(qText)}</p>
    <div class="ep-opts">${opts}</div>
    <div class="ep-explain" data-ep-explain>${esc(explain)}</div>
    <div style="text-align:right;margin-top:6px"><button type="button" data-report-btn data-report-subject="${esc(item.subject)}" data-report-chapter="${esc(item.chapter)}" data-report-qtype="${esc(item.qtype || 'mcq')}" style="border:1.5px solid #fecaca;background:#fff1f2;color:#991b1b;font-weight:800;font-size:11px;border-radius:14px;padding:4px 10px;cursor:pointer">🚩 Report</button></div>
  </div>`;
}

export function formatMockClock(secs: number): string {
  const h = Math.floor(secs / 3600);
  const m = Math.floor((secs % 3600) / 60);
  const sec = secs % 60;
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}` : `${m}:${String(sec).padStart(2, '0')}`;
}

export function bankItemToCompetitivePyq(
  exam: CompetitiveExamId,
  subject: string,
  chapterLabel: string,
  raw: AbhyasBankQuestion,
  isEn: boolean,
): CompetitivePyq {
  return {
    exam,
    subject,
    chapter: chapterLabel,
    status: 'current',
    qtype: raw.qtype,
    level: raw.level === 'easy' || raw.level === 'hard' ? raw.level : 'normal',
    qEn: raw.questionEn || raw.question || '',
    qHi: raw.question || raw.questionEn || '',
    options: (isEn ? raw.optionsEn || raw.options : raw.options || raw.optionsEn) || [],
    answer: Number(raw.correctIndex || 0),
    explainEn: raw.explanationEn || raw.explanation || '',
    explainHi: raw.explanation || raw.explanationEn || '',
  };
}

export function bankItemToMistake(subjectId: string, chapterId: number, raw: AbhyasBankQuestion): QuestionMistakeItem {
  return {
    subjectId,
    chapterId,
    question: raw.question || raw.questionEn || '',
    questionEn: raw.questionEn || raw.question || '',
    options: raw.options || raw.optionsEn || [],
    optionsEn: raw.optionsEn || raw.options || [],
    correctIndex: Number(raw.correctIndex || 0),
    explanation: raw.explanation || '',
    explanationEn: raw.explanationEn || '',
  };
}

export function renderMockPaletteButtons(
  total: number,
  currentIdx: number,
  answers: Map<number, number>,
  attrName: string,
): string {
  return Array.from({ length: total }, (_, i) => {
    const answered = answers.has(i);
    const cur = i === currentIdx;
    const bg = cur ? '#7c3aed;color:#fff' : answered ? '#dcfce7;color:#166534' : '#f1f5f9;color:#334155';
    return `<button type="button" ${attrName}="${i}" style="border:1.5px solid #cbd5e1;border-radius:8px;min-width:32px;padding:4px 6px;font-size:11px;font-weight:800;cursor:pointer;${bg}">${i + 1}</button>`;
  }).join('');
}

export function toggleExtraSyllabusBlocks(container: ParentNode, toggleBtn: HTMLButtonElement, selector: string): void {
  const extras = Array.from(container.querySelectorAll<HTMLElement>(selector));
  const currentlyHidden = extras.length > 0 && extras[0].style.display === 'none';
  extras.forEach((el) => {
    el.style.display = currentlyHidden ? '' : 'none';
  });
  toggleBtn.textContent = currentlyHidden
    ? toggleBtn.dataset.hideLabel || toggleBtn.textContent
    : toggleBtn.dataset.showLabel || toggleBtn.textContent;
  toggleBtn.setAttribute('aria-expanded', currentlyHidden ? 'true' : 'false');
}

export async function fetchEdgeJsonPortalSafe<T>(relPath: string): Promise<T | null> {
  const clean = relPath.replace(/^\.\//, '').replace(/^\/+/, '');
  const fullRel = clean.startsWith('notes_data/') ? clean : `notes_data/${clean}`;
  // Defaults must match cloudflareContentService DEFAULT_WORKER_API_URL /
  // DEFAULT_R2_PUBLIC_URL (single source of truth, docs/ARCHITECTURE-CONTRACT.md).
  // Kept as literals: this file also bundles into the Android portal, which
  // must not pull in the Firebase-backed content service. Runtime config in
  // localStorage/Firestore `app_config/content_cdn` overrides these.
  let workerBase = 'https://abhyasos.dpdns.org/api/content';
  let r2Base = 'https://abhyasos.dpdns.org/r2';
  let enabled = true;
  let ttlMs = 168 * 3600 * 1000;
  try {
    const rawCfg =
      localStorage.getItem('abhyasos_content_cdn_v1') ||
      localStorage.getItem('abhyasos.contentCdnConfig.v1');
    if (rawCfg) {
      const parsed = JSON.parse(rawCfg) as {
        enabled?: boolean;
        enableEdgeCache?: boolean;
        workerApiUrl?: string;
        workerApiBaseUrl?: string;
        r2PublicUrl?: string;
        r2PublicBaseUrl?: string;
        cacheTtlHours?: number;
      };
      if (parsed.enabled === false || parsed.enableEdgeCache === false) enabled = false;
      const w = String(parsed.workerApiUrl || parsed.workerApiBaseUrl || '').trim().replace(/\/+$/, '');
      if (/^https:\/\//i.test(w)) workerBase = w;
      const r = String(parsed.r2PublicUrl || parsed.r2PublicBaseUrl || '').trim().replace(/\/+$/, '');
      if (/^https:\/\//i.test(r)) r2Base = r;
      if (parsed.cacheTtlHours) {
        ttlMs = Math.max(1, Math.min(720, Number(parsed.cacheTtlHours))) * 3600 * 1000;
      }
    }
  } catch {
    // ignore
  }
  const urls: string[] = [];
  if (enabled) {
    if (workerBase) urls.push(`${workerBase}/${fullRel}`);
    if (r2Base) urls.push(`${r2Base}/${fullRel}`);
  }
  urls.push(`./${fullRel}`);
  for (const url of urls) {
    try {
      const cache = typeof caches !== 'undefined' ? await caches.open('abhyasos-edge-content-v1').catch(() => null) : null;
      if (cache) {
        const hit = await cache.match(url).catch(() => null);
        if (hit && hit.ok) {
          const cachedAt = Number(hit.headers.get('X-Abhyas-Cached-At') || 0);
          if (cachedAt && Date.now() - cachedAt <= ttlMs) {
            return (await hit.json()) as T;
          }
        }
      }
      const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
      const timer = ctrl ? setTimeout(() => ctrl.abort(), 8000) : null;
      let res: Response;
      try {
        res = await fetch(url, ctrl ? { signal: ctrl.signal } : undefined);
      } finally {
        if (timer) clearTimeout(timer);
      }
      if (!res.ok) continue;
      const data = (await res.json()) as T;
      if (cache) {
        const cachedResp = new Response(JSON.stringify(data), {
          headers: {
            'Content-Type': 'application/json; charset=utf-8',
            'X-Abhyas-Cached-At': String(Date.now()),
          },
        });
        void cache.put(url, cachedResp).catch(() => undefined);
      }
      return data;
    } catch {
      // try next url
    }
  }
  return null;
}

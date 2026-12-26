import { esc } from '../mathSanitizer';
import { loadAbhyasChapterData } from './abhyasBank';
import { recordAttempts } from './attemptsAndDates';
import {
  bankItemToCompetitivePyq,
  bankItemToMistake,
  competitiveQuestionHtml,
  fetchEdgeJsonPortalSafe,
  formatMockClock,
  prioritizeByQualityTier,
  renderMockPaletteButtons,
  type AbhyasBankQuestion,
  type AttemptRecord,
  type ExamPackBindCallbacks,
  type QuestionMistakeItem,
  type TeamRoom,
  type TeamRoomMember,
  type TeamTestConfig,
} from './shared';

// Team Test (group exam) — merged Online Room + Offline Code design.
//  - Online (net hai): short 6-char room code, Firebase room doc, lobby
//    polling, synced start, auto results. Transport is runtime-provided
//    (web: masterFirebase; portal: native bridge / offline fallback).
//  - Offline (net nahi): long code encodes the whole config + seed with a
//    checksum; joining student decodes locally — same questions because
//    banks are bundled in the app. Result comes back as a result code.
// The same hub UI works for Board, NEET, JEE and competitive presets.

const TEAM_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const TEAM_BOARD_SUBJECTS = ['Physics', 'Chemistry', 'Mathematics', 'Biology', 'English', 'Hindi'] as const;

interface TeamPoolItem {
  subject: string;
  subjectId: string;
  chapterId: number;
  chapterLabel: string;
  raw: AbhyasBankQuestion;
}

function teamHash(s: string): number {
  let h = 5381;
  for (let i = 0; i < s.length; i += 1) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0;
  return h;
}

function teamMulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return function rand() {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function teamSeededShuffle<T>(arr: T[], rng: () => number): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function teamChecksum(s: string): string {
  return (teamHash(s) % 1296).toString(36).toUpperCase().padStart(2, '0');
}

function teamB64Encode(text: string): string {
  return btoa(unescape(encodeURIComponent(text))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function teamB64Decode(s: string): string {
  const b64 = s.replace(/-/g, '+').replace(/_/g, '/');
  const pad = (4 - (b64.length % 4)) % 4;
  return decodeURIComponent(escape(atob(b64 + '='.repeat(pad))));
}

export function makeTeamShortCode(exam: string, classLevel: string): string {
  const examLetter = exam === 'NEET' ? 'N' : exam === 'JEE' ? 'J' : exam === 'board' ? 'B' : 'C';
  const cls = String(classLevel || '').replace(/[^0-9]/g, '') || '12';
  let suffix = '';
  const buf = new Uint32Array(6);
  try {
    crypto.getRandomValues(buf);
  } catch {
    for (let i = 0; i < 6; i += 1) buf[i] = Math.floor(Math.random() * 4294967295);
  }
  for (let i = 0; i < 6; i += 1) suffix += TEAM_CODE_ALPHABET[buf[i] % TEAM_CODE_ALPHABET.length];
  return `${cls}${examLetter}-${suffix}`;
}

export function encodeTeamCode(config: TeamTestConfig): string {
  const payload = teamB64Encode(JSON.stringify(config));
  return `T1.${payload}.${teamChecksum(payload)}`;
}

export function decodeTeamCode(code: string): TeamTestConfig | null {
  try {
    const clean = String(code || '').trim().replace(/\s+/g, '');
    if (!clean.startsWith('T1.')) return null;
    const parts = clean.split('.');
    if (parts.length !== 3) return null;
    if (teamChecksum(parts[1]) !== parts[2].toUpperCase()) return null;
    const obj = JSON.parse(teamB64Decode(parts[1])) as TeamTestConfig;
    if (!obj || typeof obj !== 'object' || !obj.exam || !obj.classLevel || typeof obj.seed !== 'number') return null;
    return obj;
  } catch {
    return null;
  }
}

export function encodeTeamResultCode(r: { n: string; s: number; c: number; w: number; t: number; tm: number }): string {
  const payload = teamB64Encode(JSON.stringify(r));
  return `R1.${payload}.${teamChecksum(payload)}`;
}

export function decodeTeamResultCode(code: string): { n: string; s: number; c: number; w: number; t: number; tm: number } | null {
  try {
    const clean = String(code || '').trim().replace(/\s+/g, '');
    if (!clean.startsWith('R1.')) return null;
    const parts = clean.split('.');
    if (parts.length !== 3 || teamChecksum(parts[1]) !== parts[2].toUpperCase()) return null;
    const obj = JSON.parse(teamB64Decode(parts[1])) as { n: string; s: number; c: number; w: number; t: number; tm: number };
    if (!obj || typeof obj.s !== 'number') return null;
    return obj;
  } catch {
    return null;
  }
}

function teamBoardSubjectId(subjectName: string, classLevel: string): string {
  const base = subjectName.toLowerCase();
  const cls = String(classLevel || '').replace(/[^0-9]/g, '');
  if (cls === '12') return base;
  if (cls === '11') return `${base}cb11`;
  return `${base}${cls || '12'}`;
}

function teamSubjectOptions(exam: string, classLevel: string): Array<{ value: string; label: string }> {
  if (exam === 'NEET') {
    return [
      { value: 'ALL', label: 'All Subjects (Full Pattern)' },
      { value: 'Physics', label: 'Physics' },
      { value: 'Chemistry', label: 'Chemistry' },
      { value: 'Biology', label: 'Biology' },
    ];
  }
  if (exam === 'JEE') {
    return [
      { value: 'ALL', label: 'All Subjects (Full Pattern)' },
      { value: 'Physics', label: 'Physics' },
      { value: 'Chemistry', label: 'Chemistry' },
      { value: 'Mathematics', label: 'Mathematics' },
    ];
  }
  return TEAM_BOARD_SUBJECTS.map((name) => ({ value: teamBoardSubjectId(name, classLevel), label: name }));
}

/** Render the Subject/Pattern dropdown options. Uses the visible subject scope when
 *  provided (already filtered to ≥1 option by the caller), otherwise falls back to the
 *  built-in exam/class list so the dropdown never shows 0 options. */
function renderTeamTestSubjectOptionsHtml(
  scope: Array<{ value: string; label: string }> | undefined,
  exam: string,
  classLevel: string,
  isEn: boolean,
): string {
  const opts = scope && scope.length ? scope : teamSubjectOptions(exam, classLevel);
  return opts.map((o) => `<option value="${esc(o.value)}">${esc(o.label)}</option>`).join('');
}

export function renderTeamTestHubHtml(opts: { isEn: boolean; presetExam?: string; classLevel?: string; subjectScope?: Array<{ value: string; label: string }> }): string {
  const { isEn, presetExam = 'board', classLevel: optClassLevel, subjectScope } = opts;
  const classLevel = String(optClassLevel || '12').replace(/[^0-9]/g, '') || '12';
  const examOpt = (v: string, en: string, hi: string): string =>
    `<option value="${v}" ${presetExam === v ? 'selected' : ''}>${esc(isEn ? en : hi)}</option>`;
  const classOpts = [6, 7, 8, 9, 10, 11, 12]
    .map((c) => `<option value="${c}" ${c === Number(classLevel) ? 'selected' : ''}>${isEn ? `Class ${c}` : `कक्षा ${c}`}</option>`)
    .join('');
  const subjectOpts = renderTeamTestSubjectOptionsHtml(subjectScope, presetExam, classLevel, isEn);
  return `<div data-team-wrap data-lang="${isEn ? 'en' : 'hi'}" style="border:2px solid #7c3aed;background:#faf5ff;border-radius:16px;padding:14px;margin:14px 0;color:#0f172a">
    <span class="ep-badge" style="background:#7c3aed;color:#fff">👥 TEAM TEST</span>
    <h3 class="ep-title">${isEn ? 'Team Test — give the exam together with your friend' : 'Team Test — दोस्त के साथ एक साथ exam दें'}</h3>
    <p class="ep-pattern">${isEn
      ? 'No link needed: create a test and share the code (text) with your friend. With internet it runs as a live room (lobby + synced start); without internet the offline code does the same job. Works for Board, NEET, JEE and competitive exams.'
      : 'Link की ज़रूरत नहीं: test बनाओ और code (text) दोस्त को भेजो। Net है तो live room (lobby + synced start) चलेगा; net नहीं है तो offline code वही काम करेगा। Board, NEET, JEE और competitive सभी में चलेगा।'}</p>
    <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:end">
      <label style="font-size:12px;font-weight:800">${isEn ? 'Exam' : 'परीक्षा'}<br>
        <select class="ep-select" data-team-exam>
          ${examOpt('board', 'Board', 'बोर्ड')}
          ${examOpt('NEET', 'NEET (UG)', 'NEET (UG)')}
          ${examOpt('JEE', 'JEE (Main)', 'JEE (Main)')}
          ${examOpt('competitive', 'Competitive / Foundation', 'प्रतियोगी / Foundation')}
        </select></label>
      <label style="font-size:12px;font-weight:800">${isEn ? 'Class' : 'कक्षा'}<br>
        <select class="ep-select" data-team-class>${classOpts}</select></label>
      <label style="font-size:12px;font-weight:800">${isEn ? 'Subject / Pattern' : 'Subject / Pattern'}<br>
        <select class="ep-select" data-team-subject>${subjectOpts}</select></label>
      <label style="font-size:12px;font-weight:800">${isEn ? 'Level' : 'Level'}<br>
        <select class="ep-select" data-team-level>
          <option value="all">${isEn ? 'All levels' : 'सभी levels'}</option>
          <option value="easy">${isEn ? 'Easy' : 'आसान'}</option>
          <option value="normal">${isEn ? 'Normal' : 'सामान्य'}</option>
          <option value="hard">${isEn ? 'Hard' : 'कठिन'}</option>
        </select></label>
      <label style="font-size:12px;font-weight:800">${isEn ? 'Questions' : 'प्रश्न'}<br>
        <select class="ep-select" data-team-count>
          <option value="full">${isEn ? 'Full pattern' : 'Full pattern'}</option>
          <option value="45">45</option>
          <option value="30" selected>30</option>
          <option value="10">10</option>
        </select></label>
      <label style="font-size:12px;font-weight:800">${isEn ? 'Team size' : 'Team size'}<br>
        <select class="ep-select" data-team-size>
          <option value="2">2</option>
          <option value="3">3</option>
          <option value="4" selected>4</option>
          <option value="6">6</option>
        </select></label>
      <button type="button" class="ep-openbtn" data-team-create style="background:#7c3aed;border-color:#7c3aed">👥 ${isEn ? 'Create Team Test' : 'Team Test बनाएँ'}</button>
    </div>
    <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:end;margin-top:10px">
      <label style="font-size:12px;font-weight:800;flex:1;min-width:220px">${isEn ? 'Join with a code' : 'Code डालकर join करें'}<br>
        <input type="text" data-team-join-code class="ep-select" style="width:100%" placeholder="12N-XXXXXX  ${isEn ? 'or paste offline code' : 'या offline code paste करें'}"></label>
      <button type="button" class="ep-openbtn" data-team-join style="background:#fff;color:#0f172a">${isEn ? 'Join' : 'Join करें'}</button>
    </div>
    <div data-team-status style="margin-top:10px;font-size:13px;color:#334155"></div>
    <div data-team-mock-area style="display:none;margin-top:10px">
      <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;justify-content:space-between">
        <span class="ep-timer" data-team-timer>0:00</span>
        <span class="ep-score" data-team-progress></span>
        <button type="button" class="ep-openbtn" data-team-submit style="background:#dc2626;border-color:#dc2626">${isEn ? 'Submit' : 'Submit करें'}</button>
      </div>
      <div data-team-palette style="display:flex;gap:4px;flex-wrap:wrap;margin:8px 0"></div>
      <div data-team-question></div>
      <div style="display:flex;gap:8px;margin-top:8px">
        <button type="button" class="btn btn-sm" data-team-prev>◀ ${isEn ? 'Prev' : 'पिछला'}</button>
        <button type="button" class="btn btn-primary btn-sm" data-team-next>${isEn ? 'Next' : 'अगला'} ▶</button>
      </div>
    </div>
    <div data-team-result style="display:none;margin-top:10px;border:1.5px solid #7c3aed;background:#fff;border-radius:12px;padding:12px"></div>
    <div data-team-offline-box style="display:none;margin-top:10px">
      <label style="font-size:12px;font-weight:800">${isEn ? 'Paste a friend\u2019s result code to build the team total' : 'दोस्त का result code यहाँ paste करें (team total के लिए)'}</label>
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:4px">
        <input type="text" data-team-result-input class="ep-select" style="flex:1;min-width:220px" placeholder="R1....">
        <button type="button" class="ep-openbtn" data-team-result-add style="background:#fff;color:#0f172a">${isEn ? 'Add result' : 'Result जोड़ें'}</button>
      </div>
      <div data-team-offline-results style="font-size:12.5px;color:#334155;margin-top:6px"></div>
    </div>
  </div>`;
}

function teamLevelOfBankItem(item: AbhyasBankQuestion & { difficulty?: string; layer?: number }): string {
  const l = String(item.level || '').toLowerCase();
  if (l === 'easy' || l === 'normal' || l === 'hard') return l;
  const q = String(item.questionEn || item.question || '');
  if (/^which statement about/i.test(q)) return 'easy';
  const d = String(item.difficulty || '').toLowerCase();
  const layer = Number((item as { layer?: number }).layer || 0);
  if (d === 'easy' || layer === 1) return 'easy';
  if (d === 'hard' || layer === 4) return 'hard';
  if (d === 'vvi' || layer === 3) return 'hard';
  return 'normal';
}

async function buildTeamPool(config: TeamTestConfig): Promise<TeamPoolItem[]> {
  const pool: TeamPoolItem[] = [];
  if (config.exam === 'NEET' || config.exam === 'JEE') {
    const exam = config.exam;
    const data = await loadAbhyasChapterData(exam);
    const fullSpec: Record<string, number> =
      exam === 'NEET' ? { Physics: 45, Chemistry: 45, Biology: 90 } : { Physics: 25, Chemistry: 25, Mathematics: 25 };
    const subjects = config.subject === 'ALL' ? Object.keys(fullSpec) : [config.subject];
    const totalWanted = config.countMode === 'full' ? Object.values(fullSpec).reduce((a, b) => a + b, 0) : config.count;
    for (const subject of subjects) {
      const ratio = fullSpec[subject] ? fullSpec[subject] / Object.values(fullSpec).reduce((a, b) => a + b, 0) : 1 / subjects.length;
      const want = config.subject === 'ALL' && config.countMode !== 'full' ? Math.max(1, Math.round(totalWanted * ratio)) : config.countMode === 'full' ? fullSpec[subject] || totalWanted : totalWanted;
      const chapters = (data.get(subject) || []).filter((c) => c.status === 'current');
      const flat: TeamPoolItem[] = [];
      for (const ch of chapters) {
        for (const raw of ch.questions) {
          if (config.level !== 'all' && teamLevelOfBankItem(raw) !== config.level) continue;
          flat.push({ subject, subjectId: ch.subjectId, chapterId: ch.chapterId, chapterLabel: `${ch.classLabel} · ${ch.titleEn}`, raw });
        }
      }
      // seeded shuffle within each tier (same seed => same questions/order on every phone)
      const rng = teamMulberry32(config.seed + teamHash(subject));
      const seeded = prioritizeByQualityTier(
        flat,
        (item) => item.raw.qualityTier,
        (bucket) => teamSeededShuffle(bucket, rng),
      );
      pool.push(...seeded.slice(0, want));
    }
    return pool;
  }
  // Board / Competitive: single subject from bundled practice bank
  const subjectId = config.subjectId || '';
  if (!subjectId) return pool;
  let mcqs: AbhyasBankQuestion[] = [];
  try {
    const bank = await fetchEdgeJsonPortalSafe<{ mcqs?: AbhyasBankQuestion[] }>(`practice_bank/${subjectId}.json`);
    if (bank) {
      mcqs = Array.isArray(bank.mcqs) ? bank.mcqs : [];
    }
  } catch {
    return pool;
  }
  const filtered = mcqs.filter((raw) => config.level === 'all' || teamLevelOfBankItem(raw) === config.level);
  const rng = teamMulberry32(config.seed);
  const seeded = prioritizeByQualityTier(
    filtered,
    (raw) => raw.qualityTier,
    (bucket) => teamSeededShuffle(bucket, rng),
  );
  for (const raw of seeded.slice(0, config.count)) {
    pool.push({
      subject: config.subject,
      subjectId,
      chapterId: Number(raw.chapterId || 0),
      chapterLabel: String((raw as { chapterTitleEn?: string }).chapterTitleEn || (raw as { chapterTitle?: string }).chapterTitle || ''),
      raw,
    });
  }
  return pool;
}

export function initTeamTestHub(doc: ParentNode, callbacks: ExamPackBindCallbacks): void {
  doc.querySelectorAll<HTMLElement>('[data-team-wrap]').forEach((wrap) => {
    if (wrap.dataset.teamBound) return;
    wrap.dataset.teamBound = '1';
    const isEn = wrap.dataset.lang === 'en';
    const transport = callbacks.teamTransport;
    const examSel = wrap.querySelector<HTMLSelectElement>('[data-team-exam]');
    const classSel = wrap.querySelector<HTMLSelectElement>('[data-team-class]');
    const subjectSel = wrap.querySelector<HTMLSelectElement>('[data-team-subject]');
    const levelSel = wrap.querySelector<HTMLSelectElement>('[data-team-level]');
    const countSel = wrap.querySelector<HTMLSelectElement>('[data-team-count]');
    const sizeSel = wrap.querySelector<HTMLSelectElement>('[data-team-size]');
    const statusEl = wrap.querySelector<HTMLElement>('[data-team-status]');
    const mockAreaEl = wrap.querySelector<HTMLElement>('[data-team-mock-area]');
    const questionEl = wrap.querySelector<HTMLElement>('[data-team-question]');
    const paletteEl = wrap.querySelector<HTMLElement>('[data-team-palette]');
    const timerEl = wrap.querySelector<HTMLElement>('[data-team-timer]');
    const progressEl = wrap.querySelector<HTMLElement>('[data-team-progress]');
    const resultEl = wrap.querySelector<HTMLElement>('[data-team-result]');
    const offlineBoxEl = wrap.querySelector<HTMLElement>('[data-team-offline-box]');
    const offlineResultsEl = wrap.querySelector<HTMLElement>('[data-team-offline-results]');
    if (!examSel || !classSel || !subjectSel || !levelSel || !countSel || !sizeSel || !statusEl || !mockAreaEl || !questionEl || !paletteEl || !timerEl || !progressEl || !resultEl) return;

    const deviceUid = (): string => {
      try {
        let id = localStorage.getItem('abhyasos_team_uid') || '';
        if (!id) {
          id = `u-${Date.now().toString(36)}-${Math.floor(Math.random() * 1e6).toString(36)}`;
          localStorage.setItem('abhyasos_team_uid', id);
        }
        return id;
      } catch {
        return `u-${Math.floor(Math.random() * 1e9)}`;
      }
    };
    const myUid = (): string => transport?.userId?.() || deviceUid();
    const myName = (): string => transport?.userName?.() || 'Student';
    const myClassDigits = (): string => String(transport?.userClass?.() || '').replace(/[^0-9]/g, '');

    const populateSubjects = (): void => {
      const scoped = callbacks.getTeamTestSubjectScope?.(examSel.value, classSel.value);
      const opts = scoped && scoped.length ? scoped : teamSubjectOptions(examSel.value, classSel.value);
      const prev = subjectSel.value;
      subjectSel.innerHTML = opts.map((o) => `<option value="${esc(o.value)}" ${o.value === prev ? 'selected' : ''}>${esc(o.label)}</option>`).join('');
      if (!opts.some((o) => o.value === subjectSel.value)) subjectSel.value = opts[0]?.value || '';
    };
    populateSubjects();
    examSel.addEventListener('change', populateSubjects);
    classSel.addEventListener('change', populateSubjects);

    let ctx: { config: TeamTestConfig; code: string; mode: 'online' | 'offline'; isHost: boolean } | null = null;
    let pool: TeamPoolItem[] = [];
    let currentIdx = 0;
    const answers = new Map<number, number>();
    const qTimes = new Map<number, number>();
    let qShownAt = 0;
    let remainingSec = 0;
    let timerId: number | undefined;
    let pollId: number | undefined;
    let mockStarted = false;
    let submitted = false;

    const stopTimers = (): void => {
      if (timerId !== undefined) { window.clearInterval(timerId); timerId = undefined; }
      if (pollId !== undefined) { window.clearInterval(pollId); pollId = undefined; }
    };
    const setStatus = (html: string): void => { statusEl.innerHTML = html; };
    const memberLine = (members: Record<string, TeamRoomMember>): string =>
      Object.entries(members || {})
        .map(([uid, m]) => {
          const res = m.result;
          return `<div style="font-size:12.5px;padding:3px 0;border-bottom:1px solid #e2e8f0">👤 <strong>${esc(m.name || uid)}</strong>${m.classLevel ? ` · Class ${esc(m.classLevel)}` : ''}${res ? ` · <strong>${res.score}/${res.total * 4}</strong> (${res.correct}✓ ${res.wrong}✗)` : ` · ${isEn ? 'waiting' : 'इंतज़ार में'}`}</div>`;
        })
        .join('');

    const renderPalette = (): void => {
      paletteEl.innerHTML = renderMockPaletteButtons(pool.length, currentIdx, answers, 'data-team-pal');
      progressEl.textContent = `${currentIdx + 1} / ${pool.length} · ${isEn ? 'Answered' : 'उत्तर दिए'}: ${answers.size}`;
    };

    const renderCurrent = (): void => {
      const item = pool[currentIdx];
      if (!item) return;
      const comp = bankItemToCompetitivePyq(
        ctx?.config.exam === 'NEET' ? 'NEET' : 'JEE',
        item.subject,
        item.chapterLabel,
        item.raw,
        isEn,
      );
      questionEl.innerHTML = competitiveQuestionHtml(comp, isEn, currentIdx);
      const chosen = answers.get(currentIdx);
      if (chosen !== undefined) {
        questionEl.querySelectorAll<HTMLButtonElement>('[data-ep-opt]')[chosen]?.classList.add('ep-chosen');
      }
      qShownAt = Date.now();
      renderPalette();
    };

    const submitTeamMock = async (auto = false): Promise<void> => {
      if (submitted || !ctx) return;
      submitted = true;
      stopTimers();
      let correct = 0;
      let wrong = 0;
      const mistakes: QuestionMistakeItem[] = [];
      const batchId = `team-${ctx.code}-${Date.now()}`;
      const batchAttempts: AttemptRecord[] = [];
      pool.forEach((item, idx) => {
        const chosen = answers.get(idx);
        const isCorrect = chosen !== undefined && chosen === Number(item.raw.correctIndex || 0);
        if (chosen !== undefined && isCorrect) correct += 1;
        else if (chosen !== undefined) {
          wrong += 1;
          mistakes.push(bankItemToMistake(item.subjectId, item.chapterId, item.raw));
        }
        batchAttempts.push({
          id: `${batchId}-${idx}`,
          ts: Date.now(),
          scope: ctx?.config.exam === 'NEET' ? 'NEET' : ctx?.config.exam === 'JEE' ? 'JEE' : 'board',
          source: 'mock',
          subject: item.subject,
          subjectId: item.subjectId,
          chapterId: item.chapterId,
          chapterTitle: item.chapterLabel,
          correct: isCorrect,
          attempted: chosen !== undefined,
          timeSec: qTimes.get(idx),
          topic: item.raw.topicCode || item.raw.topicId || '',
          batchId,
          batchPct: 0,
        });
      });
      const score = correct * 4 - wrong;
      const totalQ = pool.length;
      const batchPct = totalQ > 0 ? Math.max(0, Math.round((score / (totalQ * 4)) * 100)) : 0;
      for (const ba of batchAttempts) ba.batchPct = batchPct;
      recordAttempts(batchAttempts);
      if (mistakes.length) callbacks.onQuestionMistakes?.(mistakes);
      const myResult = {
        name: myName(),
        score,
        correct,
        wrong,
        skipped: totalQ - correct - wrong,
        total: totalQ,
        timeSec: Math.max(0, ctx.config.durationSec - remainingSec),
      };
      if (ctx.mode === 'online' && transport) {
        try { await transport.submitResult(ctx.code, myUid(), myResult); } catch { /* result code below still works */ }
      }
      const resultCode = encodeTeamResultCode({
        n: myResult.name,
        s: score,
        c: correct,
        w: wrong,
        t: totalQ,
        tm: myResult.timeSec,
      });
      resultEl.style.display = '';
      resultEl.innerHTML = `<div style="font-weight:900;font-size:15px;color:#5b21b6">${isEn ? 'Team Mock Result' : 'Team Mock Result'}${auto ? ` (${isEn ? 'time over — auto submitted' : 'समय समाप्त — auto submit'})` : ''}</div>
        <div style="font-size:13.5px;margin:4px 0"><strong>${score} / ${totalQ * 4}</strong> · ${isEn ? 'Correct' : 'सही'}: ${correct} · ${isEn ? 'Wrong' : 'गलत'}: ${wrong} · ${isEn ? 'Skipped' : 'छोड़े'}: ${myResult.skipped}</div>
        <div style="font-size:12px;color:#475569">${isEn ? 'Your result code (share it so your host/teammates can add your score):' : 'आपका result code (host/दोस्तों को भेजें ताकि वे आपका score जोड़ सकें):'}</div>
        <textarea readonly data-team-resultcode style="width:100%;border:1.5px solid #cbd5e1;border-radius:10px;padding:8px;font-size:11px;margin-top:4px" rows="2">${esc(resultCode)}</textarea>
        <button type="button" class="ep-openbtn" data-team-copy-result style="background:#fff;color:#0f172a">${isEn ? 'Copy result code' : 'Result code copy करें'}</button>
        <div data-team-online-results style="font-size:12.5px;color:#334155;margin-top:8px"></div>`;
      if (offlineBoxEl) offlineBoxEl.style.display = '';
      progressEl.textContent = `${isEn ? 'Submitted' : 'Submit हो गया'} · ${score}/${totalQ * 4}`;
    };

    const startMockLocal = (durationSec: number): void => {
      if (mockStarted || !ctx) return;
      mockStarted = true;
      submitted = false;
      answers.clear();
      qTimes.clear();
      currentIdx = 0;
      remainingSec = Math.max(10, Math.floor(durationSec));
      mockAreaEl.style.display = '';
      resultEl.style.display = 'none';
      renderCurrent();
      if (timerId !== undefined) window.clearInterval(timerId);
      timerId = window.setInterval(() => {
        if (!wrap.isConnected) {
          window.clearInterval(timerId);
          timerId = undefined;
          return;
        }
        remainingSec -= 1;
        timerEl.textContent = formatMockClock(Math.max(0, remainingSec));
        if (remainingSec <= 0) void submitTeamMock(true);
      }, 1000);
      timerEl.textContent = formatMockClock(remainingSec);
    };

    const renderLobby = (room: TeamRoom, longCode: string): void => {
      const members = room.members || {};
      const isHost = ctx?.isHost;
      setStatus(`
        <div style="background:#fff;border:1.5px dashed #7c3aed;border-radius:12px;padding:10px">
          <div style="font-size:12px;font-weight:800;color:#5b21b6">${ctx?.mode === 'online' ? (isEn ? 'LIVE ROOM CODE (share this)' : 'LIVE ROOM CODE (यह भेजें)') : isEn ? 'OFFLINE CODE (share this text)' : 'OFFLINE CODE (यह text भेजें)'}</div>
          <div style="font-size:22px;font-weight:900;letter-spacing:.08em;margin:4px 0">${esc(ctx?.mode === 'online' ? room.code : longCode)}</div>
          <div style="font-size:12px;color:#64748b">${esc(room.exam)} · Class ${esc(room.classLevel)} · ${esc(room.subject)} · ${room.count}Q · ${Math.round(room.durationSec / 60)} min · ${Object.keys(members).length}/${room.maxMembers} ${isEn ? 'joined' : 'शामिल'}</div>
          <div style="margin-top:6px">${memberLine(members)}</div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px">
            ${isHost ? `<button type="button" class="ep-openbtn" data-team-host-start style="background:#7c3aed;border-color:#7c3aed">${isEn ? '▶ Start for everyone' : '▶ सबके लिए शुरू करें'}</button>` : `<button type="button" class="ep-openbtn" data-team-local-start style="background:#7c3aed;border-color:#7c3aed">${isEn ? '▶ Start on my phone' : '▶ अपने फोन पर शुरू करें'}</button>`}
            <button type="button" class="ep-openbtn" data-team-copy-code style="background:#fff;color:#0f172a">${isEn ? 'Copy code' : 'Code copy करें'}</button>
            ${isHost ? `<button type="button" class="ep-openbtn" data-team-host-end style="background:#fff;color:#dc2626;border-color:#dc2626">${isEn ? 'End room' : 'Room बंद करें'}</button>` : ''}
          </div>
          <textarea readonly data-team-codebox style="width:100%;border:1px dashed #cbd5e1;border-radius:8px;padding:6px;font-size:10.5px;margin-top:8px" rows="2">${esc(longCode)}</textarea>
          <div style="font-size:11px;color:#94a3b8;margin-top:2px">${isEn ? 'Tip: with internet your friend joins with the short code above; without internet, send the long code text.' : 'Tip: net हो तो दोस्त ऊपर वाले short code से join करेगा; net न हो तो लंबा code text भेजें।'}</div>
        </div>`);
      if (offlineBoxEl) offlineBoxEl.style.display = '';
    };

    const startPolling = (): void => {
      if (pollId !== undefined || !ctx || ctx.mode !== 'online' || !transport) return;
      pollId = window.setInterval(() => {
        if (!wrap.isConnected) { window.clearInterval(pollId); pollId = undefined; return; }
        void (async () => {
          if (!ctx || ctx.mode !== 'online') return;
          const room = await transport.fetchRoom(ctx.code).catch(() => null);
          if (!room) return;
          ctx = { ...ctx, config: room }; // keep latest config snapshot fields used locally
          const longCode = encodeTeamCode(room as TeamTestConfig);
          renderLobby(room, longCode);
          if (room.status === 'live' && room.startAt && !mockStarted) {
            const remaining = room.durationSec - Math.floor((Date.now() - room.startAt) / 1000);
            if (remaining > 0) {
              void (async () => {
                pool = await buildTeamPool(room);
                if (pool.length) startMockLocal(remaining);
              })();
            }
          }
          if (room.status === 'finished') {
            const resEl = wrap.querySelector<HTMLElement>('[data-team-online-results]');
            const entries = Object.values(room.members || {}).filter((m) => m.result);
            if (resEl) {
              const teamTotal = entries.reduce((a, m) => a + (m.result ? m.result.score : 0), 0);
              resEl.innerHTML = `<strong>${esc(isEn ? 'Team total' : 'Team total')}: ${teamTotal}</strong><br>` + entries.map((m) => `${esc(m.name)}: ${m.result ? m.result.score : 0}`).join(' · ');
            }
          }
        })();
      }, 3000);
    };

    wrap.addEventListener('click', (ev) => {
      const target = ev.target as HTMLElement;
      const copyBtn = target.closest<HTMLElement>('[data-team-copy-code], [data-team-copy-result]');
      if (copyBtn) {
        const text = copyBtn.hasAttribute('data-team-copy-result')
          ? wrap.querySelector<HTMLTextAreaElement>('[data-team-resultcode]')?.value || ''
          : wrap.querySelector<HTMLTextAreaElement>('[data-team-codebox]')?.value || '';
        try { void navigator.clipboard?.writeText(text); } catch { /* manual copy fallback via textarea selection */ }
        const ta = wrap.querySelector<HTMLTextAreaElement>('[data-team-codebox]');
        if (ta) { ta.focus(); ta.select(); }
        return;
      }
      const hostStart = target.closest('[data-team-host-start]');
      if (hostStart && ctx && transport) {
        void (async () => {
          const ok = await transport.updateRoom(ctx.code, { status: 'live', startAt: Date.now() + 3000 } as Partial<TeamRoom>);
          if (!ok) setStatus(`<div style="color:#b91c1d;font-size:12.5px">${isEn ? 'Could not start online (net/server issue). Share the offline code instead.' : 'Online शुरू नहीं हुआ (net/server समस्या)। Offline code भेजें।'}</div>`);
        })();
        return;
      }
      const localStart = target.closest('[data-team-local-start]');
      if (localStart && ctx) {
        void (async () => {
          pool = await buildTeamPool(ctx.config);
          if (!pool.length) { setStatus(`<div style="color:#b91c1d;font-size:12.5px">${isEn ? 'No questions found for this test.' : 'इस test के प्रश्न नहीं मिले।'}</div>`); return; }
          startMockLocal(ctx.config.durationSec);
        })();
        return;
      }
      const hostEnd = target.closest('[data-team-host-end]');
      if (hostEnd && ctx && transport && ctx.mode === 'online') {
        stopTimers();
        void transport.updateRoom(ctx.code, { status: 'finished' } as Partial<TeamRoom>);
        return;
      }
      const submitBtn = target.closest('[data-team-submit]');
      if (submitBtn) { void submitTeamMock(false); return; }
      const nextBtn = target.closest('[data-team-next]');
      if (nextBtn) { if (currentIdx < pool.length - 1) { currentIdx += 1; renderCurrent(); } return; }
      const prevBtn = target.closest('[data-team-prev]');
      if (prevBtn) { if (currentIdx > 0) { currentIdx -= 1; renderCurrent(); } return; }
      const palBtn = target.closest<HTMLElement>('[data-team-pal]');
      if (palBtn) { currentIdx = Number(palBtn.dataset.teamPal || 0); renderCurrent(); return; }
      const optBtn = target.closest<HTMLButtonElement>('[data-ep-opt]');
      if (optBtn && mockAreaEl.contains(optBtn) && !submitted) {
        const qEl = optBtn.closest<HTMLElement>('[data-ep-question]');
        if (!qEl) return;
        const opts = Array.from(qEl.querySelectorAll<HTMLButtonElement>('[data-ep-opt]'));
        const idx = opts.indexOf(optBtn);
        answers.set(currentIdx, idx);
        qTimes.set(currentIdx, (Date.now() - qShownAt) / 1000);
        opts.forEach((o) => o.classList.remove('ep-chosen'));
        optBtn.classList.add('ep-chosen');
        qEl.dataset.epSelected = String(idx);
        renderPalette();
        return;
      }
      const addResultBtn = target.closest('[data-team-result-add]');
      if (addResultBtn && ctx) {
        const input = wrap.querySelector<HTMLInputElement>('[data-team-result-input]');
        const decoded = decodeTeamResultCode(input?.value || '');
        if (!decoded) {
          if (offlineResultsEl) offlineResultsEl.innerHTML = `<span style="color:#b91c1d">${isEn ? 'Invalid result code.' : 'गलत result code है।'}</span>`;
          return;
        }
        try {
          const key = `teamResults:${ctx.code}`;
          const list = JSON.parse(localStorage.getItem(key) || '[]') as Array<{ n: string; s: number }>;
          list.push(decoded);
          localStorage.setItem(key, JSON.stringify(list.slice(-20)));
          const total = list.reduce((a, r) => a + r.s, 0);
          if (offlineResultsEl) {
            offlineResultsEl.innerHTML = list.map((r) => `👤 ${esc(r.n)}: <strong>${r.s}</strong>`).join('<br>') + `<br><strong>${isEn ? 'Team total' : 'Team total'}: ${total}</strong>`;
          }
        } catch {
          /* ignore */
        }
      }
    });

    const createBtn = wrap.querySelector<HTMLElement>('[data-team-create]');
    if (createBtn) {
      createBtn.addEventListener('click', () => {
        void (async () => {
          const exam = examSel.value as TeamTestConfig['exam'];
          const classLevel = classSel.value;
          const subjectVal = subjectSel.value;
          const countMode = countSel.value;
          const isFull = countMode === 'full';
          const count = isFull ? (exam === 'NEET' ? 180 : exam === 'JEE' ? 75 : 30) : Number(countMode || 30);
          const durationSec = isFull && (exam === 'NEET' || exam === 'JEE') ? 180 * 60 : Math.max(60, count * 60);
          const subjectId = exam === 'board' || exam === 'competitive' ? subjectVal : undefined;
          const subjectLabel = subjectSel.options[subjectSel.selectedIndex]?.textContent || subjectVal;
          const seed = Math.floor(Math.random() * 4294967295);
          const config: TeamTestConfig = {
            v: 1,
            exam,
            classLevel,
            subject: exam === 'board' || exam === 'competitive' ? subjectLabel.split('(')[0].trim() : subjectVal,
            subjectId,
            level: levelSel.value,
            count,
            countMode,
            durationSec,
            seed,
            maxMembers: Number(sizeSel.value || 4),
            hostName: myName(),
          };
          const code = makeTeamShortCode(exam, classLevel);
          const room: TeamRoom = {
            ...config,
            code,
            hostUid: myUid(),
            status: 'lobby',
            createdAt: Date.now(),
            expiresAt: Date.now() + 24 * 3600 * 1000,
            members: { [myUid()]: { name: myName(), classLevel: myClassDigits() || classLevel, joinedAt: Date.now() } },
          };
          let online = false;
          if (transport && navigator.onLine !== false) {
            try {
              online = await Promise.race([
                transport.createRoom(room),
                new Promise<boolean>((resolve) => window.setTimeout(() => resolve(false), 2500)),
              ]);
            } catch {
              online = false;
            }
          }
          ctx = { config, code, mode: online ? 'online' : 'offline', isHost: true };
          const longCode = encodeTeamCode(config);
          renderLobby(room, longCode);
          if (online) startPolling();
        })();
      });
    }

    const joinBtn = wrap.querySelector<HTMLElement>('[data-team-join]');
    if (joinBtn) {
      joinBtn.addEventListener('click', () => {
        void (async () => {
          const input = wrap.querySelector<HTMLInputElement>('[data-team-join-code]');
          const raw = String(input?.value || '').trim();
          if (!raw) return;
          const myCls = myClassDigits();
          const classMismatch = (cfgClass: string): boolean => {
            const digits = String(cfgClass || '').replace(/[^0-9]/g, '');
            return !!(myCls && digits && digits !== myCls);
          };
          if (raw.toUpperCase().startsWith('T1.')) {
            const cfg = decodeTeamCode(raw);
            if (!cfg) {
              setStatus(`<div style="color:#b91c1d;font-size:12.5px">${isEn ? 'Invalid offline code. Copy it again carefully (full long code).' : 'गलत offline code है। पूरा लंबा code ध्यान से copy करें।'}</div>`);
              return;
            }
            if (classMismatch(cfg.classLevel)) {
              setStatus(`<div style="color:#b91c1d;font-size:12.5px">${isEn ? `This test is for Class ${cfg.classLevel}, your profile class is different — joining is blocked.` : `यह test Class ${cfg.classLevel} के लिए है, आपकी profile class अलग है — join नहीं होगा।`}</div>`);
              return;
            }
            ctx = { config: cfg, code: 'offline', mode: 'offline', isHost: false };
            const room: TeamRoom = {
              ...cfg,
              code: 'offline',
              status: 'lobby',
              createdAt: Date.now(),
              expiresAt: Date.now() + 24 * 3600 * 1000,
              members: { [myUid()]: { name: myName(), classLevel: myClassDigits(), joinedAt: Date.now() } },
            };
            renderLobby(room, encodeTeamCode(cfg));
            return;
          }
          const code = raw.toUpperCase().replace(/\s+/g, '');
          if (!transport || navigator.onLine === false) {
            setStatus(`<div style="color:#b91c1d;font-size:12.5px">${isEn ? 'This short code needs internet (live room). Turn on net, or ask your host for the long offline code.' : 'यह short code live room के लिए है — net चालू करें, या host से offline code लें।'}</div>`);
            return;
          }
          const room = await transport.fetchRoom(code).catch(() => null);
          if (!room) {
            setStatus(`<div style="color:#b91c1d;font-size:12.5px">${isEn ? 'Room not found. Check the code and try again.' : 'Room नहीं मिला। Code जाँचकर फिर कोशिश करें।'}</div>`);
            return;
          }
          if (Date.now() > (room.expiresAt || 0)) {
            setStatus(`<div style="color:#b91c1d;font-size:12.5px">${isEn ? 'This room code has expired (24h validity).' : 'यह room code expire हो गया है (24 घंटे validity)।'}</div>`);
            return;
          }
          if (room.status !== 'lobby') {
            setStatus(`<div style="color:#b91c1d;font-size:12.5px">${isEn ? 'This test has already started or finished.' : 'यह test शुरू हो चुका है या खत्म हो चुका है।'}</div>`);
            return;
          }
          if (classMismatch(room.classLevel)) {
            setStatus(`<div style="color:#b91c1d;font-size:12.5px">${isEn ? `This room is for Class ${room.classLevel}, your profile class is different — joining is blocked.` : `यह room Class ${room.classLevel} के लिए है, आपकी profile class अलग है — join नहीं होगा।`}</div>`);
            return;
          }
          const memberCount = Object.keys(room.members || {}).length;
          const uid = myUid();
          if (!room.members?.[uid] && memberCount >= (room.maxMembers || 4)) {
            setStatus(`<div style="color:#b91c1d;font-size:12.5px">${isEn ? 'Room is full.' : 'Room भर गया है।'}</div>`);
            return;
          }
          if (!room.members?.[uid]) {
            await transport.updateRoom(code, {
              members: { ...(room.members || {}), [uid]: { name: myName(), classLevel: myClassDigits(), joinedAt: Date.now() } },
            } as Partial<TeamRoom>);
          }
          ctx = { config: room, code, mode: 'online', isHost: false };
          renderLobby(room, encodeTeamCode(room));
          startPolling();
        })();
      });
    }
  });
}

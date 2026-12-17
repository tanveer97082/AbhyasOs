import {
  collection,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import { masterDb, verifyMasterAdminAuth, type MasterUserProfile } from './masterFirebase';
import { EXAM_TRACK_PACKS } from '../data/examTrackPacks';
import { NEET_PYQ_SET, JEE_PYQ_SET } from '../data/competitivePyqSets';
import { loadImportedQuestions, type BankQuestion } from './questionBankService';
import { fetchEdgeContentJson } from './cloudflareContentService';

export type QuestionSourceTag =
  | 'chapter_mcq'
  | 'expected_2027'
  | 'practice_bank'
  | 'exam_pack'
  | 'neet_jee_bank'
  | 'competitive_pyq'
  | 'imported_local'
  | 'cloud_bank';

export interface SyncedAdminQuestion {
  uid: string; // unique composite key across bank
  id: string;
  subjectId: string;
  subjectLabel: string;
  classTag: string; // '6'..'12' | 'Exam Pack' | 'Custom'
  boardTag: string; // 'CBSE' | 'BSEB' | 'All' | 'Entrance'
  chapterId: number;
  chapterTitle: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  source: QuestionSourceTag;
  qtype?: string;
  isEdited?: boolean;
  isCustom?: boolean;
}

export interface CompactSubjectSummary {
  id: string;
  nameHindi: string;
  nameEnglish: string;
  classTag: string;
  boardTag: string;
  chapters: Array<{ id: number; title: string; file: string }>;
}

export interface QuestionOverrideRecord {
  subjectId: string;
  questionId: string;
  chapterId: number;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  isCustom: boolean;
  updatedAtIso?: string;
}

const LOCAL_OVERRIDES_KEY = 'abhyasos.questionOverrides.v1';

export function inferSubjectClassAndBoard(subjectId: string): { classTag: string; boardTag: string } {
  const s = String(subjectId || '').toLowerCase();
  if (s.endsWith('bseb11')) return { classTag: '11', boardTag: 'BSEB' };
  if (s.endsWith('cb11')) return { classTag: '11', boardTag: 'CBSE' };
  if (s.endsWith('11')) return { classTag: '11', boardTag: 'CBSE' };
  if (s.endsWith('10')) return { classTag: '10', boardTag: 'All' };
  if (s.endsWith('9')) return { classTag: '9', boardTag: 'All' };
  if (s.endsWith('8')) return { classTag: '8', boardTag: 'All' };
  if (s.endsWith('7')) return { classTag: '7', boardTag: 'All' };
  if (s.endsWith('6')) return { classTag: '6', boardTag: 'All' };
  if (s.startsWith('pack_')) return { classTag: 'Exam Pack', boardTag: 'Entrance' };
  return { classTag: '12', boardTag: 'BSEB/NCERT' };
}

function expandSubjectIndexEntry(raw: Record<string, unknown>): CompactSubjectSummary {
  const id = String(raw.id || raw.i || '');
  const nameHindi = String(raw.nameHindi || raw.h || id);
  const nameEnglish = String(raw.nameEnglish || raw.e || id);
  const { classTag, boardTag } = inferSubjectClassAndBoard(id);
  const rawChs = Array.isArray(raw.chapterSummaries)
    ? raw.chapterSummaries
    : Array.isArray(raw.c)
      ? raw.c
      : [];
  const chapters = rawChs.map((c: unknown) => {
    const ch = (c || {}) as Record<string, unknown>;
    const cid = Number(ch.id ?? ch.i ?? 1);
    return {
      id: cid,
      title: String(ch.titleEnglish || ch.e || ch.titleHindi || ch.h || `Ch ${cid}`),
      file: String(ch.file || ch.f || `${id}/ch${String(cid).padStart(2, '0')}.json`),
    };
  });
  return { id, nameHindi, nameEnglish, classTag, boardTag, chapters };
}

export function loadLocalQuestionOverrides(): Record<string, Record<string, QuestionOverrideRecord>> {
  const out: Record<string, Record<string, QuestionOverrideRecord>> = {};
  try {
    const raw = localStorage.getItem(LOCAL_OVERRIDES_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Record<string, Record<string, unknown>>;
      for (const [sub, qMap] of Object.entries(parsed || {})) {
        if (!qMap || typeof qMap !== 'object') continue;
        out[sub] = {};
        for (const [qid, rec] of Object.entries(qMap)) {
          const r = (rec || {}) as Record<string, unknown>;
          const opts = Array.isArray(r.options)
            ? r.options.map(String)
            : typeof r.optionsJson === 'string'
              ? (JSON.parse(r.optionsJson) as unknown[]).map(String)
              : ['', '', '', ''];
          out[sub][qid] = {
            subjectId: sub,
            questionId: qid,
            chapterId: Number(r.chapterId) || 1,
            question: String(r.question || ''),
            options: opts,
            correctIndex: Number(r.correctIndex) || 0,
            explanation: String(r.explanation || ''),
            isCustom: Boolean(r.isCustom),
          };
        }
      }
    }
  } catch {
    // ignore storage errors
  }
  try {
    const w = window as unknown as {
      AndroidBridge?: { getQuestionOverridesJson?: () => string };
    };
    const nativeRaw = w.AndroidBridge?.getQuestionOverridesJson?.();
    if (nativeRaw && nativeRaw.trim().startsWith('{')) {
      const parsed = JSON.parse(nativeRaw) as Record<string, Record<string, unknown>>;
      for (const [sub, qMap] of Object.entries(parsed || {})) {
        if (!qMap || typeof qMap !== 'object') continue;
        out[sub] = out[sub] || {};
        for (const [qid, rec] of Object.entries(qMap)) {
          const r = (rec || {}) as Record<string, unknown>;
          const opts = Array.isArray(r.options)
            ? r.options.map(String)
            : typeof r.optionsJson === 'string'
              ? (JSON.parse(r.optionsJson) as unknown[]).map(String)
              : ['', '', '', ''];
          out[sub][qid] = {
            subjectId: sub,
            questionId: qid,
            chapterId: Number(r.chapterId) || 1,
            question: String(r.question || ''),
            options: opts,
            correctIndex: Number(r.correctIndex) || 0,
            explanation: String(r.explanation || ''),
            isCustom: Boolean(r.isCustom),
          };
        }
      }
    }
  } catch {
    // ignore native bridge error
  }
  return out;
}

export async function syncCloudQuestionOverrides(): Promise<
  Record<string, Record<string, QuestionOverrideRecord>>
> {
  const merged = loadLocalQuestionOverrides();
  if (!masterDb) return merged;
  try {
    const snap = await getDocs(
      query(collection(masterDb, 'question_overrides'), orderBy('updatedAt', 'desc'), limit(2000)),
    );
    snap.forEach((docSnap) => {
      const r = docSnap.data() as Record<string, unknown>;
      const sub = String(r.subjectId || '').trim();
      const qid = String(r.questionId || '').trim();
      if (!sub || !qid) return;
      merged[sub] = merged[sub] || {};
      let opts: string[] = ['', '', '', ''];
      if (Array.isArray(r.options)) opts = r.options.map(String);
      else if (typeof r.optionsJson === 'string') {
        try {
          opts = (JSON.parse(r.optionsJson) as unknown[]).map(String);
        } catch {
          opts = ['', '', '', ''];
        }
      }
      merged[sub][qid] = {
        subjectId: sub,
        questionId: qid,
        chapterId: Number(r.chapterId) || 1,
        question: String(r.question || ''),
        options: opts,
        correctIndex: Number(r.correctIndex) || 0,
        explanation: String(r.explanation || ''),
        isCustom: Boolean(r.isCustom),
      };
    });
    try {
      localStorage.setItem(LOCAL_OVERRIDES_KEY, JSON.stringify(merged));
    } catch {
      // ignore storage quota errors
    }
  } catch {
    // offline or rule-blocked -> keep local cache
  }
  return merged;
}

export async function saveAdminQuestionOverride(
  profile: MasterUserProfile | null,
  record: QuestionOverrideRecord,
): Promise<Record<string, Record<string, QuestionOverrideRecord>>> {
  const current = loadLocalQuestionOverrides();
  const sub = record.subjectId.trim();
  const qid = record.questionId.trim();

  if (masterDb && profile) {
    await verifyMasterAdminAuth(profile);
    const safeDocId = `${sub}__${qid}`.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
    await setDoc(
      doc(masterDb, 'question_overrides', safeDocId),
      {
        subjectId: sub,
        questionId: qid,
        chapterId: record.chapterId,
        question: record.question,
        options: record.options,
        optionsJson: JSON.stringify(record.options),
        correctIndex: record.correctIndex,
        explanation: record.explanation,
        isCustom: record.isCustom,
        updatedBy: profile.email,
        updatedAt: serverTimestamp(),
      },
      { merge: true },
    );
  } else if (masterDb) {
    await verifyMasterAdminAuth();
  }

  current[sub] = current[sub] || {};
  current[sub][qid] = {
    ...record,
    subjectId: sub,
    questionId: qid,
    updatedAtIso: new Date().toISOString(),
  };
  try {
    localStorage.setItem(LOCAL_OVERRIDES_KEY, JSON.stringify(current));
  } catch {
    // ignore storage errors
  }

  try {
    const w = window as unknown as {
      AndroidBridge?: { adminSaveQuestionOverride?: (_json: string) => void };
    };
    w.AndroidBridge?.adminSaveQuestionOverride?.(JSON.stringify(record));
  } catch {
    // ignore native errors
  }

  return current;
}

async function safeFetchJson<T>(url: string): Promise<T | null> {
  try {
    const resp = await fetch(url);
    if (!resp.ok) return null;
    return (await resp.json()) as T;
  } catch {
    return null;
  }
}

export async function fetchAllSubjectsCatalog(): Promise<CompactSubjectSummary[]> {
  const raw = await safeFetchJson<unknown>('./notes_data/subjects_index.json');
  if (!Array.isArray(raw)) return [];
  return raw.map((entry) => expandSubjectIndexEntry((entry || {}) as Record<string, unknown>));
}

export interface FullQuestionSyncResult {
  subjects: CompactSubjectSummary[];
  questions: SyncedAdminQuestion[];
  countsByClass: Record<string, number>;
  countsBySource: Record<string, number>;
  overridesCount: number;
  syncedAtIso: string;
}

function normalizeOptionsList(raw: unknown): string[] {
  if (!Array.isArray(raw)) return ['', '', '', ''];
  const list = raw.slice(0, 4).map((o) => String(o ?? '').trim());
  while (list.length < 4) list.push('');
  return list;
}

export async function syncAllQuestionBanks(options?: {
  subjectIdsFilter?: string[];
  onProgress?: (_done: number, _total: number, _label: string) => void;
}): Promise<FullQuestionSyncResult> {
  const [subjects, overridesMap] = await Promise.all([
    fetchAllSubjectsCatalog(),
    syncCloudQuestionOverrides(),
  ]);

  const targetSubjects =
    options?.subjectIdsFilter && options.subjectIdsFilter.length > 0
      ? subjects.filter((s) => options.subjectIdsFilter!.includes(s.id))
      : subjects;

  const out: SyncedAdminQuestion[] = [];
  const seenKeys = new Set<string>();
  const pushUnique = (item: SyncedAdminQuestion) => {
    const ov = overridesMap[item.subjectId]?.[item.id];
    const resolved: SyncedAdminQuestion = ov
      ? {
          ...item,
          chapterId: ov.chapterId || item.chapterId,
          question: ov.question || item.question,
          options: ov.options.length === 4 ? ov.options : item.options,
          correctIndex: Number.isInteger(ov.correctIndex) ? ov.correctIndex : item.correctIndex,
          explanation: ov.explanation ?? item.explanation,
          isEdited: true,
        }
      : item;
    const key = `${resolved.subjectId}::${resolved.id}`;
    if (seenKeys.has(key)) return;
    seenKeys.add(key);
    out.push(resolved);
  };

  const totalSteps = targetSubjects.length + 4;
  let stepDone = 0;

  // 1. Load ALL chapters + practice_bank for every target subject (concurrency-bounded batches)
  const batchSize = 6;
  for (let i = 0; i < targetSubjects.length; i += batchSize) {
    const batch = targetSubjects.slice(i, i + batchSize);
    await Promise.all(
      batch.map(async (sub) => {
        const subPrefix = sub.id.slice(0, 4).toUpperCase();
        const subLabel = `${sub.nameEnglish} (${sub.classTag === '12' ? 'Class 12' : sub.classTag === '11' ? `Class 11 ${sub.boardTag}` : `Class ${sub.classTag}`})`;

        // Fetch all chapters in parallel (NO chapter limit)
        const chPayloads = await Promise.all(
          sub.chapters.map((ch) => fetchEdgeContentJson<Record<string, unknown>>(ch.file).catch(() => null)),
        );
        chPayloads.forEach((chData, idx) => {
          const chMeta = sub.chapters[idx];
          if (!chData) return;
          const chNum = Number(chData.id ?? chMeta.id ?? idx + 1);
          const chTitle = String(chData.titleEnglish || chData.titleHindi || chMeta.title || `Ch ${chNum}`);
          const mcqs = Array.isArray(chData.mcqs) ? chData.mcqs : [];
          mcqs.forEach((rawM: unknown, qIdx: number) => {
            const m = (rawM || {}) as Record<string, unknown>;
            const qText = String(m.questionEn || m.question || '').trim();
            if (!qText) return;
            const qid = String(m.id || `${subPrefix}-CH${String(chNum).padStart(2, '0')}-Q${String(qIdx + 1).padStart(2, '0')}`);
            pushUnique({
              uid: `${sub.id}::${qid}`,
              id: qid,
              subjectId: sub.id,
              subjectLabel: subLabel,
              classTag: sub.classTag,
              boardTag: sub.boardTag,
              chapterId: chNum,
              chapterTitle: chTitle,
              question: qText,
              options: normalizeOptionsList(m.optionsEn || m.options),
              correctIndex: Number(m.correctIndex ?? 0),
              explanation: String(m.explanationEn || m.explanation || ''),
              source: 'chapter_mcq',
            });
          });
          (['shortQuestions', 'longQuestions'] as const).forEach((field, fi) => {
            const arr = Array.isArray(chData[field]) ? (chData[field] as unknown[]) : [];
            arr.forEach((rawQ, qIdx) => {
              const sq = (rawQ || {}) as Record<string, unknown>;
              const qText = String(sq.questionEn || sq.question || '').trim();
              if (!qText) return;
              const qid = String(sq.id || `${subPrefix}-CH${String(chNum).padStart(2, '0')}-${fi === 0 ? 'S' : 'L'}${String(qIdx + 1).padStart(2, '0')}`);
              pushUnique({
                uid: `${sub.id}::${qid}`,
                id: qid,
                subjectId: sub.id,
                subjectLabel: subLabel,
                classTag: sub.classTag,
                boardTag: sub.boardTag,
                chapterId: chNum,
                chapterTitle: chTitle,
                question: qText,
                options: [],
                correctIndex: -1,
                explanation: [...((sq.answerPointsEn as string[]) || (sq.answerPoints as string[]) || (sq.answer ? [String(sq.answer)] : []))].join(' '),
                source: 'chapter_mcq',
                qtype: fi === 0 ? 'short' : 'long',
              });
            });
          });
          const exp = chData.expected2027 as { mcqs?: unknown[] } | undefined;
          if (exp && Array.isArray(exp.mcqs)) {
            exp.mcqs.forEach((rawM, qIdx) => {
              const m = (rawM || {}) as Record<string, unknown>;
              const qText = String(m.questionEn || m.question || '').trim();
              if (!qText) return;
              const qid = String(m.id || `${subPrefix}-CH${String(chNum).padStart(2, '0')}-EXP${String(qIdx + 1).padStart(2, '0')}`);
              pushUnique({
                uid: `${sub.id}::${qid}`,
                id: qid,
                subjectId: sub.id,
                subjectLabel: subLabel,
                classTag: sub.classTag,
                boardTag: sub.boardTag,
                chapterId: chNum,
                chapterTitle: chTitle,
                question: qText,
                options: normalizeOptionsList(m.optionsEn || m.options),
                correctIndex: Number(m.correctIndex ?? 0),
                explanation: String(m.explanationEn || m.explanation || ''),
                source: 'expected_2027',
              });
            });
          }
        });

        // Practice Extra Bank (`notes_data/practice_bank/<subId>.json`)
        const extra = await fetchEdgeContentJson<{ mcqs?: unknown[] }>(`practice_bank/${sub.id}.json`).catch(() => null);
        if (extra && Array.isArray(extra.mcqs)) {
          extra.mcqs.forEach((rawM, qIdx) => {
            const m = (rawM || {}) as Record<string, unknown>;
            const qText = String(m.questionEn || m.question || '').trim();
            if (!qText) return;
            const chNum = Number(m.chapterId ?? 1);
            const qid = String(m.id || `${subPrefix}-PB-${String(qIdx + 1).padStart(3, '0')}`);
            pushUnique({
              uid: `${sub.id}::${qid}`,
              id: qid,
              subjectId: sub.id,
              subjectLabel: subLabel,
              classTag: sub.classTag,
              boardTag: sub.boardTag,
              chapterId: chNum,
              chapterTitle: String(m.chapterTitle || `Ch ${chNum} Practice Bank`),
              question: qText,
              options: normalizeOptionsList(m.optionsEn || m.options),
              correctIndex: Number(m.correctIndex ?? 0),
              explanation: String(m.explanationEn || m.explanation || ''),
              source: 'practice_bank',
            });
          });
        }
      }),
    );
    stepDone += batch.length;
    options?.onProgress?.(Math.min(stepDone, totalSteps), totalSteps, `Synced ${out.length} questions...`);
  }

  // 2. Under-10 & Competition Exam Track Packs
  for (const pack of EXAM_TRACK_PACKS) {
    const packSubId = `pack_${pack.trackId}`;
    pack.pyq.forEach((pq, idx) => {
      const qid = `PACK-${pack.trackId.toUpperCase()}-Q${String(idx + 1).padStart(2, '0')}`;
      pushUnique({
        uid: `${packSubId}::${qid}`,
        id: qid,
        subjectId: packSubId,
        subjectLabel: `${pack.titleEn} (${pq.subject})`,
        classTag: 'Exam Pack',
        boardTag: 'Entrance',
        chapterId: 1,
        chapterTitle: `${pack.titleEn} · ${pq.subject}`,
        question: pq.qEn || pq.qHi,
        options: normalizeOptionsList(pq.options),
        correctIndex: pq.answer,
        explanation: pq.explainEn || pq.explainHi,
        source: 'exam_pack',
      });
    });
  }
  stepDone++;
  options?.onProgress?.(stepDone, totalSteps, `Included Exam Packs (${out.length} total)...`);

  // 2b. NEET/JEE exam-specific banks (notes_data/neet_jee_bank/*.json) — complete, no skips
  const NEETJEE_BANK_FILES: Array<{ file: string; indexId: string; label: string; classTag: string; exam: string }> = [
    { file: 'neet-physics11', indexId: 'physicscb11', label: 'NEET Physics 11', classTag: '11', exam: 'NEET' },
    { file: 'neet-physics12', indexId: 'physics', label: 'NEET Physics 12', classTag: '12', exam: 'NEET' },
    { file: 'neet-chemistry11', indexId: 'chemistrycb11', label: 'NEET Chemistry 11', classTag: '11', exam: 'NEET' },
    { file: 'neet-chemistry12', indexId: 'chemistry', label: 'NEET Chemistry 12', classTag: '12', exam: 'NEET' },
    { file: 'neet-biology11', indexId: 'biologycb11', label: 'NEET Biology 11', classTag: '11', exam: 'NEET' },
    { file: 'neet-biology12', indexId: 'biology', label: 'NEET Biology 12', classTag: '12', exam: 'NEET' },
    { file: 'jee-physics11', indexId: 'physicscb11', label: 'JEE Physics 11', classTag: '11', exam: 'JEE' },
    { file: 'jee-physics12', indexId: 'physics', label: 'JEE Physics 12', classTag: '12', exam: 'JEE' },
    { file: 'jee-chemistry11', indexId: 'chemistrycb11', label: 'JEE Chemistry 11', classTag: '11', exam: 'JEE' },
    { file: 'jee-chemistry12', indexId: 'chemistry', label: 'JEE Chemistry 12', classTag: '12', exam: 'JEE' },
    { file: 'jee-mathematics11', indexId: 'mathematicscb11', label: 'JEE Mathematics 11', classTag: '11', exam: 'JEE' },
    { file: 'jee-mathematics12', indexId: 'mathematics', label: 'JEE Mathematics 12', classTag: '12', exam: 'JEE' },
  ];
  for (const bank of NEETJEE_BANK_FILES) {
    const data = await fetchEdgeContentJson<{ mcqs?: unknown[] }>(`neet_jee_bank/${bank.file}.json`).catch(() => null);
    if (data && Array.isArray(data.mcqs)) {
      data.mcqs.forEach((rawM, qIdx) => {
        const m = (rawM || {}) as Record<string, unknown>;
        const qText = String(m.questionEn || m.question || '').trim();
        if (!qText) return;
        const qid = String(m.id || `${bank.file}-Q${qIdx + 1}`);
        pushUnique({
          uid: `${bank.file}::${qid}`,
          id: qid,
          subjectId: bank.indexId,
          subjectLabel: bank.label,
          classTag: bank.classTag,
          boardTag: bank.exam,
          chapterId: Number(m.chapterId ?? 1),
          chapterTitle: String(m.chapterTitleEn || m.chapterTitle || `Ch ${Number(m.chapterId ?? 1)}`),
          question: qText,
          options: normalizeOptionsList(m.optionsEn || m.options),
          correctIndex: Number(m.correctIndex ?? 0),
          explanation: String(m.explanationEn || m.explanation || ''),
          source: 'neet_jee_bank',
        });
      });
    }
    stepDone++;
    options?.onProgress?.(stepDone, totalSteps, `Synced ${bank.file} (${out.length} total)...`);
  }

  // 2c. Competitive tagged PYQ sets (NEET/JEE chapter-tagged practice)
  for (const [setName, setItems, examName] of [
    ['NEET_PYQ', NEET_PYQ_SET, 'NEET'],
    ['JEE_PYQ', JEE_PYQ_SET, 'JEE'],
  ] as const) {
    setItems.forEach((pq, idx) => {
      const qid = `${setName}-Q${String(idx + 1).padStart(2, '0')}`;
      pushUnique({
        uid: `${setName}::${qid}`,
        id: qid,
        subjectId: setName.toLowerCase(),
        subjectLabel: `${examName} PYQ (${pq.subject})`,
        classTag: 'Exam Pack',
        boardTag: examName,
        chapterId: 1,
        chapterTitle: `${examName} PYQ \u00b7 ${pq.subject} \u00b7 ${pq.chapter}`,
        question: pq.qEn || pq.qHi,
        options: normalizeOptionsList(pq.options),
        correctIndex: pq.answer,
        explanation: pq.explainEn || pq.explainHi,
        source: 'competitive_pyq',
      });
    });
  }

  // 3. Imported CSV/JSON/AI Bank & Custom Overrides
  const imported: BankQuestion[] = loadImportedQuestions();
  imported.forEach((iq, idx) => {
    const subId = (iq.subject || 'custom').toLowerCase().replace(/\s+/g, '_');
    const cls = (iq.classLevel || '').trim() || (iq.track || 'Custom');
    const qid = `IMP-${String(idx + 1).padStart(4, '0')}`;
    pushUnique({
      uid: `${subId}::${qid}`,
      id: qid,
      subjectId: subId,
      subjectLabel: `${iq.subject || 'Imported'} (${iq.track || cls})`,
      classTag: cls,
      boardTag: iq.track || 'Imported',
      chapterId: 1,
      chapterTitle: iq.chapter || 'Imported Bank',
      question: iq.question,
      options: normalizeOptionsList(iq.options),
      correctIndex: iq.answer,
      explanation: iq.explanation || '',
      source: 'imported_local',
      isCustom: true,
    });
  });

  // Any custom questions saved directly inside overrides
  let overridesCount = 0;
  for (const [subId, qMap] of Object.entries(overridesMap)) {
    for (const [qid, ov] of Object.entries(qMap)) {
      overridesCount++;
      const key = `${subId}::${qid}`;
      if (!seenKeys.has(key)) {
        const { classTag, boardTag } = inferSubjectClassAndBoard(subId);
        pushUnique({
          uid: key,
          id: qid,
          subjectId: subId,
          subjectLabel: `${subId.toUpperCase()} (${classTag})`,
          classTag,
          boardTag,
          chapterId: ov.chapterId || 1,
          chapterTitle: `Ch ${ov.chapterId || 1} (Custom)`,
          question: ov.question,
          options: normalizeOptionsList(ov.options),
          correctIndex: ov.correctIndex,
          explanation: ov.explanation,
          source: 'cloud_bank',
          isEdited: true,
          isCustom: true,
        });
      }
    }
  }

  // Also load any custom docs from Firestore `question_bank` if signed in
  if (masterDb) {
    try {
      const qbSnap = await getDocs(query(collection(masterDb, 'question_bank'), limit(1000)));
      qbSnap.forEach((d) => {
        const r = d.data() as Record<string, unknown>;
        const qText = String(r.question || '').trim();
        if (!qText) return;
        const sub = String(r.subject || 'cloud').toLowerCase().replace(/\s+/g, '_');
        const qid = d.id;
        pushUnique({
          uid: `${sub}::${qid}`,
          id: qid,
          subjectId: sub,
          subjectLabel: `${String(r.subject || sub)} (${String(r.track || r.classLevel || 'Cloud')})`,
          classTag: String(r.classLevel || '12'),
          boardTag: String(r.track || 'Cloud'),
          chapterId: 1,
          chapterTitle: String(r.chapter || 'Cloud Bank'),
          question: qText,
          options: normalizeOptionsList(r.options),
          correctIndex: Number(r.answer ?? 0),
          explanation: String(r.explanation || ''),
          source: 'cloud_bank',
          isCustom: true,
        });
      });
    } catch {
      // ignore if offline/unavailable
    }
  }

  const countsByClass: Record<string, number> = {};
  const countsBySource: Record<string, number> = {};
  for (const item of out) {
    countsByClass[item.classTag] = (countsByClass[item.classTag] || 0) + 1;
    countsBySource[item.source] = (countsBySource[item.source] || 0) + 1;
  }

  stepDone = totalSteps;
  options?.onProgress?.(stepDone, totalSteps, `Synced ${out.length} total questions!`);

  return {
    subjects,
    questions: out,
    countsByClass,
    countsBySource,
    overridesCount,
    syncedAtIso: new Date().toISOString(),
  };
}

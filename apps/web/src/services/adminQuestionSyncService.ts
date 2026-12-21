import {
  collection,
  deleteDoc,
  doc,
  documentId,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  startAfter,
  type DocumentData,
  type Query,
  type QueryDocumentSnapshot,
  type QuerySnapshot,
} from 'firebase/firestore';
import { masterDb, verifyMasterAdminAuth, type MasterUserProfile } from './masterFirebase';
import { EXAM_TRACK_PACKS } from '@shared/data/examTrackPacks';
import { NEET_PYQ_SET, JEE_PYQ_SET } from '@shared/data/competitivePyqSets';
import { loadImportedQuestions, type BankQuestion } from './questionBankService';
import { fetchEdgeContentJson } from '@content-client/cloudflareContentService';

export type QuestionSourceTag =
  | 'chapter_mcq'
  | 'expected_2027'
  | 'practice_bank'
  | 'exam_pack'
  | 'neet_jee_bank'
  | 'competitive_pyq'
  | 'imported_local'
  | 'cloud_bank';

export type AdminQuestionType = 'mcq' | 'short' | 'long';

export interface SyncedAdminQuestion {
  uid: string; // unique composite key across bank
  id: string;
  subjectId: string;
  bankKey?: string; // distinct bank namespace (e.g. 'neet-physics11' vs 'jee-physics11')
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
  qtype?: AdminQuestionType;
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
  qtype?: AdminQuestionType;
  isCustom: boolean;
  updatedAtIso?: string;
}

const LOCAL_OVERRIDES_KEY = 'abhyasos.questionOverrides.v1';
const PAGINATED_BATCH_SIZE = 500;
const PAGINATED_MAX_DOCS = 10000;

function fnv1aHashHex(input: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

function getLegacyOverrideDocId(subjectId: string, questionId: string): string {
  return `${subjectId}__${questionId}`.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
}

export function getQuestionOverrideDocId(subjectId: string, questionId: string): string {
  const raw = `${subjectId}__${questionId}`;
  const isCleanShort = raw.length <= 120 && /^[a-zA-Z0-9_-]+$/.test(raw);
  if (isCleanShort) return raw;
  const hash = fnv1aHashHex(raw);
  const sanitized = raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 110);
  return `${sanitized}_${hash}`;
}

function normalizeQuestionType(raw: unknown, correctIndex?: number, options?: string[]): AdminQuestionType {
  if (raw === 'short' || raw === 'long' || raw === 'mcq') return raw;
  if (typeof correctIndex === 'number' && correctIndex < 0 && (!options || options.length === 0)) {
    return 'short';
  }
  return 'mcq';
}

function parseOverrideOptions(r: Record<string, unknown>, qtype: AdminQuestionType): string[] {
  let opts: string[] | null = null;
  if (Array.isArray(r.options)) {
    opts = r.options.map((o) => String(o ?? ''));
  } else if (typeof r.optionsJson === 'string') {
    try {
      const parsed = JSON.parse(r.optionsJson) as unknown;
      if (Array.isArray(parsed)) opts = parsed.map((o) => String(o ?? ''));
    } catch {
      opts = null;
    }
  }
  if (qtype !== 'mcq') return [];
  if (!opts || opts.length === 0) return ['', '', '', ''];
  return opts;
}

function parseOverrideCorrectIndex(raw: unknown, qtype: AdminQuestionType): number {
  if (qtype !== 'mcq') return -1;
  const num = Number(raw);
  return Number.isInteger(num) && num >= 0 ? num : 0;
}

function parseOverrideRecord(sub: string, qid: string, raw: unknown): QuestionOverrideRecord {
  const r = (raw || {}) as Record<string, unknown>;
  const rawOpts = Array.isArray(r.options) ? r.options.map(String) : undefined;
  const rawIdx = typeof r.correctIndex === 'number' ? r.correctIndex : Number(r.correctIndex);
  const qtype = normalizeQuestionType(r.qtype, Number.isFinite(rawIdx) ? rawIdx : undefined, rawOpts);
  return {
    subjectId: sub,
    questionId: qid,
    chapterId: Number(r.chapterId) || 1,
    question: String(r.question || ''),
    options: parseOverrideOptions(r, qtype),
    correctIndex: parseOverrideCorrectIndex(r.correctIndex, qtype),
    explanation: String(r.explanation || ''),
    qtype,
    isCustom: Boolean(r.isCustom),
    updatedAtIso: typeof r.updatedAtIso === 'string' ? r.updatedAtIso : undefined,
  };
}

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
  const ingest = (rawText: string | null | undefined) => {
    if (!rawText || !rawText.trim().startsWith('{')) return;
    const parsed = JSON.parse(rawText) as Record<string, Record<string, unknown>>;
    for (const [sub, qMap] of Object.entries(parsed || {})) {
      if (!qMap || typeof qMap !== 'object') continue;
      out[sub] = out[sub] || {};
      for (const [qid, rec] of Object.entries(qMap)) {
        out[sub][qid] = parseOverrideRecord(sub, qid, rec);
      }
    }
  };
  try {
    ingest(localStorage.getItem(LOCAL_OVERRIDES_KEY));
  } catch {
    // ignore storage errors
  }
  try {
    const w = window as unknown as {
      AndroidBridge?: { getQuestionOverridesJson?: () => string };
    };
    ingest(w.AndroidBridge?.getQuestionOverridesJson?.());
  } catch {
    // ignore native bridge error
  }
  return out;
}

async function fetchAllPaginatedDocs(
  collectionName: string,
  orderField: 'updatedAt' | 'docId',
  maxDocs = PAGINATED_MAX_DOCS,
): Promise<Array<QueryDocumentSnapshot<DocumentData>>> {
  if (!masterDb) return [];
  const results: Array<QueryDocumentSnapshot<DocumentData>> = [];
  let cursor: QueryDocumentSnapshot<DocumentData> | null = null;
  const orderClause =
    orderField === 'updatedAt' ? orderBy('updatedAt', 'desc') : orderBy(documentId(), 'asc');

  while (results.length < maxDocs) {
    const remaining = maxDocs - results.length;
    const batchLimit = Math.min(PAGINATED_BATCH_SIZE, remaining);
    const pageQuery: Query<DocumentData> = cursor
      ? query(collection(masterDb, collectionName), orderClause, startAfter(cursor), limit(batchLimit))
      : query(collection(masterDb, collectionName), orderClause, limit(batchLimit));
    const snap: QuerySnapshot<DocumentData> = await getDocs(pageQuery);
    if (snap.empty) break;
    results.push(...snap.docs);
    if (snap.docs.length < batchLimit) break;
    cursor = snap.docs[snap.docs.length - 1];
  }
  return results;
}

export async function syncCloudQuestionOverrides(): Promise<
  Record<string, Record<string, QuestionOverrideRecord>>
> {
  const merged = loadLocalQuestionOverrides();
  if (!masterDb) return merged;
  try {
    let docs: Array<QueryDocumentSnapshot<DocumentData>> = [];
    try {
      docs = await fetchAllPaginatedDocs('question_overrides', 'updatedAt');
    } catch {
      // Fallback for collections with docs missing updatedAt or without index support
      docs = await fetchAllPaginatedDocs('question_overrides', 'docId');
    }
    docs.forEach((docSnap) => {
      const r = docSnap.data() as Record<string, unknown>;
      const sub = String(r.subjectId || '').trim();
      const qid = String(r.questionId || '').trim();
      if (!sub || !qid) return;
      merged[sub] = merged[sub] || {};
      merged[sub][qid] = parseOverrideRecord(sub, qid, r);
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
  const qtype = normalizeQuestionType(record.qtype, record.correctIndex, record.options);
  const normalizedOptions = qtype === 'mcq' ? record.options : [];
  const normalizedCorrectIndex = qtype === 'mcq' ? Math.max(0, record.correctIndex) : -1;
  const savedRecord: QuestionOverrideRecord = {
    ...record,
    subjectId: sub,
    questionId: qid,
    qtype,
    options: normalizedOptions,
    correctIndex: normalizedCorrectIndex,
    updatedAtIso: new Date().toISOString(),
  };

  if (masterDb && profile) {
    await verifyMasterAdminAuth(profile);
    const docId = getQuestionOverrideDocId(sub, qid);
    await setDoc(
      doc(masterDb, 'question_overrides', docId),
      {
        subjectId: sub,
        questionId: qid,
        chapterId: savedRecord.chapterId,
        question: savedRecord.question,
        options: savedRecord.options,
        optionsJson: JSON.stringify(savedRecord.options),
        correctIndex: savedRecord.correctIndex,
        explanation: savedRecord.explanation,
        qtype,
        isCustom: savedRecord.isCustom,
        updatedBy: profile.email,
        updatedAt: serverTimestamp(),
      },
      { merge: true },
    );
  } else if (masterDb) {
    await verifyMasterAdminAuth();
  }

  current[sub] = current[sub] || {};
  current[sub][qid] = savedRecord;
  try {
    localStorage.setItem(LOCAL_OVERRIDES_KEY, JSON.stringify(current));
  } catch {
    // ignore storage errors
  }

  try {
    const w = window as unknown as {
      AndroidBridge?: { adminSaveQuestionOverride?: (_json: string) => void };
    };
    w.AndroidBridge?.adminSaveQuestionOverride?.(JSON.stringify(savedRecord));
  } catch {
    // ignore native errors
  }

  return current;
}

export async function deleteAdminQuestionOverride(
  profile: MasterUserProfile | null,
  subjectId: string,
  questionId: string,
  legacySubjectId?: string,
): Promise<Record<string, Record<string, QuestionOverrideRecord>>> {
  const current = loadLocalQuestionOverrides();
  const sub = subjectId.trim();
  const qid = questionId.trim();
  if (!sub || !qid) return current;

  if (masterDb && profile) {
    await verifyMasterAdminAuth(profile);
  } else if (masterDb) {
    await verifyMasterAdminAuth();
  }

  if (masterDb) {
    const candidateIds = new Set<string>([
      getQuestionOverrideDocId(sub, qid),
      getLegacyOverrideDocId(sub, qid),
    ]);
    if (legacySubjectId && legacySubjectId.trim() && legacySubjectId.trim() !== sub) {
      const legacy = legacySubjectId.trim();
      candidateIds.add(getQuestionOverrideDocId(legacy, qid));
      candidateIds.add(getLegacyOverrideDocId(legacy, qid));
    }
    await Promise.all(
      Array.from(candidateIds).map((docId) =>
        deleteDoc(doc(masterDb!, 'question_overrides', docId)).catch(() => undefined),
      ),
    );
  }

  for (const key of [sub, legacySubjectId?.trim() || '']) {
    if (!key || !current[key]) continue;
    delete current[key][qid];
    if (Object.keys(current[key]).length === 0) {
      delete current[key];
    }
  }
  try {
    localStorage.setItem(LOCAL_OVERRIDES_KEY, JSON.stringify(current));
  } catch {
    // ignore storage errors
  }

  try {
    const w = window as unknown as {
      AndroidBridge?: { adminDeleteQuestionOverride?: (_sub: string, _qid: string) => void };
    };
    w.AndroidBridge?.adminDeleteQuestionOverride?.(sub, qid);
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
  const list = raw.map((o) => String(o ?? '').trim());
  while (list.length < 4) list.push('');
  return list;
}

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
  const matchedOverrideKeys = new Set<string>();
  const pushUnique = (item: SyncedAdminQuestion) => {
    const primaryNs = item.bankKey || item.subjectId;
    const primaryOv = overridesMap[primaryNs]?.[item.id];
    const fallbackOv = !primaryOv && item.bankKey ? overridesMap[item.subjectId]?.[item.id] : undefined;
    const ov = primaryOv || fallbackOv;
    if (ov) {
      matchedOverrideKeys.add(`${primaryOv ? primaryNs : item.subjectId}::${item.id}`);
    }
    const baseQtype: AdminQuestionType = item.qtype || 'mcq';
    const nextQtype: AdminQuestionType = ov?.qtype || baseQtype;
    const resolved: SyncedAdminQuestion = ov
      ? {
          ...item,
          chapterId: ov.chapterId || item.chapterId,
          question: ov.question || item.question,
          options:
            nextQtype !== 'mcq'
              ? []
              : ov.options.length > 0
                ? ov.options
                : item.options,
          correctIndex:
            nextQtype !== 'mcq'
              ? -1
              : Number.isInteger(ov.correctIndex) && ov.correctIndex >= 0
                ? ov.correctIndex
                : item.correctIndex,
          explanation: ov.explanation ?? item.explanation,
          qtype: nextQtype,
          isEdited: true,
        }
      : {
          ...item,
          qtype: baseQtype,
        };
    // Deduplicate strictly on item.uid so NEET/JEE banks sharing subjectId never collide
    const dedupKey = resolved.uid;
    if (seenKeys.has(dedupKey)) return;
    seenKeys.add(dedupKey);
    out.push(resolved);
  };

  // Accurate total: subjects + exam packs (1) + each NEET/JEE bank file + competitive PYQs (1) + local/cloud bank (1)
  const totalSteps = targetSubjects.length + 1 + NEETJEE_BANK_FILES.length + 1 + 1;
  let stepDone = 0;

  // 1. Load ALL chapters + practice_bank for every target subject (concurrency-bounded batches)
  const batchSize = 6;
  for (let i = 0; i < targetSubjects.length; i += batchSize) {
    const batch = targetSubjects.slice(i, i + batchSize);
    await Promise.all(
      batch.map(async (sub) => {
        const subPrefix = sub.id.slice(0, 4).toUpperCase();
        const subLabel = `${sub.nameEnglish} (${sub.classTag === '12' ? 'Class 12' : sub.classTag === '11' ? `Class 11 ${sub.boardTag}` : `Class ${sub.classTag}`})`;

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
              qtype: 'mcq',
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
                qtype: 'mcq',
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
              qtype: 'mcq',
            });
          });
        }
      }),
    );
    stepDone += batch.length;
    options?.onProgress?.(Math.min(stepDone, totalSteps), totalSteps, `Synced ${out.length} questions (${stepDone}/${totalSteps})...`);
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
        qtype: 'mcq',
      });
    });
  }
  stepDone++;
  options?.onProgress?.(stepDone, totalSteps, `Included Exam Packs (${out.length} total)...`);

  // 2b. NEET/JEE exam-specific banks (namespaced with bankKey so NEET & JEE never collide)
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
          bankKey: bank.file,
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
          qtype: 'mcq',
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
        qtype: 'mcq',
      });
    });
  }
  stepDone++;
  options?.onProgress?.(stepDone, totalSteps, `Included Competitive PYQs (${out.length} total)...`);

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
      qtype: 'mcq',
      isCustom: true,
    });
  });

  // Any custom questions saved directly inside overrides (skip overrides already merged onto a built-in item)
  let overridesCount = 0;
  for (const [subId, qMap] of Object.entries(overridesMap)) {
    for (const [qid, ov] of Object.entries(qMap)) {
      overridesCount++;
      const key = `${subId}::${qid}`;
      if (!matchedOverrideKeys.has(key) && !seenKeys.has(key)) {
        const { classTag, boardTag } = inferSubjectClassAndBoard(subId);
        const qtype = normalizeQuestionType(ov.qtype, ov.correctIndex, ov.options);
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
          options: qtype === 'mcq' ? normalizeOptionsList(ov.options) : [],
          correctIndex: qtype === 'mcq' ? ov.correctIndex : -1,
          explanation: ov.explanation,
          source: 'cloud_bank',
          qtype,
          isEdited: true,
          isCustom: true,
        });
      }
    }
  }

  // Also load any custom docs from Firestore `question_bank` (paginated, no 1000-doc truncation)
  if (masterDb) {
    try {
      const qbDocs = await fetchAllPaginatedDocs('question_bank', 'docId');
      qbDocs.forEach((d) => {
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
          qtype: 'mcq',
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

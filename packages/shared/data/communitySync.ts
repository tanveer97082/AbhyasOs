import {
  masterAuth,
  masterDb,
  ensureMasterFirebaseReady,
  isMasterFirebaseConfigured,
} from '@web/services/masterFirebase';

import { BIHAR_DISTRICTS } from '../utils/biharDistricts';
export { BIHAR_DISTRICTS };

export type LeaderboardScope = 'all' | 'weekly' | 'mega';

export interface StudentIdentity {
  deviceUuid: string;
  studentName: string;
  district: string;
  firebaseConfigured: boolean;
}

export interface LeaderboardEntry {
  id: string;
  rank: number;
  device_uuid: string;
  student_name: string;
  district: string;
  subject_id: string;
  event_id?: string | null;
  mode_tag: string;
  score: number;
  max_marks: number;
  accuracy_pct: number;
  duration_sec: number;
  created_at: string;
  isMe?: boolean;
  composite_xp?: number;
  is_composite_xp?: boolean;
}

export interface LeaderboardSnapshot {
  source: string;
  firebaseConfigured: boolean;
  pendingQueueCount: number;
  entries: LeaderboardEntry[];
  myRank: number;
  myEntry: LeaderboardEntry | null;
  myDeviceUuid: string;
  myName: string;
  myDistrict: string;
}

export interface LiveMegaEvent {
  id: string;
  title: string;
  subject_id: string;
  pattern: string;
  chapters_csv?: string;
  duration_minutes: number;
  starts_at: string;
  ends_at: string;
  is_active: boolean;
  updated_at?: string;
}

export interface ModularScheduledTest {
  id: string;
  title: string;
  subject_id: string;
  chapters_csv?: string;
  question_count: number;
  duration_minutes: number;
  is_active: boolean;
}

export interface BroadcastNotice {
  id: string;
  title: string;
  message: string;
  is_active: boolean;
}

export interface LiveCommunityState {
  source: string;
  firebaseConfigured: boolean;
  activeLiveEvent: LiveMegaEvent | null;
  modularTests: ModularScheduledTest[];
  broadcastNotice: BroadcastNotice | null;
}

export interface StudyActivityMetrics {
  testsCount: number;
  avgScorePct: number;
  practiceQuestions: number;
  focusMinutes: number;
  completedChapters: number;
  streakDays: number;
}

export interface StudyXpBreakdown {
  testsXp: number;
  practiceXp: number;
  focusXp: number;
  chaptersXp: number;
  streakXp: number;
  totalXp: number;
  maxXp: number;
  practiceQuestions: number;
  focusMinutes: number;
  completedChapters: number;
  streakDays: number;
}

export interface ParsedStudyXpTag {
  isXp: boolean;
  questions: number;
  focusMinutes: number;
  chapters: number;
  streak: number;
}

const KEY_DEVICE_UUID = 'bseb_zero_login_device_uuid_v1';
const KEY_DISTRICT = 'bseb_student_district_v1';
const KEY_CACHED_LB = 'bseb_cached_leaderboard_v1';
const KEY_CACHED_COMMUNITY = 'bseb_cached_community_state_v1';
const KEY_LOCAL_LIVE_EVENT = 'bseb_local_published_live_event_v1';
const SYNC_CHANNEL_NAME = 'bseb_live_sync_v1';

interface CommunityBridge {
  getStudentIdentityJson?: () => string;
  setStudentIdentity?: (_name: string, _district: string) => void;
  submitLeaderboardResult?: (_resultJson: string) => void;
  fetchLeaderboard?: (_callbackId: string, _scope: string, _district: string, _eventId: string) => void;
  fetchLiveCommunityState?: (_callbackId: string) => void;
  publishSectionLiveTest?: (_payloadJson: string) => void;
  closeActiveLiveTest?: () => void;
}

function getBridge(): CommunityBridge | null {
  return ((window as unknown as { AndroidBridge?: CommunityBridge }).AndroidBridge) || null;
}

function safeGet(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeSet(key: string, val: string): void {
  try {
    window.localStorage.setItem(key, val);
  } catch {
    // ignore storage quota errors
  }
}

function safeRemove(key: string): void {
  try {
    window.localStorage.removeItem(key);
  } catch {
    // ignore
  }
}

export function isFirebaseCommunityConfigured(): boolean {
  return isMasterFirebaseConfigured();
}

let syncChannel: BroadcastChannel | null = null;
function getSyncChannel(): BroadcastChannel | null {
  if (typeof BroadcastChannel === 'undefined') return null;
  if (!syncChannel) {
    try {
      syncChannel = new BroadcastChannel(SYNC_CHANNEL_NAME);
    } catch {
      return null;
    }
  }
  return syncChannel;
}

export function broadcastCommunitySyncPing(reason: string): void {
  const ch = getSyncChannel();
  if (ch) {
    try {
      ch.postMessage({ type: 'sync', reason, ts: Date.now() });
    } catch {
      // ignore
    }
  }
}

export function onCommunitySyncEvent(handler: (_reason: string) => void): () => void {
  const ch = getSyncChannel();
  const onMsg = (ev: MessageEvent) => {
    const data = ev.data as { type?: string; reason?: string } | null;
    if (data && data.type === 'sync') {
      handler(String(data.reason || 'broadcast'));
    }
  };
  const onStorage = (ev: StorageEvent) => {
    if (
      ev.key === KEY_CACHED_COMMUNITY ||
      ev.key === KEY_LOCAL_LIVE_EVENT ||
      ev.key === KEY_CACHED_LB
    ) {
      handler(`storage:${ev.key}`);
    }
  };
  ch?.addEventListener('message', onMsg);
  window.addEventListener('storage', onStorage);
  return () => {
    ch?.removeEventListener('message', onMsg);
    window.removeEventListener('storage', onStorage);
  };
}

export function getOrCreateLocalDeviceUuid(): string {
  const existing = safeGet(KEY_DEVICE_UUID);
  if (existing && /^[A-Za-z0-9-]{16,64}$/.test(existing)) return existing;
  const generated =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `bseb-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  safeSet(KEY_DEVICE_UUID, generated);
  return generated;
}

export function getLocalStudentDistrict(): string {
  const d = safeGet(KEY_DISTRICT)?.trim();
  return d || 'Patna';
}

export function setLocalStudentDistrict(district: string): void {
  const clean = district.trim().slice(0, 48) || 'Patna';
  safeSet(KEY_DISTRICT, clean);
}

export function getStudentIdentity(fallbackName = 'Student'): StudentIdentity {
  const bridge = getBridge();
  if (bridge && typeof bridge.getStudentIdentityJson === 'function') {
    try {
      const parsed = JSON.parse(bridge.getStudentIdentityJson());
      return {
        deviceUuid: String(parsed.deviceUuid || getOrCreateLocalDeviceUuid()),
        studentName: String(parsed.studentName || fallbackName),
        district: String(parsed.district || getLocalStudentDistrict()),
        firebaseConfigured: Boolean(parsed.firebaseConfigured ?? isMasterFirebaseConfigured()),
      };
    } catch {
      // fall through
    }
  }
  return {
    deviceUuid: masterAuth?.currentUser?.uid || getOrCreateLocalDeviceUuid(),
    studentName: fallbackName,
    district: getLocalStudentDistrict(),
    firebaseConfigured: isMasterFirebaseConfigured(),
  };
}

export function saveStudentIdentity(name: string, district: string): void {
  setLocalStudentDistrict(district);
  const bridge = getBridge();
  if (bridge && typeof bridge.setStudentIdentity === 'function') {
    bridge.setStudentIdentity(name, district);
  }
}

// ==================== COMPOSITE MULTI-METRIC STUDY XP ENGINE ====================
export function computeStudyXpBreakdown(m: StudyActivityMetrics): StudyXpBreakdown {
  const testsCount = Math.max(0, Math.round(m.testsCount || 0));
  const avgScorePct = Math.max(0, Math.min(100, Math.round(m.avgScorePct || 0)));
  const practiceQuestions = Math.max(0, Math.round(m.practiceQuestions || 0));
  const focusMinutes = Math.max(0, Math.round(m.focusMinutes || 0));
  const completedChapters = Math.max(0, Math.round(m.completedChapters || 0));
  const streakDays = Math.max(1, Math.round(m.streakDays || 1));

  const testsXp = Math.min(450, testsCount * 35 + (testsCount > 0 ? Math.round(avgScorePct * 1.5) : 0));
  const practiceXp = Math.min(350, practiceQuestions * 3);
  const focusXp = Math.min(250, Math.round(focusMinutes * 1.5));
  const chaptersXp = Math.min(200, completedChapters * 12);
  const streakXp = Math.min(150, streakDays * 10);
  const totalXp = testsXp + practiceXp + focusXp + chaptersXp + streakXp;

  return {
    testsXp,
    practiceXp,
    focusXp,
    chaptersXp,
    streakXp,
    totalXp,
    maxXp: 1400,
    practiceQuestions,
    focusMinutes,
    completedChapters,
    streakDays,
  };
}

export function encodeStudyXpTag(xp: StudyXpBreakdown): string {
  return `xp:${Math.min(9999, xp.practiceQuestions)}:${Math.min(9999, xp.focusMinutes)}:${Math.min(999, xp.completedChapters)}:${Math.min(999, xp.streakDays)}`.slice(0, 32);
}

export function parseStudyXpTag(modeTag: string | null | undefined): ParsedStudyXpTag {
  const raw = String(modeTag || '').trim();
  if (!raw.startsWith('xp:')) {
    return { isXp: false, questions: 0, focusMinutes: 0, chapters: 0, streak: 0 };
  }
  const parts = raw.split(':');
  return {
    isXp: true,
    questions: Math.max(0, Number(parts[1] || 0) || 0),
    focusMinutes: Math.max(0, Number(parts[2] || 0) || 0),
    chapters: Math.max(0, Number(parts[3] || 0) || 0),
    streak: Math.max(0, Number(parts[4] || 0) || 0),
  };
}

export function submitLeaderboardScore(payload: {
  studentName: string;
  district: string;
  subjectId: string;
  eventId?: string;
  modeTag: string;
  score: number;
  maxMarks: number;
  accuracyPct: number;
  durationSec: number;
}): void {
  const bridge = getBridge();
  if (bridge && typeof bridge.submitLeaderboardResult === 'function') {
    bridge.submitLeaderboardResult(JSON.stringify(payload));
    return;
  }
  const uuid = masterAuth?.currentUser?.uid || getOrCreateLocalDeviceUuid();
  const entry: LeaderboardEntry = {
    id: `fb_${Date.now()}_${Math.floor(Math.random() * 9000 + 1000)}`,
    rank: 0,
    device_uuid: uuid,
    student_name: (payload.studentName || 'Student').slice(0, 36),
    district: (payload.district || getLocalStudentDistrict()).slice(0, 48),
    subject_id: payload.subjectId.slice(0, 32),
    event_id: payload.eventId || null,
    mode_tag: payload.modeTag.slice(0, 32),
    score: payload.score,
    max_marks: payload.maxMarks,
    accuracy_pct: payload.accuracyPct,
    duration_sec: payload.durationSec,
    created_at: new Date().toISOString(),
    isMe: true,
  };
  try {
    const cached = JSON.parse(safeGet(KEY_CACHED_LB) || '[]') as LeaderboardEntry[];
    const nextCached = payload.modeTag.startsWith('xp:')
      ? [entry, ...cached.filter((c) => !(c.device_uuid === uuid && String(c.mode_tag || '').startsWith('xp:')))]
      : [entry, ...cached];
    safeSet(KEY_CACHED_LB, JSON.stringify(nextCached.slice(0, 200)));
  } catch {
    // ignore
  }
  broadcastCommunitySyncPing('leaderboard_submit');
}

export function rankLeaderboardEntries(
  raw: LeaderboardEntry[],
  scope: LeaderboardScope,
  districtFilter: string,
  eventId: string,
  myDeviceUuid: string,
): { entries: LeaderboardEntry[]; myRank: number; myEntry: LeaderboardEntry | null } {
  const weekAgoIso = new Date(Date.now() - 7 * 86400_000).toISOString();
  const filtered = raw.filter((row) => {
    if (
      districtFilter &&
      districtFilter !== 'all' &&
      String(row.district || '').toLowerCase() !== districtFilter.toLowerCase()
    ) {
      return false;
    }
    if (scope === 'mega') {
      if (eventId && row.event_id !== eventId) return false;
      if (!eventId && row.mode_tag !== 'mega') return false;
    } else if (scope === 'weekly' && row.created_at && row.created_at < weekAgoIso) {
      return false;
    }
    return true;
  });

  let finalRows: LeaderboardEntry[];
  if (scope === 'mega') {
    finalRows = [...filtered].sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      if (b.accuracy_pct !== a.accuracy_pct) return b.accuracy_pct - a.accuracy_pct;
      return (a.duration_sec || 0) - (b.duration_sec || 0);
    });
  } else {
    const bestByDevice = new Map<string, LeaderboardEntry>();
    for (const row of filtered) {
      const uuid = row.device_uuid || row.id;
      const isXp = String(row.mode_tag || '').startsWith('xp:');
      const xpVal = isXp
        ? Number(row.score || 0)
        : Math.min(500, Math.round(Number(row.score || 0) * 2.5 + Number(row.accuracy_pct || 0) * 1.2));
      const candidate: LeaderboardEntry = {
        ...row,
        composite_xp: xpVal,
        is_composite_xp: isXp,
      };
      const existing = bestByDevice.get(uuid);
      if (!existing) {
        bestByDevice.set(uuid, candidate);
      } else {
        const prevIsXp = Boolean(existing.is_composite_xp);
        const prevXp = Number(existing.composite_xp || 0);
        if ((isXp && !prevIsXp) || (isXp === prevIsXp && xpVal > prevXp)) {
          bestByDevice.set(uuid, candidate);
        }
      }
    }
    finalRows = Array.from(bestByDevice.values()).sort((a, b) => {
      const ax = Number(a.composite_xp ?? a.score ?? 0);
      const bx = Number(b.composite_xp ?? b.score ?? 0);
      if (bx !== ax) return bx - ax;
      if (b.accuracy_pct !== a.accuracy_pct) return b.accuracy_pct - a.accuracy_pct;
      return (b.duration_sec || 0) - (a.duration_sec || 0);
    });
  }

  let myRank = -1;
  let myEntry: LeaderboardEntry | null = null;
  const entries = finalRows.map((row, idx) => {
    const rank = idx + 1;
    const isMe = row.device_uuid === myDeviceUuid;
    const mapped: LeaderboardEntry = { ...row, rank, isMe };
    if (isMe && myRank === -1) {
      myRank = rank;
      myEntry = mapped;
    }
    return mapped;
  });

  return { entries: entries.slice(0, 100), myRank, myEntry };
}

export function buildLocalLeaderboardSnapshot(
  scope: LeaderboardScope,
  districtFilter: string,
  eventId: string,
  studentName: string,
): LeaderboardSnapshot {
  const identity = getStudentIdentity(studentName);
  let raw: LeaderboardEntry[] = [];
  try {
    raw = JSON.parse(safeGet(KEY_CACHED_LB) || '[]') as LeaderboardEntry[];
  } catch {
    raw = [];
  }

  const ranked = rankLeaderboardEntries(raw, scope, districtFilter, eventId, identity.deviceUuid);
  return {
    source: 'offline_cache',
    firebaseConfigured: identity.firebaseConfigured,
    pendingQueueCount: 0,
    entries: ranked.entries,
    myRank: ranked.myRank,
    myEntry: ranked.myEntry,
    myDeviceUuid: identity.deviceUuid,
    myName: identity.studentName,
    myDistrict: identity.district,
  };
}

/**
 * Fetches lightweight Topper/District leaderboard summary directly from Master Firestore
 * (`topper_showcase` bounded to 25 rows — zero heavy daily logs on Master Firebase) merged
 * with local Study XP records.
 */
export async function fetchLeaderboardRemote(
  scope: LeaderboardScope,
  districtFilter: string,
  eventId: string,
  studentName: string,
): Promise<LeaderboardSnapshot> {
  const fallback = buildLocalLeaderboardSnapshot(scope, districtFilter, eventId, studentName);
  await ensureMasterFirebaseReady();
  if (!masterDb) {
    return fallback;
  }

  try {
    const { collection, getDocs, limit, query, where } = await import('firebase/firestore');
    const q = query(
      collection(masterDb, 'topper_showcase'),
      where('badgeUnlocked', '==', true),
      where('publicNotesConfig', '==', null),
      limit(50),
    );
    const snap = await getDocs(q);
    const remoteRows: LeaderboardEntry[] = snap.docs.map((d) => {
      const x = d.data() as Record<string, unknown>;
      const avg = Math.max(0, Math.min(100, Number(x.avgScore || 0)));
      const streak = Math.max(1, Number(x.streakDays || 1));
      const approxXp = Math.min(1400, Math.round(avg * 9 + streak * 15));
      return {
        id: `top_${d.id}`,
        rank: 0,
        device_uuid: d.id,
        student_name: String(x.name || 'AbhyasOS Topper'),
        district: String(x.district || 'Patna'),
        subject_id: 'all',
        mode_tag: `xp:0:0:0:${streak}`,
        score: approxXp,
        max_marks: 1400,
        accuracy_pct: avg,
        duration_sec: 0,
        created_at: new Date().toISOString(),
      };
    });

    const localRaw = JSON.parse(safeGet(KEY_CACHED_LB) || '[]') as LeaderboardEntry[];
    const merged = [...remoteRows, ...localRaw];
    const identity = getStudentIdentity(studentName);
    const ranked = rankLeaderboardEntries(merged, scope, districtFilter, eventId, identity.deviceUuid);
    return {
      source: 'firebase_live',
      firebaseConfigured: true,
      pendingQueueCount: 0,
      entries: ranked.entries,
      myRank: ranked.myRank,
      myEntry: ranked.myEntry,
      myDeviceUuid: identity.deviceUuid,
      myName: identity.studentName,
      myDistrict: identity.district,
    };
  } catch {
    return fallback;
  }
}

function loadLocalPublishedLiveEvent(): LiveMegaEvent | null {
  try {
    const raw = safeGet(KEY_LOCAL_LIVE_EVENT);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as LiveMegaEvent;
    if (!parsed || !parsed.is_active) return null;
    const endMs = Date.parse(parsed.ends_at || '');
    if (Number.isFinite(endMs) && endMs < Date.now()) {
      safeRemove(KEY_LOCAL_LIVE_EVENT);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function loadCachedCommunityState(): LiveCommunityState {
  const localPublished = loadLocalPublishedLiveEvent();
  try {
    const parsed = JSON.parse(safeGet(KEY_CACHED_COMMUNITY) || '{}') as Partial<LiveCommunityState>;
    const cachedEv = parsed.activeLiveEvent && parsed.activeLiveEvent.is_active ? parsed.activeLiveEvent : null;
    return {
      source: parsed.source || 'offline_cache',
      firebaseConfigured: isMasterFirebaseConfigured(),
      activeLiveEvent: cachedEv || localPublished,
      modularTests: Array.isArray(parsed.modularTests) ? parsed.modularTests.filter((t) => t && t.is_active) : [],
      broadcastNotice: parsed.broadcastNotice && parsed.broadcastNotice.is_active ? parsed.broadcastNotice : null,
    };
  } catch {
    return {
      source: 'offline_cache',
      firebaseConfigured: isMasterFirebaseConfigured(),
      activeLiveEvent: localPublished,
      modularTests: [],
      broadcastNotice: null,
    };
  }
}

export function saveCachedCommunityState(state: LiveCommunityState): void {
  safeSet(KEY_CACHED_COMMUNITY, JSON.stringify(state));
}

export async function fetchLiveCommunityStateRemote(): Promise<LiveCommunityState> {
  const cached = loadCachedCommunityState();
  await ensureMasterFirebaseReady();
  if (!masterDb || !masterAuth?.currentUser) {
    return cached;
  }
  const { doc, getDoc } = await import('firebase/firestore');
  let liveEvent = cached.activeLiveEvent;
  let broadcastNotice = cached.broadcastNotice;
  let anySuccess = false;

  try {
    const evSnap = await getDoc(doc(masterDb, 'community_config', 'active_live_event'));
    if (evSnap.exists()) {
      const d = evSnap.data() as LiveMegaEvent;
      liveEvent = d && d.is_active ? d : loadLocalPublishedLiveEvent();
      anySuccess = true;
    }
  } catch {
    // keep cached
  }

  try {
    const bcSnap = await getDoc(doc(masterDb, 'community_config', 'broadcast_notice'));
    if (bcSnap.exists()) {
      const b = bcSnap.data() as BroadcastNotice;
      broadcastNotice = b && b.is_active ? b : null;
      anySuccess = true;
    }
  } catch {
    // keep cached
  }

  const nextState: LiveCommunityState = {
    source: anySuccess ? 'firebase_live' : 'offline_cache',
    firebaseConfigured: true,
    activeLiveEvent: liveEvent,
    modularTests: cached.modularTests,
    broadcastNotice,
  };
  saveCachedCommunityState(nextState);
  return nextState;
}

function clampIsoString(value: string | undefined, fallbackIso: string): string {
  const raw = typeof value === 'string' ? value.trim() : '';
  if (!raw) return fallbackIso.slice(0, 64);
  const parsed = Date.parse(raw);
  return Number.isFinite(parsed) ? new Date(parsed).toISOString().slice(0, 64) : fallbackIso.slice(0, 64);
}

/**
 * Clamp and whitelist community_config fields to match `isValidCommunityConfig`
 * in firestore.rules (no extra keys, strict string lengths, valid numeric/date ranges).
 */
export function clampCommunityConfigPayload(
  input: Partial<LiveMegaEvent> & { message?: string; is_active: boolean },
  nowIso = new Date().toISOString(),
): Record<string, string | number | boolean> {
  const out: Record<string, string | number | boolean> = {
    is_active: Boolean(input.is_active),
  };
  if (typeof input.id === 'string' && input.id.trim()) out.id = input.id.trim().slice(0, 64);
  if (typeof input.title === 'string') out.title = input.title.trim().slice(0, 140);
  if (typeof input.message === 'string') out.message = input.message.trim().slice(0, 500);
  if (typeof input.subject_id === 'string') out.subject_id = input.subject_id.trim().slice(0, 32);
  if (typeof input.pattern === 'string') out.pattern = input.pattern.trim().slice(0, 32);
  if (typeof input.chapters_csv === 'string') out.chapters_csv = input.chapters_csv.trim().slice(0, 120);
  if (typeof input.duration_minutes === 'number' && Number.isFinite(input.duration_minutes)) {
    out.duration_minutes = Math.max(1, Math.min(300, Math.round(input.duration_minutes)));
  }
  if (input.starts_at !== undefined) out.starts_at = clampIsoString(input.starts_at, nowIso);
  if (input.ends_at !== undefined) out.ends_at = clampIsoString(input.ends_at, nowIso);
  out.updated_at = clampIsoString(input.updated_at, nowIso);
  return out;
}

export async function publishSectionLiveTestRemote(opts: {
  title: string;
  subjectId: string;
  chapterIds: number[];
  pattern?: string;
  durationMinutes?: number;
  windowMinutes?: number;
}): Promise<LiveMegaEvent> {
  const nowMs = Date.now();
  const nowIso = new Date(nowMs).toISOString();
  const winMins = Math.max(15, Math.min(240, opts.windowMinutes || 90));
  const payload: LiveMegaEvent = {
    id: `sec_${nowMs}`.slice(0, 64),
    title:
      (opts.title.trim() || `BSEB Live Section Test (${opts.subjectId.toUpperCase()})`).slice(0, 140),
    subject_id: opts.subjectId.trim().slice(0, 32),
    pattern: (opts.pattern || 'custom_35').trim().slice(0, 32),
    chapters_csv: opts.chapterIds.join(',').slice(0, 120),
    duration_minutes: Math.max(1, Math.min(300, Math.round(opts.durationMinutes || 35))),
    starts_at: nowIso.slice(0, 64),
    ends_at: new Date(nowMs + winMins * 60_000).toISOString().slice(0, 64),
    is_active: true,
    updated_at: nowIso.slice(0, 64),
  };

  safeSet(KEY_LOCAL_LIVE_EVENT, JSON.stringify(payload));
  const cur = loadCachedCommunityState();
  cur.activeLiveEvent = payload;
  saveCachedCommunityState(cur);

  const bridge = getBridge();
  if (bridge && typeof bridge.publishSectionLiveTest === 'function') {
    bridge.publishSectionLiveTest(JSON.stringify(payload));
  } else if (masterDb && masterAuth?.currentUser) {
    try {
      const { doc, serverTimestamp, setDoc } = await import('firebase/firestore');
      await setDoc(doc(masterDb, 'community_config', 'active_live_event'), {
        ...clampCommunityConfigPayload(payload, nowIso),
        updatedAt: serverTimestamp(),
      });
    } catch {
      // non-admin users still get local live section test popup
    }
  }
  broadcastCommunitySyncPing('section_live');
  return payload;
}

export async function closeActiveLiveEventRemote(): Promise<void> {
  safeRemove(KEY_LOCAL_LIVE_EVENT);
  const cur = loadCachedCommunityState();
  cur.activeLiveEvent = null;
  saveCachedCommunityState(cur);

  const bridge = getBridge();
  if (bridge && typeof bridge.closeActiveLiveTest === 'function') {
    bridge.closeActiveLiveTest();
  } else if (masterDb && masterAuth?.currentUser) {
    try {
      const { doc, serverTimestamp, setDoc } = await import('firebase/firestore');
      await setDoc(
        doc(masterDb, 'community_config', 'active_live_event'),
        { is_active: false, updatedAt: serverTimestamp() },
        { merge: true },
      );
    } catch {
      // ignore if non-admin
    }
  }
  broadcastCommunitySyncPing('section_close');
}

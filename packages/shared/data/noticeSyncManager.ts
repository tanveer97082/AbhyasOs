import {
  resolveActiveExamYear,
  type BsebOfficialNotice,
  type OfficialNoticeScope,
} from './examCalendarData';
import {
  isOfficialNoticeAutofetchEligible,
  normalizeProfileBoard,
  normalizeProfileClassLevel,
  normalizeProfileGoalCategory,
} from '../utils/profileBuilderShared';

export type NoticeCategoryFilter =
  | 'all'
  | 'exam_form'
  | 'admit_card'
  | 'sentup_practical'
  | 'model_datesheet';

export interface NoticeSyncResult {
  notices: BsebOfficialNotice[];
  newNoticeIds: string[];
  source: 'android_bridge' | 'live_remote' | 'bundled_verified' | 'local_cache';
  syncedAtIso: string;
}

const MIN_OFFICIAL_DATE = '2026-09-01';
const CACHED_NOTICES_STORAGE_KEY = 'bseb_2027_official_notices_cache_v2';
const REMOTE_OFFICIAL_FEED_URL =
  'https://raw.githubusercontent.com/tanveer97082/AbhyasOs/main/apps/web/public/notes_data/bseb_2027_notices.json';

const OFFICIAL_NOTICE_HOSTS = [
  // BSEB
  'biharboardonline.bihar.gov.in',
  'seniorsecondary.biharboardonline.com',
  'secondary.biharboardonline.com',
  'biharboardonline.com',
  'bihar.gov.in',
  // CBSE & NCERT
  'cbse.gov.in',
  'www.cbse.gov.in',
  'cbseacademic.nic.in',
  'cbseresults.nic.in',
  'ncert.nic.in',
  // Competition Exams (NTA, Navodaya, Sainik, HBCSE Olympiads, IISER, AMU, JMI, EMRS)
  'nta.ac.in',
  'exams.nta.ac.in',
  'neet.nta.nic.in',
  'jeemain.nta.nic.in',
  'jeemain.nta.ac.in',
  'jeeadv.ac.in',
  'navodaya.gov.in',
  'olympiads.hbcse.tifr.res.in',
  'iiseradmission.in',
  'sainikschool.ncog.gov.in',
  'amucontrollerexams.com',
  'jmicoe.in',
  'emrs.tribal.gov.in',
  'education.gov.in',
  'scholarships.gov.in',
  // NTA S3Waas CDN behind jeemain.nta.nic.in / neet.nta.nic.in portals (all JEE/NEET feed PDFs)
  'cdnbbsr.s3waas.gov.in',
  // Bihar BEPC e-LOTS textbook host (official_ebooks.json, e.g. urdubseb11 chapters)
  'bepclots.bihar.gov.in',
];

const ACTIVE_SESSION_YEAR = resolveActiveExamYear();
const BASE_RELEVANCE_TOKENS = [
  '2026',
  '2027',
  '2028',
  String(ACTIVE_SESSION_YEAR),
  `${ACTIVE_SESSION_YEAR - 2}-${String(ACTIVE_SESSION_YEAR).slice(-2)}`,
  `${ACTIVE_SESSION_YEAR - 2}–${String(ACTIVE_SESSION_YEAR).slice(-2)}`,
  '2025–27',
  '2025-27',
  '2026-27',
  '2026–27',
  'inter',
  'intermediate',
  'matric',
  'secondary',
  'cbse',
  'bseb',
  'ncert',
  'class 9',
  'class 10',
  'class 11',
  'class 12',
  'कक्षा 9',
  'कक्षा 10',
  'कक्षा 11',
  'कक्षा 12',
  'इंटर',
  'मैट्रिक',
  'neet',
  'jee',
  'iiser',
  'iat',
  'jnvst',
  'navodaya',
  'aissee',
  'sainik',
  'rms',
  'nmms',
  'nsejs',
  'ioqm',
  'olympiad',
  'simultala',
  'amu',
  'jmi',
  'emrs',
  'sent-up',
  'sentup',
  'सेंट-अप',
  'admit',
  'एडमिट',
  'प्रवेश-पत्र',
  'model',
  'मॉडल',
  'sample paper',
  'practical',
  'प्रैक्टिकल',
  'प्रायोगिक',
  'registration',
  'पंजीयन',
  'रजिस्ट्रेशन',
  'exam form',
  'परीक्षा फॉर्म',
  'परीक्षा आवेदन',
  'timetable',
  'date sheet',
  'datesheet',
  'कार्यक्रम',
  'circular',
  'परिपत्र',
];

const SPAM_EXCLUDE_TOKENS = [
  'rumor',
  'unofficial',
  'leaked',
  'viral paper',
  'coaching ad',
  'clickbait',
  '2024 result',
  '2025 result',
];

export function normalizeNoticeCategory(notice: BsebOfficialNotice): Exclude<NoticeCategoryFilter, 'all'> {
  const explicit = (notice.categoryKey || '').toLowerCase().trim();
  if (
    explicit === 'exam_form' ||
    explicit === 'admit_card' ||
    explicit === 'sentup_practical' ||
    explicit === 'model_datesheet'
  ) {
    return explicit;
  }
  const hay = `${notice.category || ''} ${notice.titleEn || ''} ${notice.titleHi || ''}`.toLowerCase();
  if (hay.includes('admit') || hay.includes('एडमिट') || hay.includes('प्रवेश')) return 'admit_card';
  if (
    hay.includes('sent-up') ||
    hay.includes('sentup') ||
    hay.includes('सेंट-अप') ||
    hay.includes('practical') ||
    hay.includes('प्रैक्टिकल') ||
    hay.includes('प्रायोगिक')
  ) {
    return 'sentup_practical';
  }
  if (
    hay.includes('model') ||
    hay.includes('मॉडल') ||
    hay.includes('sample') ||
    hay.includes('timetable') ||
    hay.includes('date sheet') ||
    hay.includes('datesheet') ||
    hay.includes('कार्यक्रम')
  ) {
    return 'model_datesheet';
  }
  return 'exam_form';
}

export function isOfficialBsebUrl(rawUrl: string): boolean {
  const clean = String(rawUrl || '').trim();
  if (!clean) return false;
  try {
    const parsed = new URL(clean);
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    return OFFICIAL_NOTICE_HOSTS.some((allowed) => host === allowed || host.endsWith(`.${allowed}`));
  } catch {
    return false;
  }
}

export function inferNoticeScope(raw: Partial<BsebOfficialNotice>): OfficialNoticeScope {
  const explicit = String(raw.scope || '').trim().toLowerCase();
  if (
    explicit === 'bseb' ||
    explicit === 'cbse' ||
    explicit === 'competitive' ||
    explicit === 'under10_entrance' ||
    explicit === 'all'
  ) {
    return explicit;
  }
  const hay = `${raw.officialSource || ''} ${raw.url || ''} ${raw.titleEn || ''} ${raw.titleHi || ''}`.toLowerCase();
  if (hay.includes('cbse')) return 'cbse';
  if (
    hay.includes('nta') ||
    hay.includes('neet') ||
    hay.includes('jee') ||
    hay.includes('iiser')
  ) {
    return 'competitive';
  }
  if (
    hay.includes('navodaya') ||
    hay.includes('jnvst') ||
    hay.includes('aissee') ||
    hay.includes('sainik') ||
    hay.includes('nmms') ||
    hay.includes('ioqm') ||
    hay.includes('nsejs') ||
    hay.includes('olympiad')
  ) {
    return 'under10_entrance';
  }
  return 'bseb';
}

export function isOfficialBseb2027Notice(raw: Partial<BsebOfficialNotice> | null | undefined): raw is BsebOfficialNotice {
  if (!raw || typeof raw !== 'object') return false;
  const dateStr = String(raw.issuedDate || (raw as { date?: string }).date || '').trim().slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr) || dateStr < MIN_OFFICIAL_DATE) return false;

  const titleEn = String(raw.titleEn || '').trim();
  const titleHi = String(raw.titleHi || '').trim();
  if (!titleEn && !titleHi) return false;

  const url = String(raw.url || '').trim();
  if (url && !isOfficialBsebUrl(url)) return false;

  const combined = `${titleEn} ${titleHi} ${raw.summaryEn || ''} ${raw.summaryHi || ''} ${raw.category || ''}`.toLowerCase();
  if (SPAM_EXCLUDE_TOKENS.some((bad) => combined.includes(bad))) return false;
  if (!BASE_RELEVANCE_TOKENS.some((tok) => combined.includes(tok))) return false;

  return true;
}

function normalizeRawNotice(raw: Record<string, unknown>, idx: number): BsebOfficialNotice | null {
  const issuedDate = String(raw.issuedDate || raw.date || '').trim().slice(0, 10);
  const titleEn = String(raw.titleEn || raw.title || '').trim();
  const titleHi = String(raw.titleHi || titleEn).trim();
  const summaryEn = String(raw.summaryEn || raw.summary || '').trim();
  const summaryHi = String(raw.summaryHi || summaryEn).trim();
  const url = String(raw.url || 'https://biharboardonline.bihar.gov.in/').trim();
  const pdfUrl = String(raw.pdfUrl || url).trim();
  const circularNo = String(raw.circularNo || raw.prNumber || `NOTICE/${idx + 1}`).trim();
  const id = String(raw.id || `notice-${issuedDate}-${circularNo.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`).trim();

  const scope = inferNoticeScope({
    scope: typeof raw.scope === 'string' ? (raw.scope as OfficialNoticeScope) : undefined,
    officialSource: String(raw.officialSource || ''),
    url,
    titleEn,
    titleHi,
  });

  const classes = Array.isArray(raw.classes) ? raw.classes.map(String) : undefined;
  const trackIds = Array.isArray(raw.trackIds) ? raw.trackIds.map(String) : undefined;

  const candidate: BsebOfficialNotice = {
    id,
    issuedDate,
    categoryKey: typeof raw.categoryKey === 'string' ? raw.categoryKey : undefined,
    category: String(raw.category || raw.tag || 'Official Circular').trim(),
    circularNo,
    officialSource: String(raw.officialSource || 'biharboardonline.bihar.gov.in').trim(),
    scope,
    classes,
    trackIds,
    titleHi: titleHi || titleEn,
    titleEn: titleEn || titleHi,
    summaryHi: summaryHi || summaryEn,
    summaryEn: summaryEn || summaryHi,
    url: isOfficialBsebUrl(url) ? url : 'https://biharboardonline.bihar.gov.in/',
    pdfUrl: isOfficialBsebUrl(pdfUrl) ? pdfUrl : 'https://biharboardonline.bihar.gov.in/',
  };
  if (!isOfficialBseb2027Notice(candidate)) return null;
  candidate.categoryKey = normalizeNoticeCategory(candidate);
  return candidate;
}

export function parseAndFilterOfficialNotices(payload: unknown): BsebOfficialNotice[] {
  let rawArr: unknown[] = [];
  if (Array.isArray(payload)) {
    rawArr = payload;
  } else if (payload && typeof payload === 'object' && Array.isArray((payload as { notices?: unknown[] }).notices)) {
    rawArr = (payload as { notices: unknown[] }).notices;
  }

  const dedup = new Map<string, BsebOfficialNotice>();
  const seenCirculars = new Set<string>();
  const seenTitles = new Set<string>();

  rawArr.forEach((entry, idx) => {
    if (!entry || typeof entry !== 'object') return;
    const norm = normalizeRawNotice(entry as Record<string, unknown>, idx);
    if (!norm) return;
    const idKey = norm.id.toLowerCase();
    const circKey = norm.circularNo.toLowerCase();
    const titleKey = (norm.titleEn || norm.titleHi).toLowerCase().replace(/\s+/g, ' ').slice(0, 76);
    if (dedup.has(idKey) || (circKey && seenCirculars.has(circKey)) || (titleKey && seenTitles.has(titleKey))) {
      return;
    }
    dedup.set(idKey, norm);
    if (circKey) seenCirculars.add(circKey);
    if (titleKey) seenTitles.add(titleKey);
  });

  return Array.from(dedup.values()).sort((a, b) => b.issuedDate.localeCompare(a.issuedDate));
}

export function filterNoticesForStudentProfile(
  notices: BsebOfficialNotice[],
  profile: {
    classLevel?: unknown;
    board?: unknown;
    goalCategory?: unknown;
    targetTrackId?: unknown;
  },
): BsebOfficialNotice[] {
  if (!isOfficialNoticeAutofetchEligible(profile)) return [];
  const cls = normalizeProfileClassLevel(profile.classLevel);
  const board = normalizeProfileBoard(profile.board);
  const goal = normalizeProfileGoalCategory(profile.goalCategory);
  const tid = String(profile.targetTrackId || '').trim();

  return notices.filter((n) => {
    const scope = inferNoticeScope(n);
    if (scope === 'all') return true;
    if (Array.isArray(n.trackIds) && n.trackIds.length > 0 && tid && n.trackIds.includes(tid)) {
      return true;
    }
    if (goal === 'competitive') {
      if (scope === 'competitive') return true;
      if (Array.isArray(n.classes) && n.classes.includes(cls)) {
        return scope === (board === 'CBSE' ? 'cbse' : 'bseb');
      }
      return false;
    }
    if (goal === 'entrance') {
      if (scope === 'under10_entrance') return true;
      if (Array.isArray(n.classes) && n.classes.includes(cls) && (cls === '9' || cls === '10')) {
        return scope === (board === 'CBSE' ? 'cbse' : 'bseb');
      }
      return false;
    }
    // School Board profile (Class 9-12)
    if (board === 'CBSE' && scope === 'cbse') {
      return !n.classes || n.classes.length === 0 || n.classes.includes(cls);
    }
    if (board === 'BSEB' && scope === 'bseb') {
      return !n.classes || n.classes.length === 0 || n.classes.includes(cls);
    }
    if ((board === 'ICSE' || board === 'State Board') && (scope === 'cbse' || scope === 'bseb')) {
      return !n.classes || n.classes.length === 0 || n.classes.includes(cls);
    }
    return false;
  });
}

export class NoticeSyncManager {
  private bgTimer: number | null = null;
  private syncing = false;
  private inFlightSync: Promise<NoticeSyncResult> | null = null;

  loadCachedNotices(): BsebOfficialNotice[] {
    try {
      const raw = localStorage.getItem(CACHED_NOTICES_STORAGE_KEY);
      if (!raw) return [];
      return parseAndFilterOfficialNotices(JSON.parse(raw));
    } catch {
      return [];
    }
  }

  private saveCachedNotices(notices: BsebOfficialNotice[]): void {
    try {
      localStorage.setItem(CACHED_NOTICES_STORAGE_KEY, JSON.stringify(notices));
    } catch {
      // ignore storage quota errors
    }
  }

  async syncNotices(options?: {
    forceRemote?: boolean;
    nativeFetcher?: () => string | Promise<string>;
    eligibilityProfile?: {
      classLevel?: unknown;
      board?: unknown;
      goalCategory?: unknown;
      targetTrackId?: unknown;
    };
  }): Promise<NoticeSyncResult> {
    if (options?.eligibilityProfile && !isOfficialNoticeAutofetchEligible(options.eligibilityProfile)) {
      return {
        notices: [],
        newNoticeIds: [],
        source: 'local_cache',
        syncedAtIso: new Date().toISOString(),
      };
    }
    if (!options?.forceRemote && this.inFlightSync) {
      return this.inFlightSync;
    }
    const run = this.performSyncNotices(options);
    if (!options?.forceRemote) {
      this.inFlightSync = run;
      void run.finally(() => {
        if (this.inFlightSync === run) this.inFlightSync = null;
      });
    }
    return run;
  }

  private async performSyncNotices(options?: {
    forceRemote?: boolean;
    nativeFetcher?: () => string | Promise<string>;
  }): Promise<NoticeSyncResult> {
    const prevIds = new Set(this.loadCachedNotices().map((n) => n.id));
    const merged: BsebOfficialNotice[] = [];
    let primarySource: NoticeSyncResult['source'] = 'local_cache';

    // 1. CORS-free Native AndroidBridge HTTP sync (checks official BSEB/CBSE/Exam portals + verified feed)
    if (options?.nativeFetcher) {
      try {
        const raw = await options.nativeFetcher();
        if (raw) {
          const parsed = parseAndFilterOfficialNotices(JSON.parse(raw));
          if (parsed.length > 0) {
            merged.push(...parsed);
            primarySource = 'android_bridge';
          }
        }
      } catch {
        // fallback cleanly to bundled/remote JSON
      }
    }

    // 2. Local bundled verified archive (public/notes_data/bseb_2027_notices.json)
    try {
      const ctrl = new AbortController();
      const timeoutId = window.setTimeout(() => ctrl.abort(), 5000);
      const resp = await fetch(`./notes_data/bseb_2027_notices.json${options?.forceRemote ? `?ts=${Date.now()}` : ''}`, {
        cache: options?.forceRemote ? 'no-store' : 'default',
        signal: ctrl.signal,
      }).finally(() => window.clearTimeout(timeoutId));
      if (resp.ok) {
        const json = await resp.json();
        const parsed = parseAndFilterOfficialNotices(json);
        if (parsed.length > 0) {
          merged.push(...parsed);
          if (primarySource === 'local_cache') primarySource = 'bundled_verified';
        }
      }
    } catch {
      // ignore offline error
    }

    // 3. Live official repository feed sync (when in Web browser or force refresh)
    if (!options?.nativeFetcher && (options?.forceRemote || merged.length === 0)) {
      try {
        const ctrl = new AbortController();
        const timeoutId = window.setTimeout(() => ctrl.abort(), 5000);
        const resp = await fetch(`${REMOTE_OFFICIAL_FEED_URL}?ts=${Date.now()}`, {
          cache: 'no-store',
          signal: ctrl.signal,
        });
        window.clearTimeout(timeoutId);
        if (resp.ok) {
          const json = await resp.json();
          const parsed = parseAndFilterOfficialNotices(json);
          if (parsed.length > 0) {
            merged.push(...parsed);
            primarySource = 'live_remote';
          }
        }
      } catch {
        // offline fallback handled below
      }
    }

    // 4. Merge with existing offline cache & strictly deduplicate + filter >= 2026-09-01
    merged.push(...this.loadCachedNotices());
    const finalList = parseAndFilterOfficialNotices(merged);
    if (finalList.length > 0) {
      this.saveCachedNotices(finalList);
    }

    const newNoticeIds = prevIds.size > 0 ? finalList.filter((n) => !prevIds.has(n.id)).map((n) => n.id) : [];

    return {
      notices: finalList,
      newNoticeIds,
      source: primarySource,
      syncedAtIso: new Date().toISOString(),
    };
  }

  startBackgroundPolling(
    intervalMs: number,
    onUpdate: (_res: NoticeSyncResult) => void,
    nativeFetcher?: () => string | Promise<string>,
    canPoll?: () => boolean,
  ): void {
    this.stopBackgroundPolling();
    if (canPoll && !canPoll()) return;
    this.bgTimer = window.setInterval(async () => {
      if (this.syncing || document.visibilityState === 'hidden') return;
      if (canPoll && !canPoll()) return;
      this.syncing = true;
      try {
        const res = await this.syncNotices({ forceRemote: true, nativeFetcher });
        if (res.notices.length > 0) onUpdate(res);
      } finally {
        this.syncing = false;
      }
    }, Math.max(60_000, intervalMs));
  }

  stopBackgroundPolling(): void {
    if (this.bgTimer !== null) {
      window.clearInterval(this.bgTimer);
      this.bgTimer = null;
    }
  }
}

export const noticeSyncManager = new NoticeSyncManager();

import { resolveActiveExamYear, type BsebOfficialNotice } from './examCalendarData';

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
  'https://raw.githubusercontent.com/tanveer97082/AbhyasOs/main/public/notes_data/bseb_2027_notices.json';

const OFFICIAL_BSEB_HOSTS = [
  'biharboardonline.bihar.gov.in',
  'seniorsecondary.biharboardonline.com',
  'secondary.biharboardonline.com',
  'biharboardonline.com',
  'bsebbihar.com',
  'x.com/officialbseb',
  'twitter.com/officialbseb',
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
  'inter',
  'intermediate',
  'class 12',
  'इंटर',
  'कक्षा 12',
  'sent-up',
  'sentup',
  'सेंट-अप',
  'admit',
  'एडमिट',
  'प्रवेश-पत्र',
  'model',
  'मॉडल',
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
  'कार्यक्रम',
];

const SPAM_EXCLUDE_TOKENS = [
  'rumor',
  'unofficial',
  'leaked',
  'viral paper',
  'coaching ad',
  'clickbait',
  'matric 2025',
  '2024 result',
  '2025 result',
  '2026 result',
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
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return false;
    const hostPath = `${parsed.hostname.toLowerCase()}${parsed.pathname.toLowerCase()}`;
    return OFFICIAL_BSEB_HOSTS.some((allowed) => hostPath === allowed || hostPath.startsWith(`${allowed}/`) || parsed.hostname.toLowerCase().endsWith(`.${allowed}`));
  } catch {
    return false;
  }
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
  const circularNo = String(raw.circularNo || raw.prNumber || `BSEB-2027/${idx + 1}`).trim();
  const id = String(raw.id || `bseb-${issuedDate}-${circularNo.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`).trim();

  const candidate: BsebOfficialNotice = {
    id,
    issuedDate,
    categoryKey: typeof raw.categoryKey === 'string' ? raw.categoryKey : undefined,
    category: String(raw.category || raw.tag || 'Official Circular').trim(),
    circularNo,
    officialSource: String(raw.officialSource || 'biharboardonline.bihar.gov.in').trim(),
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
    nativeFetcher?: () => string;
  }): Promise<NoticeSyncResult> {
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
    nativeFetcher?: () => string;
  }): Promise<NoticeSyncResult> {
    const prevIds = new Set(this.loadCachedNotices().map((n) => n.id));
    const merged: BsebOfficialNotice[] = [];
    let primarySource: NoticeSyncResult['source'] = 'local_cache';

    // 1. CORS-free Native AndroidBridge HTTP sync (checks official BSEB portals + verified feed)
    if (options?.nativeFetcher) {
      try {
        const raw = options.nativeFetcher();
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
      const resp = await fetch(`./notes_data/bseb_2027_notices.json${options?.forceRemote ? `?ts=${Date.now()}` : ''}`, {
        cache: options?.forceRemote ? 'no-store' : 'default',
      });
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

  startBackgroundPolling(intervalMs: number, onUpdate: (res: NoticeSyncResult) => void, nativeFetcher?: () => string): void {
    this.stopBackgroundPolling();
    this.bgTimer = window.setInterval(async () => {
      if (this.syncing || document.visibilityState === 'hidden') return;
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

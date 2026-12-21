export interface PrefetchSubjectEntry {
  id?: string;
  i?: string;
  chapters?: Array<{ file?: string; f?: string }>;
  chapterSummaries?: Array<{ file?: string; f?: string }>;
  c?: Array<{ file?: string; f?: string }>;
}

export interface PrefetchModelPaperEntry {
  id?: string;
  subjectId?: string;
}

export interface OtaManifestFileEntry {
  path?: string;
  size?: number;
}

export interface BundleCatalogFileEntry {
  path?: string;
  bytes?: number;
  size?: number;
}

export interface BundleCatalogLike {
  bundles?: Array<{ files?: BundleCatalogFileEntry[] }>;
}

export interface ContentPrefetchPlan {
  files: string[];
  totalFiles: number;
  estimatedBytes: number;
  knownSizeCount: number;
}

export function normalizePrefetchPath(raw: string): string {
  return String(raw || '')
    .trim()
    .replace(/^\.\//, '')
    .replace(/^notes_data\//, '')
    .replace(/^\/+/, '');
}

function buildOtaSizeMap(
  otaManifest:
    | OtaManifestFileEntry[]
    | { files?: OtaManifestFileEntry[] }
    | BundleCatalogLike
    | Record<string, { size?: number }>
    | null
    | undefined,
): Map<string, number> {
  const sizes = new Map<string, number>();
  if (!otaManifest) return sizes;
  const bundles = (otaManifest as BundleCatalogLike).bundles;
  if (Array.isArray(bundles)) {
    for (const bundle of bundles) {
      for (const item of bundle?.files || []) {
        if (!item || typeof item.path !== 'string') continue;
        const norm = normalizePrefetchPath(item.path);
        const sz = Number(item.bytes || item.size || 0);
        if (norm && sz > 0) sizes.set(norm, sz);
      }
    }
    return sizes;
  }
  const list = Array.isArray(otaManifest)
    ? otaManifest
    : Array.isArray((otaManifest as { files?: OtaManifestFileEntry[] }).files)
      ? (otaManifest as { files: OtaManifestFileEntry[] }).files
      : null;
  if (list) {
    for (const item of list) {
      if (!item || typeof item.path !== 'string') continue;
      const norm = normalizePrefetchPath(item.path);
      const sz = Number(item.size || 0);
      if (norm && sz > 0) sizes.set(norm, sz);
    }
    return sizes;
  }
  for (const [k, v] of Object.entries(otaManifest)) {
    if (!v || typeof v !== 'object') continue;
    const norm = normalizePrefetchPath(k);
    const sz = Number((v as { size?: number }).size || 0);
    if (norm && sz > 0) sizes.set(norm, sz);
  }
  return sizes;
}

/**
 * Builds a de-duplicated list of heavy content JSON paths for the enabled subjects
 * and estimates total download bytes using bundle-catalog sizes when available.
 */
export function buildContentPrefetchPlan(params: {
  subjectsIndex: PrefetchSubjectEntry[] | null | undefined;
  enabledSubjectIds?: Iterable<string> | null;
  otaManifest?:
    | OtaManifestFileEntry[]
    | { files?: OtaManifestFileEntry[] }
    | BundleCatalogLike
    | Record<string, { size?: number }>
    | null;
  modelPapersIndex?: PrefetchModelPaperEntry[] | null;
}): ContentPrefetchPlan {
  const seen = new Set<string>();
  const files: string[] = [];
  const pushFile = (raw: string) => {
    const norm = normalizePrefetchPath(raw);
    if (!norm || seen.has(norm)) return;
    seen.add(norm);
    files.push(norm);
  };

  const enabledSet = new Set<string>();
  if (params.enabledSubjectIds) {
    for (const id of params.enabledSubjectIds) {
      const clean = String(id || '').trim().toLowerCase();
      if (clean) enabledSet.add(clean);
    }
  }
  const filterByEnabled = enabledSet.size > 0;

  pushFile('topic_taxonomy.json');
  pushFile('model_papers/index.json');

  if (Array.isArray(params.modelPapersIndex)) {
    for (const mp of params.modelPapersIndex) {
      const mpId = String(mp?.id || '').trim();
      const subId = String(mp?.subjectId || '').trim().toLowerCase();
      if (!mpId) continue;
      if (filterByEnabled && subId && !enabledSet.has(subId)) continue;
      pushFile(`model_papers/${mpId}.json`);
    }
  }

  const subjects = Array.isArray(params.subjectsIndex) ? params.subjectsIndex : [];
  for (const sub of subjects) {
    const sid = String(sub?.id || sub?.i || '').trim();
    if (!sid) continue;
    if (filterByEnabled && !enabledSet.has(sid.toLowerCase())) continue;

    pushFile(`practice_bank/${sid}.json`);
    const chapters = Array.isArray(sub.c)
      ? sub.c
      : Array.isArray(sub.chapterSummaries)
        ? sub.chapterSummaries
        : Array.isArray(sub.chapters)
          ? sub.chapters
          : [];
    for (const ch of chapters) {
      const chFile = String(ch?.f || ch?.file || '').trim();
      if (chFile) pushFile(chFile);
    }
  }

  const sizeMap = buildOtaSizeMap(params.otaManifest);
  let estimatedBytes = 0;
  let knownSizeCount = 0;
  for (const f of files) {
    const sz = sizeMap.get(f) || 0;
    if (sz > 0) {
      estimatedBytes += sz;
      knownSizeCount += 1;
    }
  }

  return {
    files,
    totalFiles: files.length,
    estimatedBytes,
    knownSizeCount,
  };
}

export function formatBytesCompact(bytes: number): string {
  const b = Math.max(0, Number(bytes || 0));
  if (b >= 1024 * 1024) return `${(b / (1024 * 1024)).toFixed(1)} MB`;
  if (b >= 1024) return `${Math.round(b / 1024)} KB`;
  return `${b} B`;
}

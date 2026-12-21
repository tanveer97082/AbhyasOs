import {
  getChapterNcertTopics,
  getFlatNcertSubTopics,
  matchExactNcertSubTopic,
  type ChapterLikeForTopics,
  type NcertTopic,
  type TopicTaxonomyMap,
} from '../data/topicTaxonomyTools';

export interface TopicInferenceDeps {
  chapterDisplayTitle?: (_chapter: ChapterLikeForTopics, _useEn: boolean) => string;
  sanitizeMathText?: (_raw: string, _inline?: boolean) => string;
}

export interface TopicListOptions {
  /** Prefix NCERT sub-topic / topic labels with their code (e.g. `1.2 Title`). Default: true. */
  includeCode?: boolean;
  /** Sanitize, strip leading numbers, and truncate headings to 64 chars (web behaviour). Default: false. */
  sanitizeHeadings?: boolean;
  /** Optional pre-resolved NCERT topics (e.g. from portal cache). */
  ncertTopicsOverride?: NcertTopic[];
}

export interface InferTopicContext {
  topicTaxonomy: TopicTaxonomyMap | null | undefined;
  subjectId: string;
  fallbackIdx?: number;
  ncertTopicsOverride?: NcertTopic[];
}

export interface InferTopicOptions extends TopicListOptions {
  /** Fallback string when neither topics nor chapter title exist. */
  emptyFallback?: string;
}

function defaultChapterDisplayTitle(chapter: ChapterLikeForTopics | null | undefined, useEn: boolean): string {
  if (!chapter) return '';
  return (useEn ? chapter.titleEnglish || chapter.titleHindi : chapter.titleHindi) || '';
}

function formatSubTopicLabel(code: string, display: string, includeCode: boolean): string {
  const cleanDisplay = String(display || '').trim();
  if (!includeCode || !code) return cleanDisplay;
  if (cleanDisplay.startsWith(`${code} `) || cleanDisplay === code) return cleanDisplay;
  return `${code} ${cleanDisplay}`.trim();
}

/**
 * Resolves the ordered list of topic labels for a chapter from NCERT taxonomy,
 * key-point headings, or chapter title fallback.
 */
export function getChapterTopicListShared(
  chapter: ChapterLikeForTopics | null | undefined,
  useEn: boolean,
  topicTaxonomy: TopicTaxonomyMap | null | undefined,
  subjectId: string,
  deps: TopicInferenceDeps = {},
  options: TopicListOptions = {},
): string[] {
  if (!chapter) return [];
  const includeCode = options.includeCode !== false;
  const sanitizeHeadings = Boolean(options.sanitizeHeadings);
  const effectiveChapter: ChapterLikeForTopics =
    options.ncertTopicsOverride && options.ncertTopicsOverride.length > 0 && !chapter.ncertTopics?.length
      ? { ...chapter, ncertTopics: options.ncertTopicsOverride }
      : chapter;

  const flatSubs = getFlatNcertSubTopics(topicTaxonomy, subjectId, effectiveChapter.id, useEn, effectiveChapter);
  if (flatSubs.length > 0) {
    return flatSubs.map((st) => {
      const display = useEn ? st.titleEn : st.titleHi || st.titleEn;
      return includeCode ? st.label.trim() : String(display || '').trim();
    });
  }

  const seen = new Set<string>();
  const out: string[] = [];
  const pushTopic = (raw?: string) => {
    const rawStr = String(raw || '');
    if (sanitizeHeadings) {
      const cleanBase = deps.sanitizeMathText ? deps.sanitizeMathText(rawStr, false) : rawStr;
      const clean = cleanBase.replace(/^\d+[\.)]\s*/, '').trim();
      if (!clean || clean.length < 3) return;
      const short = clean.length > 64 ? `${clean.slice(0, 61)}…` : clean;
      const key = short.toLowerCase();
      if (seen.has(key)) return;
      seen.add(key);
      out.push(short);
      return;
    }
    const clean = rawStr.trim();
    if (!clean) return;
    const key = clean.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    out.push(clean);
  };

  const ncertTopics = getChapterNcertTopics(topicTaxonomy, subjectId, effectiveChapter.id, effectiveChapter);
  if (ncertTopics.length > 0) {
    ncertTopics.forEach((t) => {
      const display = useEn ? t.titleEn : t.titleHi || t.titleEn;
      pushTopic(formatSubTopicLabel(t.code, display, includeCode));
    });
    if (out.length > 0) return out;
  }

  const groups =
    useEn && Array.isArray(effectiveChapter.keyPointGroupsEn) && effectiveChapter.keyPointGroupsEn.length
      ? effectiveChapter.keyPointGroupsEn
      : effectiveChapter.keyPointGroups || [];
  groups.forEach((g) => pushTopic(g?.heading));

  if (out.length === 0) {
    const fallbackTitle = deps.chapterDisplayTitle
      ? deps.chapterDisplayTitle(effectiveChapter, useEn)
      : defaultChapterDisplayTitle(effectiveChapter, useEn);
    pushTopic(fallbackTitle);
  }
  return out;
}

/**
 * Infers the best-matching topic label for a question/flashcard text within a chapter.
 */
export function inferTopicForTextShared(
  chapter: ChapterLikeForTopics | null | undefined,
  text: string,
  useEn: boolean,
  ctx: InferTopicContext,
  deps: TopicInferenceDeps = {},
  options: InferTopicOptions = {},
): string {
  const includeCode = options.includeCode !== false;
  const fallbackIdx = typeof ctx.fallbackIdx === 'number' ? ctx.fallbackIdx : 0;
  const effectiveChapter: ChapterLikeForTopics | null | undefined =
    chapter && ctx.ncertTopicsOverride && ctx.ncertTopicsOverride.length > 0 && !chapter.ncertTopics?.length
      ? { ...chapter, ncertTopics: ctx.ncertTopicsOverride }
      : chapter;

  if (effectiveChapter) {
    const matched = matchExactNcertSubTopic(
      ctx.topicTaxonomy,
      ctx.subjectId,
      effectiveChapter.id,
      text,
      useEn,
      effectiveChapter,
    );
    if (matched) {
      const display = useEn ? matched.titleEn : matched.titleHi || matched.titleEn;
      return includeCode ? matched.label.trim() : String(display || '').trim();
    }
  }

  const topics = getChapterTopicListShared(effectiveChapter, useEn, ctx.topicTaxonomy, ctx.subjectId, deps, {
    ...options,
    ncertTopicsOverride: ctx.ncertTopicsOverride,
  });
  if (!topics.length) {
    const fallbackTitle = effectiveChapter
      ? (deps.chapterDisplayTitle
          ? deps.chapterDisplayTitle(effectiveChapter, useEn)
          : defaultChapterDisplayTitle(effectiveChapter, useEn))
      : '';
    return fallbackTitle || options.emptyFallback || '';
  }
  return topics[fallbackIdx % topics.length];
}

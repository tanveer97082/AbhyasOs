export interface NcertSubTopic {
  id: string;
  code: string;
  titleEn: string;
  titleHi: string;
}

export interface NcertTopic {
  id: string;
  code: string;
  titleEn: string;
  titleHi: string;
  subTopics?: NcertSubTopic[];
}

/**
 * Topic taxonomy keyed by subject id, then chapter id (string), then topics.
 *
 * Shape is class-aware and exam-aware: subject ids may be plain legacy keys
 * (biology, physics, … — Class 12 NCERT, kept as backward-compatible fallback),
 * class-12 CBSE keys (biologycb12, physicscb12, …) or competitive keys
 * (neet_jee_biology, …). Class 6-11 and full competitive depth ship via R2
 * (Phase 3); until then `getChapterNcertTopics` falls back to keyPointGroups
 * for subjects/chapters without taxonomy entries.
 */
export type TopicTaxonomyMap = Record<string, Record<string, NcertTopic[]>>;

export interface ChapterLikeForTopics {
  id: number;
  titleHindi?: string;
  titleEnglish?: string;
  ncertTopics?: NcertTopic[];
  keyPointGroups?: Array<{ heading: string; points: string[] }>;
  keyPointGroupsEn?: Array<{ heading: string; points: string[] }>;
}

export interface UnitLikeForCounts {
  id: string;
  chapterIds: number[];
}

export interface SelectedTopicBadge {
  id: string;
  kind: 'topic' | 'subtopic';
  code: string;
  label: string;
  chapterId: number;
}

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'with', 'from', 'into', 'that', 'this', 'their', 'about',
  'between', 'based', 'basic', 'part', 'unit', 'chapter', 'ncert', 'bseb', 'class',
  'एवं', 'और', 'के', 'का', 'की', 'में', 'पर', 'से', 'को', 'द्वारा', 'एक', 'तथा', 'व',
]);

export function getChapterNcertTopics(
  taxonomy: TopicTaxonomyMap | null | undefined,
  subjectId: string,
  chapterId: number,
  chapterObj?: ChapterLikeForTopics | null,
): NcertTopic[] {
  if (chapterObj && Array.isArray(chapterObj.ncertTopics) && chapterObj.ncertTopics.length > 0) {
    return chapterObj.ncertTopics;
  }
  const fromMap = taxonomy?.[subjectId]?.[String(chapterId)];
  if (Array.isArray(fromMap) && fromMap.length > 0) {
    return fromMap;
  }
  if (chapterObj) {
    const groups = chapterObj.keyPointGroupsEn?.length
      ? chapterObj.keyPointGroupsEn
      : chapterObj.keyPointGroups || [];
    if (groups.length > 0) {
      return groups.slice(0, 6).map((g, idx) => ({
        id: `${subjectId}-${chapterId}-t${idx + 1}`,
        code: `${chapterId}.${idx + 1}`,
        titleEn: g.heading,
        titleHi: chapterObj.keyPointGroups?.[idx]?.heading || g.heading,
        subTopics: [],
      }));
    }
  }
  return [];
}

function tokenizeTopicText(raw: string): string[] {
  return String(raw || '')
    .toLowerCase()
    .replace(/[()[\]{}.,;:!?—–\-/'"+=<>•·|]/g, ' ')
    .split(/\s+/)
    .map((w) => w.trim())
    .filter((w) => w.length >= 3 && !STOP_WORDS.has(w));
}

export interface ChapterTopicKeywordBucket {
  chapterId: number;
  topicIds: Set<string>;
  subTopicIds: Set<string>;
  keywords: string[];
  phrases: string[];
}

export function buildSelectedTopicBuckets(
  taxonomy: TopicTaxonomyMap | null | undefined,
  subjectId: string,
  selectedTopicIds: Iterable<string>,
  selectedSubTopicIds: Iterable<string>,
): Map<number, ChapterTopicKeywordBucket> {
  const topicSet = new Set(selectedTopicIds);
  const subSet = new Set(selectedSubTopicIds);
  const buckets = new Map<number, ChapterTopicKeywordBucket>();
  if (topicSet.size === 0 && subSet.size === 0) return buckets;

  const subMap = taxonomy?.[subjectId] || {};
  Object.entries(subMap).forEach(([chKey, topics]) => {
    const chId = Number(chKey);
    const kws = new Set<string>();
    const phrases: string[] = [];
    const matchedTopicIds = new Set<string>();
    const matchedSubTopicIds = new Set<string>();

    (topics || []).forEach((t) => {
      const topicSelected = topicSet.has(t.id);
      const subs = t.subTopics || [];
      const selectedSubs = subs.filter((s) => subSet.has(s.id));

      if (selectedSubs.length > 0) {
        if (subs.length > 0 && selectedSubs.length === subs.length) {
          matchedTopicIds.add(t.id);
        }
        selectedSubs.forEach((s) => {
          matchedSubTopicIds.add(s.id);
          if (s.titleEn) phrases.push(s.titleEn.toLowerCase());
          if (s.titleHi) phrases.push(s.titleHi.toLowerCase());
          tokenizeTopicText(`${s.titleEn} ${s.titleHi}`).forEach((w) => kws.add(w));
        });
        tokenizeTopicText(`${t.titleEn} ${t.titleHi}`).forEach((w) => kws.add(w));
      } else if (topicSelected) {
        matchedTopicIds.add(t.id);
        if (t.titleEn) phrases.push(t.titleEn.toLowerCase());
        if (t.titleHi) phrases.push(t.titleHi.toLowerCase());
        tokenizeTopicText(`${t.titleEn} ${t.titleHi}`).forEach((w) => kws.add(w));
        subs.forEach((s) => {
          matchedSubTopicIds.add(s.id);
          tokenizeTopicText(`${s.titleEn} ${s.titleHi}`).forEach((w) => kws.add(w));
        });
      }
    });

    if (matchedTopicIds.size > 0 || matchedSubTopicIds.size > 0 || kws.size > 0 || phrases.length > 0) {
      buckets.set(chId, {
        chapterId: chId,
        topicIds: matchedTopicIds,
        subTopicIds: matchedSubTopicIds,
        keywords: Array.from(kws),
        phrases,
      });
    }
  });

  return buckets;
}

export function scoreTextForChapterTopics(
  text: string,
  chapterId: number | undefined,
  buckets: Map<number, ChapterTopicKeywordBucket>,
  itemTopicId?: string,
  itemSubTopicId?: string,
): number {
  if (buckets.size === 0) return 1;

  const targetBuckets: ChapterTopicKeywordBucket[] = [];
  if (chapterId !== undefined && buckets.has(chapterId)) {
    targetBuckets.push(buckets.get(chapterId)!);
  } else if (chapterId === undefined) {
    buckets.forEach((b) => targetBuckets.push(b));
  } else {
    // Chapter has no topic restriction selected (full chapter selected)
    return 1;
  }

  // Exact taxonomy ID matching takes strict precedence over fuzzy keyword matching
  const cleanSubId = String(itemSubTopicId || '').trim();
  const cleanTopId = String(itemTopicId || '').trim();
  if (cleanSubId || cleanTopId) {
    for (const b of targetBuckets) {
      if (cleanSubId && b.subTopicIds.has(cleanSubId)) return 200;
      if (cleanTopId && b.topicIds.has(cleanTopId)) return 150;
    }
    // Item is explicitly tagged with a different sub-topic/topic in this chapter -> strictly exclude
    if (chapterId !== undefined) return 0;
  }

  const hay = String(text || '').toLowerCase();
  if (!hay) return 0;

  let best = 0;
  for (const b of targetBuckets) {
    let score = 0;
    for (const ph of b.phrases) {
      if (ph.length >= 4 && hay.includes(ph)) score += 6;
    }
    for (const kw of b.keywords) {
      if (hay.includes(kw)) score += kw.length >= 6 ? 2 : 1;
    }
    if (score > best) best = score;
  }
  return best;
}

function readItemTaxonomyIds(item: unknown): { topicId?: string; subTopicId?: string } {
  if (!item || typeof item !== 'object') return {};
  const rec = item as Record<string, unknown>;
  return {
    topicId: typeof rec.topicId === 'string' ? rec.topicId : undefined,
    subTopicId: typeof rec.subTopicId === 'string' ? rec.subTopicId : undefined,
  };
}

export function filterItemsByTopicScope<T>(
  items: T[],
  getText: (_item: T) => string,
  getChapterId: (_item: T) => number | undefined,
  taxonomy: TopicTaxonomyMap | null | undefined,
  subjectId: string,
  selectedTopicIds: Iterable<string>,
  selectedSubTopicIds: Iterable<string>,
  minFallback = 0,
): T[] {
  const buckets = buildSelectedTopicBuckets(taxonomy, subjectId, selectedTopicIds, selectedSubTopicIds);
  if (buckets.size === 0) return items;

  const scored = items.map((item, idx) => {
    const ids = readItemTaxonomyIds(item);
    return {
      item,
      idx,
      score: scoreTextForChapterTopics(getText(item), getChapterId(item), buckets, ids.topicId, ids.subTopicId),
    };
  });

  const matched = scored.filter((s) => s.score > 0).sort((a, b) => b.score - a.score || a.idx - b.idx);
  if (matched.length > 0 && matched.length >= minFallback) {
    return matched.map((m) => m.item);
  }
  if (matched.length > 0 && minFallback > 0) {
    const rest = scored.filter((s) => s.score === 0).slice(0, Math.max(0, minFallback - matched.length));
    return [...matched, ...rest].map((m) => m.item);
  }
  return minFallback > 0 ? items.slice(0, minFallback) : items;
}

export function prioritizeItemsByTopicScope<T>(
  items: T[],
  getText: (_item: T) => string,
  getChapterId: (_item: T) => number | undefined,
  taxonomy: TopicTaxonomyMap | null | undefined,
  subjectId: string,
  selectedTopicIds: Iterable<string>,
  selectedSubTopicIds: Iterable<string>,
): { matched: T[]; others: T[] } {
  const buckets = buildSelectedTopicBuckets(taxonomy, subjectId, selectedTopicIds, selectedSubTopicIds);
  if (buckets.size === 0) return { matched: items, others: [] };

  const matchedScored: Array<{ item: T; score: number }> = [];
  const others: T[] = [];

  items.forEach((item) => {
    const ids = readItemTaxonomyIds(item);
    const score = scoreTextForChapterTopics(getText(item), getChapterId(item), buckets, ids.topicId, ids.subTopicId);
    if (score > 0) matchedScored.push({ item, score });
    else others.push(item);
  });

  matchedScored.sort((a, b) => b.score - a.score);
  return {
    matched: matchedScored.map((m) => m.item),
    others,
  };
}

export interface HierarchyDraftSelection {
  selectedChapterIds: number[];
  selectedTopicIds: string[];
  selectedSubTopicIds: string[];
}

export interface NodeCheckState {
  checked: boolean;
  indeterminate: boolean;
  selectedCount: number;
  totalCount: number;
}

export interface TreeSelectionStateMap {
  units: Map<string, NodeCheckState>;
  chapters: Map<number, NodeCheckState>;
  topics: Map<string, NodeCheckState>;
  subTopics: Set<string>;
}

/**
 * Materializes full-chapter selections into explicit topic & sub-topic IDs for UI editing
 * so expanding any checked Unit/Chapter shows every child checkbox accurately checked.
 */
export function expandHierarchyDraftSelection(
  taxonomy: TopicTaxonomyMap | null | undefined,
  subjectId: string,
  chapterIds: Iterable<number>,
  topicIds: Iterable<string>,
  subTopicIds: Iterable<string>,
): HierarchyDraftSelection {
  const chSet = new Set<number>(Array.from(chapterIds).map(Number).filter((n) => n > 0));
  const tSet = new Set<string>(topicIds);
  const sSet = new Set<string>(subTopicIds);

  // Ensure any selected topic/sub-topic includes its parent chapter
  const subMap = taxonomy?.[subjectId] || {};
  Object.entries(subMap).forEach(([chKey, topics]) => {
    const cid = Number(chKey);
    const chTopics = topics || [];
    const hasExplicitChild = chTopics.some(
      (t) => tSet.has(t.id) || (t.subTopics || []).some((st) => sSet.has(st.id)),
    );
    if (hasExplicitChild) {
      chSet.add(cid);
      // Expand any fully-checked parent topic to include its sub-topics
      chTopics.forEach((t) => {
        const subs = t.subTopics || [];
        if (subs.length > 0) {
          const pickedSubs = subs.filter((st) => sSet.has(st.id)).length;
          if (tSet.has(t.id) && pickedSubs === 0) {
            subs.forEach((st) => sSet.add(st.id));
          } else if (pickedSubs === subs.length) {
            tSet.add(t.id);
          } else if (pickedSubs > 0) {
            tSet.delete(t.id);
          }
        }
      });
    } else if (chSet.has(cid)) {
      // Chapter selected with no specific children => materialize all topics & sub-topics
      chTopics.forEach((t) => {
        tSet.add(t.id);
        (t.subTopics || []).forEach((st) => sSet.add(st.id));
      });
    }
  });

  return {
    selectedChapterIds: Array.from(chSet).sort((a, b) => a - b),
    selectedTopicIds: Array.from(tSet),
    selectedSubTopicIds: Array.from(sSet),
  };
}

/**
 * Computes checked + indeterminate state for every Unit, Chapter, Topic, and Sub-Topic.
 */
export function computeTreeSelectionStates(
  taxonomy: TopicTaxonomyMap | null | undefined,
  subjectId: string,
  units: UnitLikeForCounts[],
  selectedChapterIds: Iterable<number>,
  selectedTopicIds: Iterable<string>,
  selectedSubTopicIds: Iterable<string>,
): TreeSelectionStateMap {
  const chSet = new Set<number>(selectedChapterIds);
  const tSet = new Set<string>(selectedTopicIds);
  const sSet = new Set<string>(selectedSubTopicIds);

  const unitStates = new Map<string, NodeCheckState>();
  const chapterStates = new Map<number, NodeCheckState>();
  const topicStates = new Map<string, NodeCheckState>();

  const allChapterIds = new Set<number>();
  units.forEach((u) => u.chapterIds.forEach((cid) => allChapterIds.add(cid)));
  chSet.forEach((cid) => allChapterIds.add(cid));

  allChapterIds.forEach((cid) => {
    const chTopics = getChapterNcertTopics(taxonomy, subjectId, cid);
    if (chTopics.length === 0) {
      const isCh = chSet.has(cid);
      chapterStates.set(cid, { checked: isCh, indeterminate: false, selectedCount: isCh ? 1 : 0, totalCount: 1 });
      return;
    }

    const hasExplicitChildInCh = chTopics.some(
      (t) => tSet.has(t.id) || (t.subTopics || []).some((st) => sSet.has(st.id)),
    );
    const fullChapterFallback = chSet.has(cid) && !hasExplicitChildInCh;

    let chSelLeaves = 0;
    let chTotalLeaves = 0;

    chTopics.forEach((t) => {
      const subs = t.subTopics || [];
      if (subs.length > 0) {
        const pickedSubs = fullChapterFallback
          ? subs.length
          : subs.filter((st) => sSet.has(st.id) || (tSet.has(t.id) && !subs.some((x) => sSet.has(x.id)))).length;
        const checked = pickedSubs === subs.length;
        const indeterminate = pickedSubs > 0 && pickedSubs < subs.length;
        topicStates.set(t.id, { checked, indeterminate, selectedCount: pickedSubs, totalCount: subs.length });
        chSelLeaves += pickedSubs;
        chTotalLeaves += subs.length;
      } else {
        const checked = fullChapterFallback || tSet.has(t.id);
        topicStates.set(t.id, { checked, indeterminate: false, selectedCount: checked ? 1 : 0, totalCount: 1 });
        chSelLeaves += checked ? 1 : 0;
        chTotalLeaves += 1;
      }
    });

    const chChecked = chTotalLeaves > 0 && chSelLeaves === chTotalLeaves;
    const chIndeterminate = chSelLeaves > 0 && chSelLeaves < chTotalLeaves;
    chapterStates.set(cid, {
      checked: chChecked,
      indeterminate: chIndeterminate,
      selectedCount: chSelLeaves,
      totalCount: chTotalLeaves,
    });
  });

  units.forEach((u) => {
    const cids = u.chapterIds || [];
    let fullCount = 0;
    let anyActive = false;
    cids.forEach((cid) => {
      const st = chapterStates.get(cid);
      if (st?.checked) {
        fullCount++;
        anyActive = true;
      } else if (st?.indeterminate) {
        anyActive = true;
      }
    });
    const checked = cids.length > 0 && fullCount === cids.length;
    const indeterminate = anyActive && !checked;
    unitStates.set(u.id, {
      checked,
      indeterminate,
      selectedCount: fullCount,
      totalCount: cids.length,
    });
  });

  return {
    units: unitStates,
    chapters: chapterStates,
    topics: topicStates,
    subTopics: sSet,
  };
}

/**
 * Bidirectional parent-child toggle for Unit, Chapter, Topic, or Sub-Topic.
 */
export function toggleHierarchyNodeSelection(
  taxonomy: TopicTaxonomyMap | null | undefined,
  subjectId: string,
  units: UnitLikeForCounts[],
  current: HierarchyDraftSelection,
  action:
    | { kind: 'unit'; unitId: string; checked: boolean }
    | { kind: 'chapter'; chapterId: number; checked: boolean }
    | { kind: 'topic'; chapterId: number; topicId: string; checked: boolean }
    | { kind: 'subtopic'; chapterId: number; topicId: string; subTopicId: string; checked: boolean },
): HierarchyDraftSelection {
  const expanded = expandHierarchyDraftSelection(
    taxonomy,
    subjectId,
    current.selectedChapterIds,
    current.selectedTopicIds,
    current.selectedSubTopicIds,
  );
  const chSet = new Set<number>(expanded.selectedChapterIds);
  const tSet = new Set<string>(expanded.selectedTopicIds);
  const sSet = new Set<string>(expanded.selectedSubTopicIds);

  const setChapterAll = (cid: number, on: boolean) => {
    const chTopics = getChapterNcertTopics(taxonomy, subjectId, cid);
    if (on) {
      chSet.add(cid);
      chTopics.forEach((t) => {
        tSet.add(t.id);
        (t.subTopics || []).forEach((st) => sSet.add(st.id));
      });
    } else {
      chSet.delete(cid);
      chTopics.forEach((t) => {
        tSet.delete(t.id);
        (t.subTopics || []).forEach((st) => sSet.delete(st.id));
      });
    }
  };

  const syncChapterParent = (cid: number) => {
    const chTopics = getChapterNcertTopics(taxonomy, subjectId, cid);
    const anySelected = chTopics.some(
      (t) => tSet.has(t.id) || (t.subTopics || []).some((st) => sSet.has(st.id)),
    );
    if (anySelected) chSet.add(cid);
    else chSet.delete(cid);
  };

  if (action.kind === 'unit') {
    const unit = units.find((u) => u.id === action.unitId);
    if (unit) {
      unit.chapterIds.forEach((cid) => setChapterAll(cid, action.checked));
    }
  } else if (action.kind === 'chapter') {
    setChapterAll(action.chapterId, action.checked);
  } else if (action.kind === 'topic') {
    const chTopics = getChapterNcertTopics(taxonomy, subjectId, action.chapterId);
    const topicObj = chTopics.find((t) => t.id === action.topicId);
    if (action.checked) {
      tSet.add(action.topicId);
      (topicObj?.subTopics || []).forEach((st) => sSet.add(st.id));
    } else {
      tSet.delete(action.topicId);
      (topicObj?.subTopics || []).forEach((st) => sSet.delete(st.id));
    }
    syncChapterParent(action.chapterId);
  } else if (action.kind === 'subtopic') {
    const chTopics = getChapterNcertTopics(taxonomy, subjectId, action.chapterId);
    const topicObj = chTopics.find((t) => t.id === action.topicId);
    const subs = topicObj?.subTopics || [];
    if (action.checked) {
      sSet.add(action.subTopicId);
      if (subs.length > 0 && subs.every((st) => sSet.has(st.id))) {
        tSet.add(action.topicId);
      }
    } else {
      sSet.delete(action.subTopicId);
      tSet.delete(action.topicId);
    }
    syncChapterParent(action.chapterId);
  }

  return {
    selectedChapterIds: Array.from(chSet).sort((a, b) => a - b),
    selectedTopicIds: Array.from(tSet),
    selectedSubTopicIds: Array.from(sSet),
  };
}

/**
 * Compacts draft selection when clicking Apply:
 * chapters where 100% of topics/sub-topics are selected omit redundant topic/sub-topic filters
 * so full chapters pass 100% of items while partially-selected chapters filter strictly to chosen topics/sub-topics.
 */
export function compactHierarchySelectionForApply(
  taxonomy: TopicTaxonomyMap | null | undefined,
  subjectId: string,
  draft: HierarchyDraftSelection,
): HierarchyDraftSelection {
  const expanded = expandHierarchyDraftSelection(
    taxonomy,
    subjectId,
    draft.selectedChapterIds,
    draft.selectedTopicIds,
    draft.selectedSubTopicIds,
  );
  const chSet = new Set<number>(expanded.selectedChapterIds);
  const tSet = new Set<string>(expanded.selectedTopicIds);
  const sSet = new Set<string>(expanded.selectedSubTopicIds);

  const outTopics = new Set<string>();
  const outSubTopics = new Set<string>();

  chSet.forEach((cid) => {
    const chTopics = getChapterNcertTopics(taxonomy, subjectId, cid);
    if (chTopics.length === 0) return;

    let selLeaves = 0;
    let totalLeaves = 0;
    chTopics.forEach((t) => {
      const subs = t.subTopics || [];
      if (subs.length > 0) {
        totalLeaves += subs.length;
        selLeaves += subs.filter((st) => sSet.has(st.id)).length;
      } else {
        totalLeaves += 1;
        selLeaves += tSet.has(t.id) ? 1 : 0;
      }
    });

    // If chapter is only partially selected, emit its exact topic/sub-topic restrictions
    if (selLeaves > 0 && selLeaves < totalLeaves) {
      chTopics.forEach((t) => {
        const subs = t.subTopics || [];
        if (subs.length > 0) {
          const pickedSubs = subs.filter((st) => sSet.has(st.id));
          if (pickedSubs.length === subs.length) {
            outTopics.add(t.id);
            pickedSubs.forEach((st) => outSubTopics.add(st.id));
          } else {
            pickedSubs.forEach((st) => outSubTopics.add(st.id));
          }
        } else if (tSet.has(t.id)) {
          outTopics.add(t.id);
        }
      });
    }
  });

  return {
    selectedChapterIds: Array.from(chSet).sort((a, b) => a - b),
    selectedTopicIds: Array.from(outTopics),
    selectedSubTopicIds: Array.from(outSubTopics),
  };
}

export function getSelectedTopicBadges(
  taxonomy: TopicTaxonomyMap | null | undefined,
  subjectId: string,
  selectedTopicIds: Iterable<string>,
  selectedSubTopicIds: Iterable<string>,
  useEn: boolean,
): SelectedTopicBadge[] {
  const topicSet = new Set(selectedTopicIds);
  const subSet = new Set(selectedSubTopicIds);
  if (topicSet.size === 0 && subSet.size === 0) return [];

  const subMap = taxonomy?.[subjectId] || {};
  const badges: SelectedTopicBadge[] = [];

  Object.entries(subMap)
    .sort((a, b) => Number(a[0]) - Number(b[0]))
    .forEach(([chKey, topics]) => {
      const chId = Number(chKey);
      (topics || []).forEach((t) => {
        const subs = t.subTopics || [];
        const pickedSubs = subs.filter((s) => subSet.has(s.id));
        if (pickedSubs.length > 0 && pickedSubs.length < subs.length) {
          pickedSubs.forEach((s) => {
            badges.push({
              id: s.id,
              kind: 'subtopic',
              code: s.code,
              label: `${s.code} ${useEn ? s.titleEn : s.titleHi || s.titleEn}`,
              chapterId: chId,
            });
          });
        } else if (topicSet.has(t.id) || (subs.length > 0 && pickedSubs.length === subs.length)) {
          badges.push({
            id: t.id,
            kind: 'topic',
            code: t.code,
            label: `${t.code} ${useEn ? t.titleEn : t.titleHi || t.titleEn}`,
            chapterId: chId,
          });
        }
      });
    });

  return badges;
}

export function countSelectedHierarchy(
  units: UnitLikeForCounts[],
  selectedChapterIds: Iterable<number>,
  selectedTopicIds: Iterable<string>,
  selectedSubTopicIds: Iterable<string>,
): { unitsCount: number; chaptersCount: number; topicsCount: number; subTopicsCount: number } {
  const chSet = new Set(selectedChapterIds);
  const tSet = new Set(selectedTopicIds);
  const sSet = new Set(selectedSubTopicIds);
  let unitsCount = 0;
  units.forEach((u) => {
    if (u.chapterIds.some((cid) => chSet.has(cid))) unitsCount++;
  });
  return {
    unitsCount,
    chaptersCount: chSet.size,
    topicsCount: tSet.size,
    subTopicsCount: sSet.size,
  };
}

export interface ResolvedNcertSubTopic {
  id: string;
  code: string;
  parentCode: string;
  titleEn: string;
  titleHi: string;
  label: string;
  chapterId: number;
  subjectId: string;
}

/**
 * Returns every official NCERT Sub-Topic (falling back to numbered parent Topics
 * if a topic has no nested subTopics) for a chapter, strictly ordered by NCERT code.
 */
export function getFlatNcertSubTopics(
  taxonomy: TopicTaxonomyMap | null | undefined,
  subjectId: string,
  chapterId: number,
  useEn: boolean,
  chapterObj?: ChapterLikeForTopics | null,
): ResolvedNcertSubTopic[] {
  const topics = getChapterNcertTopics(taxonomy, subjectId, chapterId, chapterObj);
  const out: ResolvedNcertSubTopic[] = [];
  topics.forEach((t) => {
    const subs = Array.isArray(t.subTopics) ? t.subTopics : [];
    if (subs.length > 0) {
      subs.forEach((st) => {
        const display = useEn ? st.titleEn : st.titleHi || st.titleEn;
        out.push({
          id: st.id,
          code: st.code,
          parentCode: t.code,
          titleEn: st.titleEn,
          titleHi: st.titleHi,
          label: `${st.code} ${display}`,
          chapterId,
          subjectId,
        });
      });
    } else {
      const display = useEn ? t.titleEn : t.titleHi || t.titleEn;
      out.push({
        id: t.id,
        code: t.code,
        parentCode: t.code,
        titleEn: t.titleEn,
        titleHi: t.titleHi,
        label: `${t.code} ${display}`,
        chapterId,
        subjectId,
      });
    }
  });
  return out;
}

/**
 * Matches any MCQ, 2M, or 5M question (or flashcard/note text) to its exact official
 * NCERT Sub-Topic within the given subject & chapter.
 */
export function matchExactNcertSubTopic(
  taxonomy: TopicTaxonomyMap | null | undefined,
  subjectId: string,
  chapterId: number,
  questionText: string,
  useEn: boolean,
  chapterObj?: ChapterLikeForTopics | null,
): ResolvedNcertSubTopic | null {
  const candidates = getFlatNcertSubTopics(taxonomy, subjectId, chapterId, useEn, chapterObj);
  if (candidates.length === 0) return null;

  const hay = String(questionText || '').toLowerCase();
  if (!hay.trim()) return candidates[0];

  const parentTopics = getChapterNcertTopics(taxonomy, subjectId, chapterId, chapterObj);
  const parentTextByCode = new Map<string, string>();
  parentTopics.forEach((t) => parentTextByCode.set(t.code, `${t.titleEn} ${t.titleHi}`.toLowerCase()));

  let best = candidates[0];
  let bestScore = -1;

  for (const cand of candidates) {
    let score = 0;
    const subTokens = tokenizeTopicText(`${cand.titleEn} ${cand.titleHi}`);
    const parentTokens = tokenizeTopicText(parentTextByCode.get(cand.parentCode) || '');
    for (const w of subTokens) {
      if (hay.includes(w)) score += w.length >= 6 ? 4 : 2;
    }
    for (const pw of parentTokens) {
      if (hay.includes(pw)) score += 1;
    }
    if (score > bestScore) {
      bestScore = score;
      best = cand;
    }
  }
  return best;
}


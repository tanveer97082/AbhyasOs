// Tests tab rendering extracted from src/main.ts (bundle split Phase 2,
// docs/BUNDLE-SPLIT-PLAN.md). The function body is moved verbatim; every
// shell dependency arrives through TestsTabDeps. The live CBT exam chain
// (fullscreen/palette/submit/analytics) stays in main.ts on purpose: it is
// the most critical runtime path and only runs during an active exam.
import { computeTreeSelectionStates, countSelectedHierarchy, getSelectedTopicBadges, prioritizeItemsByTopicScope } from '@shared/data/topicTaxonomyTools';
import type { McqItem } from '@shared/types/appTypes';
import { getBoardBlueprint } from '@shared/utils/bsebBlueprint';
import { esc, escMath } from '@shared/utils/mathSanitizer';
import { isUrduSubjectId } from '@shared/utils/subjectScopeShared';
import type { AppState, TestsTabShellFns } from '../main';

export type TestsTabState = Pick<
  AppState,
  | 'activeTest'
  | 'analytics'
  | 'communityState'
  | 'practiceExtraBank'
  | 'savedQuestions'
  | 'settings'
  | 'subjectCache'
  | 'subjectsIndex'
  | 'targetActiveLayer'
  | 'targetBlend'
  | 'targetDailyGoal'
  | 'targetLayerMode'
  | 'testBuilderFormat'
  | 'testBuilderGrading'
  | 'testBuilderPreset'
  | 'testBuilderTimer'
  | 'testHubExpandedUnits'
  | 'testHubPanel'
  | 'testHubScopeOpen'
  | 'testHubSelectedChapters'
  | 'testHubSelectedSubTopicIds'
  | 'testHubSelectedTopicIds'
  | 'testHubSubTab'
  | 'testHubSubjectId'
  | 'topicTaxonomy'
>;

export interface TestsTabDeps extends TestsTabShellFns {
  state: TestsTabState;
}

export function renderTestsTabHtml(deps: TestsTabDeps): string {
  const { formatLiveWindowRemaining, formatSubjectDisplayName, getPracticeSetsCatalog, getSeenTimestamp, getSubjectChapterProgress, getVisibleSubjects, isFeatureActive, isLiveHistoryEntry, isSubjectEnabled, loadSystemLiveEventsArchive, renderExamDayChecklistCardHtml, renderFeatureRestrictedCardHtml, renderLiveCbtHtml, state, ui, uiCount, useEnglishFor } = deps;
  if (!isFeatureActive('practice_tests')) {
    return renderFeatureRestrictedCardHtml('practice_tests');
  }
  if (state.activeTest) return renderLiveCbtHtml(state.activeTest);

  const subs = getVisibleSubjects();
  const catalog = getPracticeSetsCatalog();

  // LEVEL 1: SUBJECT-FIRST LANDING (Mirroring Notes Hierarchy — Zero top dropdowns!)
  if (!state.testHubSubjectId || !isSubjectEnabled(state.testHubSubjectId)) {
    const savedTotal = state.savedQuestions.filter((q) => isSubjectEnabled(q.subjectId)).length;
    const completedHistory = state.analytics.history || [];
    const avgHistScore = completedHistory.length
      ? Math.round(completedHistory.reduce((acc, h) => acc + (h.percentage || 0), 0) / completedHistory.length)
      : 0;
    const verifiedCount = completedHistory.filter((h) => (h.focusSwitches || 0) === 0 && !h.autoSubmittedByProctor).length;
    const activeLiveEv = state.communityState.activeLiveEvent?.is_active ? state.communityState.activeLiveEvent : null;
    const liveAttempts = completedHistory.filter((h) => isLiveHistoryEntry(h));
    const archivedSystemLiveEvents = loadSystemLiveEventsArchive();
    const attemptedEventIds = new Set(liveAttempts.map((h) => h.eventId).filter(Boolean));
    const unattemptedPastLiveEvents = archivedSystemLiveEvents.filter(
      (ev) => ev.eventId !== activeLiveEv?.id && !attemptedEventIds.has(ev.eventId),
    );
    const totalLiveRecordsCount = liveAttempts.length + unattemptedPastLiveEvents.length + (activeLiveEv ? 1 : 0);

    const liveHistorySectionHtml = `
      <section class="live-hist-card" aria-label="${ui('Live Test History', 'लाइव टेस्ट इतिहास')}">
        <div class="live-hist-head">
          <div class="live-hist-head-left">
            <span class="live-hist-dot ${activeLiveEv ? 'pulsing' : ''}" aria-hidden="true"></span>
            <div style="min-width:0;">
              <div class="live-hist-title">${ui('Live Test History', 'लाइव टेस्ट इतिहास')}</div>
              <div class="live-hist-sub">
                ${
                  activeLiveEv
                    ? ui('1 Live Test running right now', '1 लाइव टेस्ट अभी चालू है')
                    : liveAttempts.length > 0
                      ? `${liveAttempts.length} ${ui('Completed', 'पूर्ण')}${unattemptedPastLiveEvents.length > 0 ? ` · ${unattemptedPastLiveEvents.length} ${ui('Past System Live', 'पिछले सिस्टम लाइव')}` : ''}`
                      : ui('Track every live test run in the system & your scores', 'सिस्टम में चले सभी लाइव टेस्ट व अपने स्कोर यहाँ देखें')
                }
              </div>
            </div>
          </div>
          <div class="live-hist-head-actions">
            ${
              liveAttempts.length > 0
                ? `<button type="button" class="btn btn-sm" id="btnTestsViewAllLiveHistory">${ui('All Live', 'सभी लाइव')} (${liveAttempts.length})</button>`
                : ''
            }
          ${
            isFeatureActive('live_mega_test')
              ? `<button type="button" class="btn btn-primary btn-sm" id="${activeLiveEv ? 'btnTestsJoinLiveNow' : 'btnTestsStartLiveQuick'}">
                  ${activeLiveEv ? `🚀 ${ui('Join Live', 'जॉइन करें')}` : `🚀 ${ui('Start Live', 'लाइव शुरू')}`}
                </button>`
              : `<span class="fb-tag-pill">🔒 ${ui('Live Tests Off', 'लाइव टेस्ट बंद')}</span>`
          }
          </div>
        </div>

        ${
          activeLiveEv
            ? (() => {
                const rem = formatLiveWindowRemaining(activeLiveEv.ends_at);
                const subObj = state.subjectsIndex.find((s) => s.id === activeLiveEv.subject_id);
                const subLbl = subObj ? formatSubjectDisplayName(subObj) : (activeLiveEv.subject_id || 'Science').toUpperCase();
                return `
                  <div class="live-hist-row is-active">
                    <div class="live-hist-row-main">
                      <div class="live-hist-row-top">
                        <span class="live-hist-pill live">🔴 ${ui('LIVE NOW', 'अभी लाइव')}</span>
                        ${rem ? `<span class="live-hist-pill meta">⏱ ${esc(rem)} ${ui('left', 'शेष')}</span>` : ''}
                      </div>
                      <div class="live-hist-row-title">${esc(activeLiveEv.title)}</div>
                      <div class="live-hist-row-meta">${esc(subLbl)} · ${activeLiveEv.duration_minutes} ${ui('min', 'मिनट')}</div>
                    </div>
                    <div class="live-hist-row-actions">
                      <button type="button" class="btn btn-sm" id="btnTestsLiveSyllabus">📋 ${ui('Syllabus', 'सिलेबस')}</button>
                      <button type="button" class="btn btn-primary btn-sm" id="btnTestsJoinLiveRow">▶ ${ui('Join', 'शुरू')}</button>
                    </div>
                  </div>
                `;
              })()
            : ''
        }

        ${
          liveAttempts.length > 0 || unattemptedPastLiveEvents.length > 0
            ? `<div class="live-hist-list">
                ${liveAttempts
                  .slice(0, 4)
                  .map((h) => {
                    const earned = h.totalEarned ?? (h.mcqEarned || 0) + (h.subjEarned || 0);
                    const maxM = h.totalMax ?? (h.mcqMax || 0) + (h.subjMax || 0);
                    const dateStr = h.timestampIso
                      ? new Date(h.timestampIso).toLocaleString(state.settings.studyMedium === 'en' ? 'en-IN' : 'hi-IN', {
                          day: '2-digit',
                          month: 'short',
                          hour: '2-digit',
                          minute: '2-digit',
                        })
                      : h.date || '';
                    const subObj = state.subjectsIndex.find((s) => s.id === h.subjectId);
                    const subLbl = subObj ? formatSubjectDisplayName(subObj) : h.subjectHindi || h.subjectId;
                    const verified = (h.focusSwitches || 0) === 0 && !h.autoSubmittedByProctor;
                    const scoreTier = (h.percentage || 0) >= 75 ? 'good' : (h.percentage || 0) >= 45 ? 'mid' : 'low';
                    return `
                      <div class="live-hist-row">
                        <div class="live-hist-row-main">
                          <div class="live-hist-row-top">
                            <span class="live-hist-pill done">✓ ${ui('Completed', 'पूर्ण')}</span>
                            <span class="live-hist-score ${scoreTier}">${earned}/${maxM} · ${h.percentage}%</span>
                            ${verified ? `<span class="live-hist-pill verified">🔒 ${ui('Verified', 'सत्यापित')}</span>` : ''}
                          </div>
                          <div class="live-hist-row-title">${esc(h.title)}</div>
                          <div class="live-hist-row-meta">${esc(subLbl)} · ${esc(dateStr)}${h.accuracyPct != null ? ` · ${h.accuracyPct}% ${ui('Acc', 'सटीकता')}` : ''}</div>
                        </div>
                        <div class="live-hist-row-actions">
                          <button type="button" class="btn btn-sm" data-live-hist-review="${esc(h.id)}">📖 ${ui('Review', 'समीक्षा')}</button>
                          <button type="button" class="btn btn-sm" data-live-hist-rank="${esc(h.eventId || '')}" title="${ui('Live Leaderboard', 'लाइव रैंक')}">🏆</button>
                        </div>
                      </div>
                    `;
                  })
                  .join('')}
                ${unattemptedPastLiveEvents
                  .slice(0, Math.max(0, 4 - Math.min(liveAttempts.length, 4)))
                  .map((ev) => {
                    const subObj = state.subjectsIndex.find((s) => s.id === ev.subjectId);
                    const subLbl = subObj ? formatSubjectDisplayName(subObj) : ev.subjectId.toUpperCase();
                    const whenStr = ev.startedAtIso
                      ? new Date(ev.startedAtIso).toLocaleDateString(state.settings.studyMedium === 'en' ? 'en-IN' : 'hi-IN', {
                          day: '2-digit',
                          month: 'short',
                        })
                      : '';
                    return `
                      <div class="live-hist-row is-ended">
                        <div class="live-hist-row-main">
                          <div class="live-hist-row-top">
                            <span class="live-hist-pill ended">${ui('Ended', 'समाप्त')}</span>
                            <span class="live-hist-pill meta">${ev.durationMinutes} ${ui('min', 'मिनट')}</span>
                          </div>
                          <div class="live-hist-row-title">${esc(ev.title)}</div>
                          <div class="live-hist-row-meta">${esc(subLbl)}${whenStr ? ` · ${esc(whenStr)}` : ''} · ${ui('Not attempted', 'अटेम्प्ट नहीं किया')}</div>
                        </div>
                        <div class="live-hist-row-actions">
                          <button type="button" class="btn btn-sm" data-live-hist-rank="${esc(ev.eventId)}" title="${ui('Event Leaderboard', 'इवेंट रैंक')}">🏆 ${ui('Rank', 'रैंक')}</button>
                        </div>
                      </div>
                    `;
                  })
                  .join('')}
              </div>`
            : totalLiveRecordsCount === 0
              ? `<div class="live-hist-empty">${ui('No live tests recorded yet. Any live test you run or join will automatically appear here with score, accuracy & rank.', 'अभी कोई लाइव टेस्ट रिकॉर्ड नहीं है। सिस्टम में चलने वाला हर लाइव टेस्ट अपने स्कोर व रैंक के साथ यहाँ दिखेगा।')}</div>`
              : ''
        }
      </section>
    `;

    return `
      <div class="portal-wrap">
        <div class="subhdr-sticky">
          <div class="subhdr-title-wrap">
            <div class="subhdr-title">📝 ${ui('Live Test & 2027 Exam Sets', 'लाइव टेस्ट व 2027 परीक्षा सेट')}</div>
            <div class="subhdr-sub">${ui('Select a Subject to start', 'शुरू करने के लिए विषय चुनें')}</div>
          </div>
        </div>

        <button type="button" class="th-shortcut-card" id="btnTestsOpenHistoryHub">
          <div class="th-shortcut-left">
            <span class="th-shortcut-ico" aria-hidden="true">📊</span>
            <div style="min-width:0;text-align:left;">
              <div class="th-shortcut-title">${ui('Test History & Performance Analytics', 'टेस्ट इतिहास व प्रदर्शन विश्लेषण')}</div>
              <div class="th-shortcut-sub">
                ${
                  completedHistory.length > 0
                    ? `${completedHistory.length} ${ui('Tests Completed', 'टेस्ट पूर्ण')} · ${ui('Avg', 'औसत')} ${avgHistScore}% · 🔒 ${verifiedCount} ${ui('Verified', 'सत्यापित')}`
                    : ui('Review past solutions, retry wrong questions & track score trends', 'पिछले उत्तर देखें, गलत प्रश्न पुनः अभ्यास करें व स्कोर ट्रेंड ट्रैक करें')
                }
              </div>
            </div>
          </div>
          <span class="th-shortcut-cta">${completedHistory.length > 0 ? `${completedHistory.length} ${ui('Tests', 'टेस्ट')}` : ui('Open', 'खोलें')} →</span>
        </button>

        ${liveHistorySectionHtml}

        <div class="test-sub-grid">
          ${subs
            .map((sub) => {
              const isUr = isUrduSubjectId(sub.id);
              const bp = getBoardBlueprint(sub.id);
              const subSetsCount = catalog.filter((c) => c.subjectId === sub.id).length;
              const subSavedCount = state.savedQuestions.filter((q) => q.subjectId === sub.id).length;
              const prog = getSubjectChapterProgress(sub);
              const displayTitle = isUr
                ? formatSubjectDisplayName(sub)
                : `${sub.nameHindi} (${sub.nameEnglish})`;
              return `
                <button type="button" class="test-sub-card" data-open-test-sub="${esc(sub.id)}">
                  <div class="test-sub-title">${esc(displayTitle)}</div>
                  <div class="test-sub-blueprint">${bp.totalMarks} ${ui('Marks', 'अंक')} · 3h 15m · ${bp.mcqTotal}→${bp.mcqCap} MCQ · ${bp.shortTotal}→${bp.shortCap} (2M) · ${bp.longTotal}→${bp.longCap} (5M)</div>
                  <div class="test-sub-meta">
                    ${uiCount(sub.units.length, 'Unit', 'Units', 'इकाइयाँ')} · ${uiCount(sub.chapterSummaries.length, 'Chapter', 'Chapters', 'अध्याय')} · ${subSetsCount} ${ui('Offline Sets', 'ऑफ़लाइन सेट')}${subSavedCount ? ` · ★ ${subSavedCount} ${ui('Saved', 'सहेजे')}` : ''}
                  </div>
                  <div class="sub-progress-wrap" aria-label="${prog.completedCount} of ${prog.totalChapters} chapters tested">
                    <div class="sub-progress-head">
                      <span>${ui('Chapter Progress', 'अध्याय प्रगति')}: ${prog.completedCount} / ${prog.totalChapters} ${ui('Tested', 'पूर्ण')}${prog.avgAccuracy > 0 ? ` · ${prog.avgAccuracy}% ${ui('Acc', 'सटीकता')}` : ''}</span>
                      <span class="sub-progress-pct">${prog.pct}%</span>
                    </div>
                    <div class="sub-progress-track">
                      <div class="sub-progress-fill ${prog.pct >= 100 ? 'complete' : ''}" style="width:${prog.pct}%;"></div>
                    </div>
                  </div>
                </button>
              `;
            })
            .join('')}
        </div>

        ${
          savedTotal > 0
            ? `
          <div class="panel-card" style="margin-top:12px;display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;">
            <div>
              <div style="font-size:13.6px;font-weight:800;color:var(--ink);">★ ${ui('Saved Questions for Revision', 'रिवीज़न के लिए सहेजे गए प्रश्न')} (${savedTotal})</div>
              <div style="font-size:11.8px;color:var(--muted);">${ui('Offline bookmarked MCQs, 2M & 5M questions from your tests', 'आपके टेस्ट से ऑफ़लाइन सहेजे गए MCQ, 2M व 5M प्रश्न')}</div>
            </div>
            <button type="button" class="btn btn-primary btn-sm" id="btnPracticeAllSaved">▶ ${ui('Practice Saved Questions', 'सहेजे प्रश्नों का टेस्ट दें')}</button>
          </div>
        `
            : ''
        }

        ${renderExamDayChecklistCardHtml()}
      </div>
    `;
  }

  // LEVEL 2: PROGRESSIVE SUBJECT TEST HUB (Subject → Unit → Multi-Chapter → Mode)
  const sub = subs.find((s) => s.id === state.testHubSubjectId) || subs[0];
  const isUr = isUrduSubjectId(sub.id);
  const useEn = useEnglishFor(sub.id);
  const bp = getBoardBlueprint(sub.id);
  const prog = getSubjectChapterProgress(sub);
  const subCatalog = catalog.filter((c) => c.subjectId === sub.id);
  const subSaved = state.savedQuestions.filter((q) => q.subjectId === sub.id);
  const selectedChCount = state.testHubSelectedChapters.size;
  const testTopicBadges = getSelectedTopicBadges(
    state.topicTaxonomy,
    sub.id,
    state.testHubSelectedTopicIds,
    state.testHubSelectedSubTopicIds,
    useEn,
  );
  const testHierarchyCounts = countSelectedHierarchy(
    sub.units,
    state.testHubSelectedChapters,
    state.testHubSelectedTopicIds,
    state.testHubSelectedSubTopicIds,
  );
  const scopeLabel =
    selectedChCount === 0 && testTopicBadges.length === 0
      ? ui(`Full Syllabus (${sub.chapterSummaries.length} Chapters)`, `पूर्ण पाठ्यक्रम (${sub.chapterSummaries.length} अध्याय)`)
      : [
          selectedChCount > 0 ? ui(`${selectedChCount} Ch`, `${selectedChCount} अध्याय`) : '',
          testHierarchyCounts.topicsCount > 0 ? ui(`${testHierarchyCounts.topicsCount} Topics`, `${testHierarchyCounts.topicsCount} टॉपिक`) : '',
          testHierarchyCounts.subTopicsCount > 0 ? ui(`${testHierarchyCounts.subTopicsCount} Sub-Topics`, `${testHierarchyCounts.subTopicsCount} उप-टॉपिक`) : '',
        ]
          .filter(Boolean)
          .join(' · ');

  const subTabs: Array<{ id: typeof state.testHubSubTab; label: string }> = [
    { id: 'setup2027', label: ui('2027 Board Setup', '2027 बोर्ड सेटअप') },
    { id: 'models', label: ui('Official Models (2018–2027)', 'मॉडल पेपर (2018–2027)') },
    { id: 'sentup', label: ui('Sent-Up Papers', 'सेंट-अप पेपर') },
    { id: 'ncert', label: ui('NCERT Master', 'NCERT मास्टर') },
    { id: 'vvi', label: ui('VVI & Rapid', 'VVI व रैपिड') },
    { id: 'saved', label: `★ ${ui('Saved', 'सहेजे')} (${subSaved.length})` },
  ];

  let listHtml = '';
  if (state.testHubSubTab === 'saved') {
    if (subSaved.length === 0) {
      listHtml = `
        <div class="panel-card" style="text-align:center;color:var(--muted);font-size:12.6px;">
          ${ui('No questions bookmarked in this subject yet. Tap "Save" on any question during a test to collect it here offline.', 'इस विषय में अभी कोई प्रश्न सहेजा नहीं गया है। किसी भी टेस्ट के दौरान "Save" टैप करें।')}
        </div>
      `;
    } else {
      listHtml = `
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px;flex-wrap:wrap;">
          <span style="font-size:12px;color:var(--muted);font-weight:700;">${subSaved.length} ${ui('Bookmarked Questions Offline', 'ऑफ़लाइन सहेजे प्रश्न')}</span>
          <button type="button" class="btn btn-primary btn-sm" id="btnPracticeSubSaved">▶ ${ui('Start Revision Quiz from Saved', 'सहेजे प्रश्नों का अभ्यास शुरू करें')}</button>
        </div>
        ${subSaved
          .map((sq) => {
            const qText = useEn && sq.questionEn ? sq.questionEn : sq.question;
            const kindLbl = sq.kind === 'mcq' ? 'MCQ (1M)' : sq.kind === 'short' ? 'Short (2M)' : 'Long (5M)';
            return `
              <div class="q-card ${isUr ? 'rtl-urdu' : ''}" ${isUr ? 'dir="rtl" lang="ur"' : ''}>
                <div class="q-card-top">
                  <div>
                    <div style="font-size:11.2px;color:var(--brand-dark);font-weight:800;">${kindLbl} · Ch ${sq.chapterId}${sq.year ? ` · ${esc(sq.year)}` : ''}</div>
                    <div style="font-weight:700;font-size:13.2px;margin-top:3px;">${escMath(qText)}</div>
                  </div>
                  <button type="button" class="btn btn-sm" data-remove-saved-q="${esc(sq.key)}">✕</button>
                </div>
                ${
                  sq.kind === 'mcq' && sq.options && sq.correctIndex !== undefined
                    ? `<div class="explain-box" style="margin-top:7px;"><strong>${ui('Answer:', 'उत्तर:')}</strong> ${escMath((useEn && sq.optionsEn?.[sq.correctIndex]) || sq.options[sq.correctIndex] || '')}${(useEn ? sq.explanationEn : sq.explanation) ? ` — ${escMath(useEn ? sq.explanationEn : sq.explanation)}` : ''}</div>`
                    : (sq.answerPoints || []).length
                      ? `<div class="explain-box" style="margin-top:7px;">${((useEn && sq.answerPointsEn?.length ? sq.answerPointsEn : sq.answerPoints) || []).map((pt) => `<div>• ${escMath(pt)}</div>`).join('')}</div>`
                      : ''
                }
              </div>
            `;
          })
          .join('')}
      `;
    }
  } else {
    const filteredSets = subCatalog.filter((item) => {
      if (state.testHubSubTab === 'setup2027') return item.year === 2027;
      return item.category === state.testHubSubTab;
    });
    const bestScoreForTitle = (titleStr: string): number | null => {
      const needle = titleStr.toLowerCase().slice(0, 28);
      const matches = (state.analytics.history || []).filter(
        (h) => h.subjectId === sub.id && (h.title || '').toLowerCase().includes(needle),
      );
      if (!matches.length) return null;
      return Math.max(...matches.map((m) => Number(m.percentage || 0)));
    };
    listHtml = `
      <div class="paper-grid">
        ${filteredSets
          .map((p) => {
            const bestPct = bestScoreForTitle(p.title);
            return `
              <div class="paper-card ${isUr ? 'rtl-urdu' : ''}" ${isUr ? 'dir="rtl" lang="ur"' : ''}>
                <div>
                  <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap;">
                    <div class="paper-year" style="font-size:11.2px;font-weight:800;color:var(--brand);">${esc(p.categoryLabel)} · ${p.year} · ${p.totalMarks}M · ${p.durationMinutes === 195 ? '3h 15m' : `${p.durationMinutes}m`}</div>
                    ${bestPct !== null ? `<span class="best-score-badge">🏆 ${ui('Best', 'सर्वश्रेष्ठ')} ${bestPct}%</span>` : ''}
                  </div>
                  <div class="paper-card-title" style="margin-top:4px;">${esc(p.title)}</div>
                  <div class="paper-card-pattern" style="margin-top:4px;">${esc(p.patternLabel)}</div>
                  ${p.predictedTopics.length ? `<div style="font-size:11.4px;color:var(--muted);margin-top:6px;"><strong>${isUr ? 'اہم عنوانات:' : ui('Focus:', 'मुख्य विषय:')}</strong> ${esc(p.predictedTopics.join(' · '))}</div>` : ''}
                </div>
                <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;margin-top:8px;">
                  <span style="font-size:11.2px;color:var(--muted);font-variant-numeric:tabular-nums;">${p.mcqCount} MCQs${p.shortCount ? ` · ${p.shortCount} (2M)` : ''}${p.longCount ? ` · ${p.longCount} (5M)` : ''}</span>
                  <div style="display:flex;gap:6px;direction:ltr;">
                    <button type="button" class="btn btn-sm" data-print-catalog="${esc(p.id)}">📄 ${ui('Print A4', 'प्रिंट A4')}</button>
                    <button type="button" class="btn btn-primary btn-sm" data-start-catalog="${esc(p.id)}">${isUr ? '▶ شروع کریں' : `▶ ${ui('Start Test', 'टेस्ट शुरू करें')}`}</button>
                  </div>
                </div>
              </div>
            `;
          })
          .join('')}
      </div>
    `;
  }

  // Compute live available + unseen MCQ counts for the exact selected Unit/Chapter/Topic/Sub-Topic scope
  const loadedSubFull = state.subjectCache.get(sub.id);
  const loadedExtra = state.practiceExtraBank[sub.id];
  let liveAvailCount = 0;
  let liveUnseenCount = 0;
  const scopeChSet = state.testHubSelectedChapters;
  const hasHubTopicScope =
    state.testHubSelectedTopicIds.size > 0 || state.testHubSelectedSubTopicIds.size > 0;
  const seenKey = `mcq_${sub.id}`;
  if (loadedSubFull || loadedExtra) {
    const uniqKeys = new Set<string>();
    const scopedPool: McqItem[] = [];
    const pushCandidate = (m: McqItem, fallbackCid?: number) => {
      const k = (m.question || '').trim().toLowerCase().slice(0, 80);
      if (!k || uniqKeys.has(k)) return;
      uniqKeys.add(k);
      scopedPool.push(m.chapterId ? m : { ...m, chapterId: fallbackCid });
    };
    (loadedExtra?.mcqs || []).forEach((m) => {
      if (scopeChSet.size === 0 || (m.chapterId && scopeChSet.has(m.chapterId))) pushCandidate(m, m.chapterId);
    });
    (loadedSubFull?.chapters || []).forEach((ch) => {
      if (scopeChSet.size === 0 || scopeChSet.has(ch.id)) {
        (ch.mcqs || []).forEach((m) => pushCandidate(m, ch.id));
        (ch.expected2027?.mcqs || []).forEach((m) => pushCandidate(m, ch.id));
      }
    });
    const effectivePool = hasHubTopicScope
      ? prioritizeItemsByTopicScope(
          scopedPool,
          (m) => `${m.question || ''} ${m.questionEn || ''} ${(m.options || []).join(' ')} ${m.explanation || ''}`,
          (m) => m.chapterId,
          state.topicTaxonomy,
          sub.id,
          state.testHubSelectedTopicIds,
          state.testHubSelectedSubTopicIds,
        ).matched
      : scopedPool;
    liveAvailCount = effectivePool.length;
    liveUnseenCount = effectivePool.filter((m) => {
      const idKey = m.id || (m.question || '').slice(0, 64);
      return getSeenTimestamp(seenKey, idKey) === 0;
    }).length;
  } else {
    liveAvailCount = (scopeChSet.size > 0 ? scopeChSet.size : sub.chapterSummaries.length) * 18;
    liveUnseenCount = liveAvailCount;
  }

  const hubTreeStates = computeTreeSelectionStates(
    state.topicTaxonomy,
    sub.id,
    sub.units,
    state.testHubSelectedChapters,
    state.testHubSelectedTopicIds,
    state.testHubSelectedSubTopicIds,
  );

  const subBoardHistory = (state.analytics.history || []).filter((h) => h.subjectId === sub.id);
  const subBestPct = subBoardHistory.length > 0 ? Math.max(...subBoardHistory.map((h) => Number(h.percentage || 0))) : null;
  const resumableForSub =
    state.analytics.resumableTest &&
    !state.analytics.resumableTest.submitted &&
    state.analytics.resumableTest.subjectId === sub.id
      ? state.analytics.resumableTest
      : null;

  const isFullScope = selectedChCount === 0 && testTopicBadges.length === 0;
  const activePreset = state.testBuilderPreset || '';

  return `
    <div class="portal-wrap">
      <!-- Clean Single-Row Subject Header -->
      <div class="test-hub-compact-hdr">
        <button type="button" class="th-back-btn" id="btnTestBackSubjects" aria-label="${ui('Back to Subjects', 'विषयों पर वापस')}">‹</button>
        <div class="th-title-wrap">
          <div class="th-title-main">${esc(isUr ? 'اردو (Urdu)' : `${useEn ? sub.nameEnglish : sub.nameHindi}`)}</div>
          <span class="th-mastery-pill" title="${ui('Chapters tested & accuracy', 'पूर्ण अध्याय व सटीकता')}">${prog.completedCount}/${prog.totalChapters}${prog.avgAccuracy > 0 ? ` · ${prog.avgAccuracy}%` : ''}</span>
        </div>
        <button type="button" class="th-print-btn" id="btnTestHubPrintScope" title="${ui('Print Selected A4 Paper', 'A4 पेपर प्रिंट करें')}" aria-label="${ui('Print Paper', 'पेपर प्रिंट')}">🖨</button>
      </div>

      ${
        resumableForSub
          ? `<div class="th-resume-banner">
              <div style="min-width:0;flex:1;">
                <div style="font-size:12px;font-weight:800;color:var(--brand-dark);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">⏸ ${esc(resumableForSub.title)}</div>
                <div style="font-size:11px;color:var(--muted);">${Object.keys(resumableForSub.mcqAnswers || {}).length}/${resumableForSub.mcqs.length} ${ui('answered', 'हल')}${resumableForSub.durationMinutes > 0 ? ` · ⏱ ${Math.max(1, Math.ceil(resumableForSub.remainingSec / 60))}m ${ui('left', 'शेष')}` : ''}</div>
              </div>
              <button type="button" class="btn btn-primary btn-sm" id="btnHubResumeTest">▶ ${ui('Resume', 'जारी रखें')}</button>
            </div>`
          : ''
      }

      <div class="test-panel-seg" role="tablist" aria-label="${ui('Test Sections', 'टेस्ट अनुभाग')}">
        <button type="button" class="test-panel-seg-btn ${state.testHubPanel === 'practice' ? 'active' : ''}" data-test-hub-panel="practice">
          🎯 ${ui('Smart Practice & Exam', 'स्मार्ट अभ्यास व परीक्षा')}
        </button>
        <button type="button" class="test-panel-seg-btn ${state.testHubPanel === 'series' ? 'active' : ''}" data-test-hub-panel="series">
          📚 ${ui('Test Series & Papers', 'टेस्ट सीरीज़ व पेपर')} (${subCatalog.length})
        </button>
      </div>

      ${
        state.testHubPanel === 'practice'
          ? `
      <!-- Compact Collapsible Scope Picker -->
      <div class="test-scope-card">
        <div class="test-scope-toggle-bar">
          <button type="button" class="scope-seg-pill ${isFullScope && !state.testHubScopeOpen ? 'active' : ''}" id="btnHubSelectAllCh">
            🌐 ${ui(`Full Syllabus (${sub.chapterSummaries.length} Ch)`, `पूर्ण पाठ्यक्रम (${sub.chapterSummaries.length} Ch)`)}
          </button>
          <button type="button" class="scope-seg-pill ${!isFullScope || state.testHubScopeOpen ? 'active' : ''}" id="btnToggleTestScope">
            🎯 ${isFullScope ? ui('Pick Units / Chapters / Sub-Topics', 'इकाई / अध्याय / उप-टॉपिक चुनें') : esc(scopeLabel)} ${state.testHubScopeOpen ? '▴' : '▾'}
          </button>
        </div>

        ${
          testTopicBadges.length > 0
            ? `<div class="active-scope-banner" style="margin-top:8px;">
                 <div style="min-width:0;flex:1;">
                   <div class="active-scope-pills">
                     ${testTopicBadges.slice(0, 6).map((b) => `<span class="scope-chip-pill">${esc(b.label)}</span>`).join('')}
                     ${testTopicBadges.length > 6 ? `<span class="scope-chip-pill">+${testTopicBadges.length - 6}</span>` : ''}
                   </div>
                 </div>
                 <button type="button" class="btn btn-sm" id="btnClearTestsMultiTopics">✕</button>
               </div>`
            : ''
        }

        ${
          state.testHubScopeOpen
            ? `<div class="test-scope-drawer">
                <div class="test-scope-drawer-bar">
                  <span style="font-size:11.2px;font-weight:700;color:var(--muted);">📊 ${liveAvailCount} ${ui('Qs available in scope', 'प्रश्न उपलब्ध')}</span>
                  <div style="display:flex;gap:6px;flex-wrap:wrap;">
                    <button type="button" class="btn btn-sm" id="btnOpenTestsHierarchyPicker">🔬 ${ui('Sub-Topics', 'उप-टॉपिक')}</button>
                    <button type="button" class="btn btn-sm" id="btnHubSelectEveryCh">${ui('Select All', 'सभी चुनें')}</button>
                    ${!isFullScope ? `<button type="button" class="btn btn-sm" id="btnHubClearCh">${ui('Clear', 'साफ')}</button>` : ''}
                  </div>
                </div>
                <div class="test-scope-scroll ${isUr ? 'rtl-urdu urdu-text' : ''}" ${isUr ? 'dir="rtl" lang="ur"' : ''}>
                  ${sub.units
                    .map((unit) => {
                      const unitChapters = sub.chapterSummaries.filter((c) => unit.chapterIds.includes(c.id));
                      const expanded = state.testHubExpandedUnits.has(unit.id);
                      const uState = hubTreeStates.units.get(unit.id);
                      const selectedInUnit = unitChapters.filter((c) => {
                        const cs = hubTreeStates.chapters.get(c.id);
                        return Boolean(cs?.checked || cs?.indeterminate || state.testHubSelectedChapters.has(c.id));
                      }).length;
                      const allInUnitSelected = Boolean(uState?.checked);
                      const unitIndet = Boolean(uState?.indeterminate);
                      const unitTitle = isUr
                        ? `${unit.roman} — ${unit.titleHindi}`
                        : `${unit.roman} · ${useEn && unit.titleEnglish ? unit.titleEnglish : unit.titleHindi}`;
                      return `
                        <div class="unit-accordion compact">
                          <div class="unit-check-row">
                            <input type="checkbox" class="hub-unit-check" data-hub-unit="${esc(unit.id)}" ${allInUnitSelected ? 'checked' : ''} ${unitIndet ? 'data-indeterminate="true"' : ''} aria-label="${esc(unitTitle)}" />
                            <button type="button" class="unit-expand-btn" data-toggle-hub-unit="${esc(unit.id)}">
                              <div style="min-width:0;flex:1;">
                                <div style="font-size:12.6px;font-weight:800;color:var(--ink);line-height:1.4;word-break:break-word;">${esc(unitTitle)}</div>
                                <div style="font-size:10.8px;color:var(--muted);margin-top:2px;">${unitChapters.length} Ch · ${esc(unit.bsebWeightage)}${selectedInUnit > 0 ? ` · ${selectedInUnit} ${ui('selected', 'चयनित')}` : ''}</div>
                              </div>
                              <span style="font-size:11px;color:var(--muted);font-weight:800;flex-shrink:0;margin-top:2px;">${expanded ? '▲' : '▼'}</span>
                            </button>
                          </div>
                          ${
                            expanded
                              ? `<div class="unit-acc-body">
                                  ${unitChapters
                                    .map((ch) => {
                                      const chSt = hubTreeStates.chapters.get(ch.id);
                                      const checked = Boolean(chSt?.checked);
                                      const chIndet = Boolean(chSt?.indeterminate);
                                      const chProg = prog.byChapter[ch.id];
                                      const chName = isUr
                                        ? `سبق ${ch.id}: ${ch.titleHindi}`
                                        : `Ch ${ch.id}: ${useEn && ch.titleEnglish ? ch.titleEnglish : ch.titleHindi}`;
                                      return `
                                        <label class="ch-check-item" data-sub-id="${esc(sub.id)}">
                                          <span class="ch-check-main">
                                            <input type="checkbox" class="hub-ch-check" value="${ch.id}" ${checked ? 'checked' : ''} ${chIndet ? 'data-indeterminate="true"' : ''} />
                                            <span style="min-width:0;flex:1;word-break:break-word;"><strong>${esc(chName)}</strong>${chIndet && chSt ? ` <small style="color:var(--brand);font-weight:700;">(${chSt.selectedCount}/${chSt.totalCount})</small>` : ''}</span>
                                          </span>
                                          ${chProg ? `<span class="ch-done-tag ${chProg.pct >= 75 ? 'strong' : chProg.pct >= 50 ? 'practice' : 'weak'}">✓ ${chProg.pct}%</span>` : ''}
                                        </label>
                                      `;
                                    })
                                    .join('')}
                                </div>`
                              : ''
                          }
                        </div>
                      `;
                    })
                    .join('')}
                </div>
              </div>`
            : ''
        }
      </div>

      <!-- Next-Level Smart Test Builder Card -->
      <section class="smart-builder-card" aria-label="${ui('Smart Test Builder', 'स्मार्ट टेस्ट बिल्डर')}">
        <div class="sb-section-label">${ui('1-Tap Smart Presets', '1-टैप स्मार्ट प्रीसेट')}</div>
        <div class="sb-preset-rail">
          <button type="button" class="sb-preset-pill ${activePreset === 'weak' ? 'active' : ''}" data-sb-preset="weak">⚡ ${ui('Weak Topics Fix', 'कमज़ोर टॉपिक सुधार')}</button>
          <button type="button" class="sb-preset-pill ${activePreset === 'unseen' ? 'active' : ''}" data-sb-preset="unseen">🆕 ${ui('Unseen Only', 'केवल नए प्रश्न')}</button>
          <button type="button" class="sb-preset-pill ${activePreset === 'board_vvi' ? 'active' : ''}" data-sb-preset="board_vvi">🔥 ${ui('2011–2026 Board VVI', '2011–2026 बोर्ड VVI')}</button>
          <button type="button" class="sb-preset-pill ${activePreset === 'blitz' ? 'active' : ''}" data-sb-preset="blitz">⏱ ${ui('15-Min Blitz', '15-मिनट ब्लिट्ज़')}</button>
        </div>

        <div class="sb-section-label" style="margin-top:10px;">${ui('Difficulty Layer', 'कठिनाई स्तर')}</div>
        <div class="sb-layer-pills">
          <button type="button" class="sb-pill ${state.targetLayerMode === 'progressive' && state.targetActiveLayer === 1 ? 'active' : ''}" data-sb-layer="1">L1 ${ui('Easy', 'आसान')}</button>
          <button type="button" class="sb-pill ${state.targetLayerMode === 'progressive' && state.targetActiveLayer === 2 ? 'active' : ''}" data-sb-layer="2">L2 ${ui('NCERT', 'NCERT')}</button>
          <button type="button" class="sb-pill ${state.targetLayerMode === 'progressive' && state.targetActiveLayer === 3 ? 'active' : ''}" data-sb-layer="3">L3 ${ui('Board VVI', 'बोर्ड VVI')}</button>
          <button type="button" class="sb-pill ${state.targetLayerMode === 'progressive' && state.targetActiveLayer === 4 ? 'active' : ''}" data-sb-layer="4">L4 ${ui('Hard/HOTS', 'कठिन/HOTS')}</button>
          <button type="button" class="sb-pill ${state.targetLayerMode === 'blend' ? 'active' : ''}" data-sb-layer="blend">⚖️ ${ui('Smart Blend', 'स्मार्ट ब्लेंड')}</button>
        </div>

        ${
          state.targetLayerMode === 'blend'
            ? `<div class="target-blend-panel" style="margin-top:8px;">
                <div class="target-slider-row"><label>L1 ${ui('Easy', 'आसान')}</label><input type="range" min="0" max="100" step="5" value="${state.targetBlend.l1}" data-blend-layer="l1" /><span>${state.targetBlend.l1}%</span></div>
                <div class="target-slider-row"><label>L2 ${ui('NCERT', 'NCERT')}</label><input type="range" min="0" max="100" step="5" value="${state.targetBlend.l2}" data-blend-layer="l2" /><span>${state.targetBlend.l2}%</span></div>
                <div class="target-slider-row"><label>L3 ${ui('Board VVI', 'बोर्ड VVI')}</label><input type="range" min="0" max="100" step="5" value="${state.targetBlend.l3}" data-blend-layer="l3" /><span>${state.targetBlend.l3}%</span></div>
                <div class="target-slider-row"><label>L4 ${ui('Hard/HOTS', 'कठिन')}</label><input type="range" min="0" max="100" step="5" value="${state.targetBlend.l4}" data-blend-layer="l4" /><span>${state.targetBlend.l4}%</span></div>
              </div>`
            : ''
        }

        <div class="sb-config-grid">
          <div class="sb-config-block">
            <div class="sb-config-lbl">${ui('Question Format', 'प्रश्न प्रारूप')}</div>
            <div class="sb-chip-row">
              <button type="button" class="sb-mini-chip ${state.testBuilderFormat === 'mcq' ? 'active' : ''}" data-sb-format="mcq">${ui('MCQs Only', 'केवल MCQ')}</button>
              <button type="button" class="sb-mini-chip ${state.testBuilderFormat === 'mcq_ar' ? 'active' : ''}" data-sb-format="mcq_ar">${ui('MCQs + A-R', 'MCQ + A-R')}</button>
              <button type="button" class="sb-mini-chip ${state.testBuilderFormat === 'full_subj' ? 'active' : ''}" data-sb-format="full_subj">${ui('Full + 2M/5M', 'पूर्ण + 2M/5M')}</button>
            </div>
          </div>

          <div class="sb-config-block">
            <div class="sb-config-lbl">${ui('Grading Mode', 'मूल्यांकन मोड')}</div>
            <div class="sb-chip-row">
              <button type="button" class="sb-mini-chip ${state.testBuilderGrading === 'instant' ? 'active' : ''}" data-sb-grading="instant">⚡ ${ui('Instant Feedback', 'तुरंत उत्तर')}</button>
              <button type="button" class="sb-mini-chip ${state.testBuilderGrading === 'exam' ? 'active' : ''}" data-sb-grading="exam">📋 ${ui('Exam Simulation', 'परीक्षा सिमुलेशन')}</button>
            </div>
          </div>

          <div class="sb-config-block">
            <div class="sb-config-lbl">${ui('Question Count', 'प्रश्नों की संख्या')}</div>
            <div class="sb-chip-row">
              ${[10, 20, 35, 50, 70]
                .map(
                  (cnt) =>
                    `<button type="button" class="sb-mini-chip ${state.targetDailyGoal === cnt ? 'active' : ''}" data-target-goal="${cnt}">${cnt} Q</button>`,
                )
                .join('')}
            </div>
          </div>

          <div class="sb-config-block">
            <div class="sb-config-lbl">${ui('Timer', 'समय सीमा')}</div>
            <div class="sb-chip-row">
              <button type="button" class="sb-mini-chip ${state.testBuilderTimer === 'auto' ? 'active' : ''}" data-sb-timer="auto">${ui('Auto Pace', 'ऑटो')}</button>
              <button type="button" class="sb-mini-chip ${state.testBuilderTimer === 'custom_15' ? 'active' : ''}" data-sb-timer="custom_15">15m</button>
              <button type="button" class="sb-mini-chip ${state.testBuilderTimer === 'custom_30' ? 'active' : ''}" data-sb-timer="custom_30">30m</button>
              <button type="button" class="sb-mini-chip ${state.testBuilderTimer === 'custom_60' ? 'active' : ''}" data-sb-timer="custom_60">60m</button>
              <button type="button" class="sb-mini-chip ${state.testBuilderTimer === 'untimed' ? 'active' : ''}" data-sb-timer="untimed">∞ ${ui('Untimed', 'असीमित')}</button>
            </div>
          </div>
        </div>

        <div class="sb-launch-footer">
          <span class="sb-unseen-badge">✨ ${liveUnseenCount} ${ui('unseen questions ready', 'नए प्रश्न तैयार')}</span>
          <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
            <button type="button" class="btn sb-live-btn" id="btnGoLiveSelectedSection" title="${ui('Make this selected section live with a popup alert on Dashboard', 'इस चयनित खंड को डैशबोर्ड पॉपअप के साथ लाइव करें')}">🔴 ${ui('Go Live', 'लाइव टेस्ट बनाएँ')}</button>
            <button type="button" class="btn btn-primary sb-start-cta" id="btnLaunchLayeredTarget">🚀 ${ui('Start Custom Test', 'कस्टम टेस्ट शुरू करें')}</button>
          </div>
        </div>
      </section>

      <!-- Clean Live Board Exam & Official Series Quick Cards -->
      <div class="test-mode-grid test-mode-grid-2" style="margin-top:10px;">
        <button type="button" class="test-mode-card primary-mode" id="btnHubLaunchBoard">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;width:100%;">
            <span class="test-mode-title">🎯 ${ui(`Live ${bp.totalMarks}M Board Exam`, `लाइव ${bp.totalMarks}M बोर्ड परीक्षा`)}</span>
            ${subBestPct !== null ? `<span class="best-score-badge">🏆 ${subBestPct}%</span>` : ''}
          </div>
          <span class="test-mode-sub">3h 15m · ${bp.mcqTotal}→${bp.mcqCap} MCQ · ${bp.shortTotal}→${bp.shortCap} (2M) · ${bp.longTotal}→${bp.longCap} (5M)</span>
        </button>
        <button type="button" class="test-mode-card" data-test-hub-panel="series">
          <span class="test-mode-title">📚 ${ui('2018–2027 Official Papers', '2018–2027 मॉडल व बोर्ड पेपर')}</span>
          <span class="test-mode-sub">${subCatalog.length} ${ui('BSEB Setup, Model & Sent-Up Sets', 'सेटअप, मॉडल व सेंट-अप सेट्स')} →</span>
        </button>
      </div>
      `
          : `
      <div class="cat-strip" role="tablist" style="margin-top:2px;">
        ${subTabs
          .map(
            (st) =>
              `<button type="button" class="cat-chip ${state.testHubSubTab === st.id ? 'active' : ''}" data-hub-subtab="${st.id}">${esc(st.label)}</button>`,
          )
          .join('')}
      </div>

      ${listHtml}
      `
      }
    </div>
  `;
}

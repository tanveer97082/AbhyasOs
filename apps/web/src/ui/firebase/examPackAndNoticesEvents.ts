import type { ExamPackBindCallbacks } from '@shared/utils/examPackUiShared';
import { addQuestionReport, deleteExamRoom } from '../../services/masterFirebase';
import { getTrackMetaById, saveSelectedTrackId } from '../abhyasBrand';
import { computeTeamTestSubjectScope } from '../dashboardTab';
import type { FirebaseCloudEventsDeps } from './types';

// First /feeds open in this session kicks exactly one board-notices sync
// (deep links and guest visits never trigger it via login/profile paths).
// loadOfficialNotices re-renders when the notices tab is active, so it must
// not be kicked on every list re-bind or the page would loop re-rendering.
let noticesPageInitialSyncKicked = false;

export function bindExamPackAndNoticesEvents(deps: FirebaseCloudEventsDeps): void {
  const {
    state,
    getVisibleSubjects,
    ui,
    renderApp,
    triggerCompletionPop,
    ensureSubjectLoaded,
    recordQuickRevMistake,
    mainTeamTransport,
    requestExamPackDocBind,
    ensureExamPackUiLoaded,
    getExamPackUiModule,
    getJeeOfficialFeedCache,
    setJeeOfficialFeedCache,
    getNeetOfficialFeedCache,
    setNeetOfficialFeedCache,
    fetchOfficialFeedJson,
    loadOfficialEbooksCatalog,
    loadAttempts,
    loadExamDates,
    getNoticesPageModule,
    noticesPageDeps,
    loadFeedNoticesSeen,
    saveFeedNoticesSeen,
    saveSeenNoticeIds,
    loadAdminTeamRooms,
    loadOfficialNotices,
  } = deps;

  document.querySelectorAll<HTMLButtonElement>('[data-select-abhyas-track]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const tid = btn.dataset.selectAbhyasTrack || '';
      if (!tid) return;
      state.activeTrackId = saveSelectedTrackId(tid);
      state.onboardingDraft.targetTrackId = state.activeTrackId;
      const meta = getTrackMetaById(state.activeTrackId);
      state.trackPickerExpanded = false;
      triggerCompletionPop(`${meta.badge} ${meta.name}`);
      renderApp();
    });
  });

  const sharedCallbacks: Omit<ExamPackBindCallbacks, 'onTrackChange'> = {
    onOpenTab: (tab) => {
      state.tab = tab === 'tests' ? 'tests' : tab === 'revision' ? 'revision' : 'notes';
      renderApp();
      window.scrollTo({ top: 0 });
    },
    onOpenNotes: (subjectId, chapterId) => {
      void (async () => {
        state.tab = 'notes';
        state.notesTopMode = 'notes';
        state.activeSubjectId = subjectId;
        state.qrSubjectId = subjectId;
        state.activeScope = 'single';
        state.activeChapterId = chapterId;
        state.activeSelectedChapterIds = new Set([chapterId]);
        try {
          const loaded = await ensureSubjectLoaded(subjectId);
          const foundCh = loaded.chapters.find((c) => c.id === chapterId);
          if (foundCh) state.activeUnitId = foundCh.unitId;
        } catch {
          // notes view will load on render
        }
        state.notesViewMode = 'reader';
        renderApp();
        document.getElementById('mainViewport')?.scrollTo(0, 0);
      })();
    },
    onOpenRevision: (subjectId) => {
      state.qrSubjectId = subjectId;
      state.activeSubjectId = subjectId;
      state.tab = 'revision';
      renderApp();
      window.scrollTo({ top: 0 });
    },
    onQuestionMistakes: (items) => {
      for (const it of items) {
        recordQuickRevMistake(it.subjectId, it.chapterId, it as never);
      }
    },
    onDataChanged: () => {
      renderApp();
    },
    teamTransport: mainTeamTransport,
    getTeamTestSubjectScope: (exam, classLevel) =>
      computeTeamTestSubjectScope(exam, classLevel || state.settings.classLevel || '12', getVisibleSubjects(), state.settings.studyMedium === 'en'),
    onSubmitReport: (report) => {
      void addQuestionReport(report);
    },
  };

  const examPackDocBindCallbacks: ExamPackBindCallbacks = {
    ...sharedCallbacks,
    onTrackChange: (tid) => {
      state.activeTrackId = saveSelectedTrackId(tid);
      state.onboardingDraft.targetTrackId = state.activeTrackId;
      renderApp();
    },
  };
  // bindExamPackEvents needs the lazily imported module; bind once it loads.
  requestExamPackDocBind(examPackDocBindCallbacks);

  document.querySelectorAll<HTMLElement>('[data-official-feed-card]').forEach((el) => {
    if (el.dataset.jeeFeedLoaded) return;
    el.dataset.jeeFeedLoaded = '1';
    const kind = el.dataset.kind === 'NEET' ? 'NEET' : 'JEE';
    void (async () => {
      try {
        // The exam-pack chunk must be here before the card can render; wait
        // for the lazy load (the feed fetch result is cached).
        const examPackUi = await ensureExamPackUiLoaded();
        let feed = kind === 'NEET' ? getNeetOfficialFeedCache() : getJeeOfficialFeedCache();
        if (!feed) {
          feed = await fetchOfficialFeedJson(kind);
          if (kind === 'NEET') setNeetOfficialFeedCache(feed);
          else setJeeOfficialFeedCache(feed);
        }
        el.outerHTML = examPackUi.renderJeeOfficialCardHtml(feed, state.settings.studyMedium === 'en', kind, {
          attempts: loadAttempts(),
          completedKeys: Object.keys(state.completedChapters),
          examDates: loadExamDates(),
        });
        const newCard = document.querySelector<HTMLElement>('[data-official-feed-card]');
        if (newCard) {
          examPackUi.bindExamPackEvents(newCard, sharedCallbacks);
        }
      } catch {
        // Keep the shell card with official source links.
      }
    })();
  });

  // Notices page: auto-fetch feeds on open + manual Refresh (both work; no admin needed)
  document.querySelectorAll<HTMLElement>('[data-notices-page-list]').forEach((listEl) => {
    if (listEl.dataset.noticesLoaded) return;
    listEl.dataset.noticesLoaded = '1';
    void (async () => {
      if (!noticesPageInitialSyncKicked) {
        noticesPageInitialSyncKicked = true;
        void loadOfficialNotices(false);
      }
      try {
        const [jeeRes, neetRes] = await Promise.allSettled([
          fetchOfficialFeedJson('JEE'),
          fetchOfficialFeedJson('NEET'),
          loadOfficialEbooksCatalog(),
        ]);
        if (jeeRes.status === 'fulfilled') setJeeOfficialFeedCache(jeeRes.value);
        if (neetRes.status === 'fulfilled') setNeetOfficialFeedCache(neetRes.value);
      } catch {
        // keep whatever is cached/bundled
      }
      listEl.innerHTML = getNoticesPageModule()?.renderNoticesPageListHtml(noticesPageDeps()) ?? '';
      {
        const seen = loadFeedNoticesSeen();
        for (const feed of [getJeeOfficialFeedCache(), getNeetOfficialFeedCache()]) {
          for (const n of feed?.notifications || []) seen.add(n.url);
        }
        saveFeedNoticesSeen(seen);
      }
      listEl.querySelectorAll<HTMLElement>('[data-notice-read]').forEach((card) => {
        card.addEventListener('click', () => {
          const id = card.dataset.noticeRead;
          if (id && !state.noticesSeenIds.includes(id)) {
            state.noticesSeenIds = [...state.noticesSeenIds, id];
            saveSeenNoticeIds(state.noticesSeenIds);
            card.classList.remove('unread');
            card.querySelector('[data-notice-new]')?.remove();
          }
        });
      });
    })();
  });
  document.querySelectorAll<HTMLButtonElement>('[data-notices-page-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const f = btn.dataset.noticesPageFilter;
      if (f === 'all' || f === 'board' || f === 'jee' || f === 'neet' || f === 'ebooks') {
        state.noticesPageFilter = f;
        renderApp();
      }
    });
  });
  document.getElementById('btnAdminRefreshRooms')?.addEventListener('click', () => {
    void loadAdminTeamRooms();
  });
  document.querySelectorAll<HTMLButtonElement>('[data-admin-room-delete]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const code = btn.dataset.adminRoomDelete || '';
      if (!code) return;
      const ok = await deleteExamRoom(code).catch(() => false);
      state.fb.adminToast = ok
        ? ui(`Team room ${code} deleted.`, `टीम रूम ${code} हटा दिया गया।`)
        : ui('Could not delete room (already gone?).', 'रूम नहीं हट सका।');
      await loadAdminTeamRooms();
    });
  });
  document.getElementById('btnRefreshNoticesPage')?.addEventListener('click', () => {
    setJeeOfficialFeedCache(null);
    setNeetOfficialFeedCache(null);
    void loadOfficialNotices(true);
    renderApp();
  });

  document.querySelectorAll<HTMLButtonElement>('[data-report-cbt]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const t = state.activeTest;
      if (!t) return;
      const idx = Number(btn.dataset.reportCbt || 0);
      const m = t.mcqs[idx];
      if (!m) return;
      const openReport = (examPackUi: typeof import('@shared/utils/examPackUiShared')) => {
        examPackUi.openQuestionReportModal(document, {
          subjectId: t.subjectId,
          subject: t.subjectHindi || t.subjectId,
          chapterId: m.chapterId || 1,
          chapter: m.chapterTitle || '',
          qtype: 'mcq',
          questionText: state.settings.studyMedium === 'en' ? m.questionEn || m.question : m.question,
        });
      };
      const loadedMod = getExamPackUiModule();
      if (loadedMod) {
        openReport(loadedMod);
      } else {
        // ensureExamPackUiLoaded() re-renders once the chunk arrives (so the
        // modal markup exists), then this trailing open runs.
        void ensureExamPackUiLoaded().then(openReport).catch(() => undefined);
      }
    });
  });
  document.querySelectorAll<HTMLButtonElement>('[data-dual-rev-subject]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const sid = btn.dataset.dualRevSubject || '';
      if (!sid) return;
      void (async () => {
        state.qrSubjectId = sid;
        state.activeSubjectId = sid;
        state.qrSelectedChapters.clear();
        state.qrSelectedTopic = '';
        try {
          const loaded = await ensureSubjectLoaded(sid);
          state.qrChapterId = loaded.chapters[0]?.id || 1;
        } catch {
          state.qrChapterId = 1;
        }
        state.qrCardIdx = 0;
        renderApp();
      })();
    });
  });
}

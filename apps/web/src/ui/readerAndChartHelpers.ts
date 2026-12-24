import type { AppState } from '../state/initialState';
import type { NativeAndroidBridge } from '../services/nativeBridge';
import type { SubjectFull, SubjectSummary } from '@shared/types/appTypes';
import type { DashboardChartsOptions } from '@shared/charts/dashboardCharts';

export interface ReaderAndChartHelpersDeps {
  state: AppState;
  ui: (_en: string, _hi: string) => string;
  renderApp: () => void;
  getVisibleSubjects: () => SubjectSummary[];
  getOverallChapterCompletionProgress: () => { completed: number; total: number; pct: number };
  getSubjectCompletedChaptersCount: (_subjectId: string) => number;
  formatSubjectDisplayName: (_sub: SubjectSummary) => string;
  isSubjectEnabled: (_subjectId: string) => boolean;
  ensureSubjectLoaded: (_subjectId: string) => Promise<SubjectFull>;
  getNativeBridge: () => NativeAndroidBridge | undefined;
  triggerNativeOrBrowserPrint: (_jobTitle?: string) => void;
}

let dashChartsResizeBound = false;
let webSearchMarks: HTMLElement[] = [];
let webSearchIndex = -1;

export function mountDashboardD3Charts(deps: ReaderAndChartHelpersDeps): void {
  const {
    state,
    renderApp,
    getVisibleSubjects,
    getOverallChapterCompletionProgress,
    getSubjectCompletedChaptersCount,
    formatSubjectDisplayName,
    isSubjectEnabled,
    ensureSubjectLoaded,
  } = deps;
  const chHost = document.getElementById('d3ChapterChartHost');
  const trendHost = document.getElementById('d3TrendChartHost');
  if (!chHost && !trendHost) return;

  const subs = getVisibleSubjects();
  const curThemeAttr = document.documentElement.getAttribute('data-theme') || '';
  const isDark = ['amoled', 'midnight', 'cyber', 'high-contrast', 'navy', 'forest'].includes(curThemeAttr);
  const isEnglishUi = state.settings.studyMedium === 'en';
  const chProg = getOverallChapterCompletionProgress();

  const subjectData = subs.map((s) => {
    const completed = getSubjectCompletedChaptersCount(s.id);
    const total = s.chapterSummaries.length;
    const pct = total > 0 ? Math.round((completed / total) * 100) : 0;
    const label = formatSubjectDisplayName(s);
    return {
      subjectId: s.id,
      label,
      completed,
      total,
      pct,
      isRtl: false,
    };
  });

  const enabledHistory = state.analytics.history
    .filter((h) => isSubjectEnabled(h.subjectId))
    .map((h) => {
      const sObj = subs.find((x) => x.id === h.subjectId);
      const subjectLabel = sObj ? formatSubjectDisplayName(sObj) : h.subjectHindi || h.subjectId;
      return {
        id: h.id,
        title: h.title,
        subjectId: h.subjectId,
        subjectLabel,
        percentage: Math.max(0, Math.min(100, Math.round(h.percentage || 0))),
        mcqEarned: h.mcqEarned || 0,
        mcqMax: h.mcqMax || 0,
        subjEarned: h.subjEarned || 0,
        subjMax: h.subjMax || 0,
        date: h.date || '',
      };
    });

  const activeFilter =
    state.dashTrendSubject === 'all' ||
    enabledHistory.some((h) => h.subjectId === state.dashTrendSubject)
      ? state.dashTrendSubject
      : 'all';

  const chartOpts: DashboardChartsOptions = {
    isDark,
    isEnglishUi,
    overallCompleted: chProg.completed,
    overallTotal: chProg.total,
    overallPct: chProg.pct,
    subjects: subjectData,
    history: enabledHistory,
    selectedTrendSubject: activeFilter,
    onSelectSubject: (subjectId: string) => {
      state.activeSubjectId = subjectId;
      state.activeScope = 'single';
      state.notesViewMode = 'units';
      state.notesFullScreen = false;
      state.tab = 'notes';
      void ensureSubjectLoaded(subjectId).then(() => {
        renderApp();
      }).catch(() => undefined);
    },
    onStartFirstTest: () => {
      state.tab = 'tests';
      state.testHubSubjectId = null;
      renderApp();
    },
  };

  if (chHost || trendHost) {
    void import('@shared/charts/dashboardCharts').then((m) => {
      window.requestAnimationFrame(() => {
        if (chHost?.isConnected) m.renderD3ChapterCompletionChart(chHost, chartOpts);
        if (trendHost?.isConnected) m.renderD3PerformanceTrendChart(trendHost, chartOpts);
      });
    }).catch(() => undefined);
  }

  if (!dashChartsResizeBound) {
    dashChartsResizeBound = true;
    let timer: number | null = null;
    window.addEventListener('resize', () => {
      if (state.tab !== 'dashboard') return;
      if (timer) window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        if (state.tab === 'dashboard') mountDashboardD3Charts(deps);
      }, 160);
    });
  }
}

export function clearWebChapterSearchMarks(): void {
  document.querySelectorAll('mark.notes-search-mark').forEach((m) => {
    const parent = m.parentNode;
    if (!parent) return;
    parent.replaceChild(document.createTextNode(m.textContent || ''), m);
    parent.normalize();
  });
  webSearchMarks = [];
  webSearchIndex = -1;
}

export function applyWebChapterSearch(state: AppState, rawQuery: string, stepDir: number): void {
  const q = rawQuery.trim();
  const countEl = document.getElementById('chapterSearchCount');
  if (!q) {
    clearWebChapterSearchMarks();
    state.chapterSearchMatchLabel = '';
    if (countEl) countEl.textContent = '';
    return;
  }

  if (stepDir === 0 || webSearchMarks.length === 0) {
    clearWebChapterSearchMarks();
    const lowerQ = q.toLowerCase();
    document.querySelectorAll('.a4-sheet').forEach((sheet) => {
      const walker = document.createTreeWalker(sheet, NodeFilter.SHOW_TEXT);
      const nodes: Text[] = [];
      let cur: Node | null;
      while ((cur = walker.nextNode())) {
        const parent = cur.parentElement;
        if (!cur.nodeValue || !parent) continue;
        if (parent.closest('script, style, svg, .no-print')) continue;
        if (cur.nodeValue.toLowerCase().includes(lowerQ)) nodes.push(cur as Text);
      }
      nodes.forEach((txtNode) => {
        const val = txtNode.nodeValue || '';
        const low = val.toLowerCase();
        const frag = document.createDocumentFragment();
        let cursor = 0;
        let pos = low.indexOf(lowerQ, cursor);
        while (pos !== -1) {
          if (pos > cursor) frag.appendChild(document.createTextNode(val.slice(cursor, pos)));
          const mark = document.createElement('mark');
          mark.className = 'notes-search-mark';
          mark.textContent = val.slice(pos, pos + q.length);
          frag.appendChild(mark);
          webSearchMarks.push(mark);
          cursor = pos + q.length;
          pos = low.indexOf(lowerQ, cursor);
        }
        if (cursor < val.length) frag.appendChild(document.createTextNode(val.slice(cursor)));
        txtNode.parentNode?.replaceChild(frag, txtNode);
      });
    });
    webSearchIndex = webSearchMarks.length > 0 ? 0 : -1;
  } else {
    webSearchIndex = (webSearchIndex + stepDir + webSearchMarks.length) % webSearchMarks.length;
  }

  webSearchMarks.forEach((m, idx) => {
    if (idx === webSearchIndex) {
      m.classList.add('current');
      m.scrollIntoView({ behavior: 'smooth', block: 'center' });
    } else {
      m.classList.remove('current');
    }
  });
  const label = webSearchMarks.length > 0 ? `${webSearchIndex + 1}/${webSearchMarks.length}` : '0/0';
  state.chapterSearchMatchLabel = label;
  if (countEl) countEl.textContent = label;
}

export function triggerDirectNotesPdfDownload(deps: ReaderAndChartHelpersDeps): void {
  const { state, ui, getNativeBridge } = deps;
  const bridge = getNativeBridge() as (NativeAndroidBridge & { downloadA4PdfFromWeb?: () => void }) | undefined;
  if (bridge && typeof bridge.downloadA4PdfFromWeb === 'function') {
    bridge.downloadA4PdfFromWeb();
    return;
  }
  if (bridge && typeof bridge.saveSilentPdf === 'function') {
    bridge.saveSilentPdf();
    return;
  }
  state.pdfStatusToast = ui(
    'Preparing Pure-White A4 PDF… Select “Save as PDF” in your browser dialog (on Android APK this saves silently to Downloads/AbhyasOS/).',
    'शुद्ध सफेद A4 PDF तैयार हो रहा है… ब्राउज़र में “Save as PDF” चुनें (Android APK में यह सीधे Downloads/AbhyasOS/ में सेव होता है)।',
  );
  triggerPrintExport(deps);
}

export async function triggerShareNotesPdf(deps: ReaderAndChartHelpersDeps): Promise<void> {
  const { state, ui, renderApp, getNativeBridge } = deps;
  const bridge = getNativeBridge() as (NativeAndroidBridge & { shareA4PdfFromWeb?: () => void }) | undefined;
  if (bridge && typeof bridge.shareA4PdfFromWeb === 'function') {
    bridge.shareA4PdfFromWeb();
    return;
  }
  if (bridge && typeof bridge.sharePdfFile === 'function') {
    bridge.sharePdfFile();
    return;
  }
  const sub = state.subjectCache.get(state.activeSubjectId);
  const ch = sub?.chapters.find((c) => c.id === state.activeChapterId) || sub?.chapters[0];
  const title = ch
    ? `${sub?.nameEnglish || 'AbhyasOS'} Ch ${ch.id} — ${ch.titleEnglish || ch.titleHindi}`
    : 'AbhyasOS A4 Notes';
  if (navigator.share) {
    try {
      await navigator.share({
        title: `${title} — AbhyasOS`,
        text: `Study ${title} on AbhyasOS (Science & Entrance Notes, PYQs & Expected Questions).`,
        url: window.location.href,
      });
      state.pdfStatusToast = ui('✓ Share sheet opened!', '✓ शेयर शीट खुल गई!');
      renderApp();
      return;
    } catch {
      // user cancelled
    }
  }
  state.pdfStatusToast = ui(
    'Opening Pure-White A4 PDF sheet so you can save and share the PDF.',
    'नोट्स PDF सेव व शेयर करने के लिए शुद्ध सफेद A4 PDF खुल रहा है।',
  );
  triggerPrintExport(deps);
}

export function triggerPrintExport(deps: ReaderAndChartHelpersDeps): void {
  const { state, renderApp, ensureSubjectLoaded, triggerNativeOrBrowserPrint } = deps;
  const doPrint = () => {
    state.print.realPhysicalScale = false;
    state.notesFullScreen = false;
    renderApp();
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        triggerNativeOrBrowserPrint(`AbhyasOS_${state.activeSubjectId}_Notes`);
      });
    });
  };

  if (state.tab !== 'notes' || state.notesViewMode !== 'reader') {
    state.tab = 'notes';
    state.notesViewMode = 'reader';
    ensureSubjectLoaded(state.activeSubjectId).then(() => {
      renderApp();
      doPrint();
    }).catch(() => undefined);
  } else {
    doPrint();
  }
}

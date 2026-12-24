// Chapter Focus Countdown Timer & Focus Session Tracker extracted from src/main.ts.
import type { ChapterFocusStat } from '@shared/types/appTypes';
import { esc } from '@shared/utils/mathSanitizer';
import type { AppState } from '../main';

export type FocusTrackerState = Pick<AppState, 'focusStore' | 'focusTimer'>;

export interface FocusTrackerDeps {
  state: FocusTrackerState;
  ui: (_en: string, _hi: string) => string;
  getNativeBridge: () => { setFocusTimerActive?: (_active: boolean) => void } | undefined;
  queueFirebaseVaultSync: () => void;
  recordTodayStudyActivity: () => void;
  syncMyStudyXpWeb: (_force?: boolean) => Promise<void>;
  triggerCompletionPop: (_label: string) => void;
  renderApp: () => void;
}

export function persistFocusTrackerStore(deps: Pick<FocusTrackerDeps, 'state' | 'queueFirebaseVaultSync'>): void {
  try {
    localStorage.setItem('bseb_chapter_focus_sessions_v1', JSON.stringify(deps.state.focusStore));
  } catch {
    // ignore storage quota errors
  }
  deps.queueFirebaseVaultSync();
}

export function getChapterFocusStat(
  state: Pick<FocusTrackerState, 'focusStore'>,
  subjectId: string,
  chapterId: number,
): ChapterFocusStat {
  return (
    state.focusStore.byChapter[`${subjectId}:${chapterId}`] || {
      totalMinutes: 0,
      sessionsCount: 0,
      lastFocusedAt: 0,
    }
  );
}

export function getTodayFocusMinutesTotal(state: Pick<FocusTrackerState, 'focusStore'>): number {
  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);
  const cutoff = startOfDay.getTime();
  return state.focusStore.history
    .filter((h) => h.endedAt >= cutoff)
    .reduce((sum, h) => sum + (Number(h.actualMin) || 0), 0);
}

export function formatFocusClock(totalSec: number): string {
  const s = Math.max(0, Math.floor(totalSec));
  const mins = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

export function playFocusCompleteChime(): void {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const notes = [523.25, 659.25, 783.99];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const t0 = ctx.currentTime + i * 0.14;
      gain.gain.setValueAtTime(0.001, t0);
      gain.gain.exponentialRampToValueAtTime(0.12, t0 + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.28);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + 0.3);
    });
  } catch {
    // ignore blocked autoplay audio
  }
}

export function updateFocusTimerDomLive(state: Pick<FocusTrackerState, 'focusTimer'>): void {
  const ft = state.focusTimer;
  const clockStr = formatFocusClock(ft.remainingSec);
  const totalSec = Math.max(1, ft.durationMin * 60);
  const ratio = Math.min(1, Math.max(0, (totalSec - ft.remainingSec) / totalSec));
  document.querySelectorAll<HTMLElement>('[data-focus-clock-el]').forEach((el) => {
    el.textContent = clockStr;
    el.classList.toggle('low', ft.remainingSec > 0 && ft.remainingSec <= 60);
    el.classList.toggle('running', ft.running);
  });
  document.querySelectorAll<HTMLElement>('[data-focus-progress-el]').forEach((el) => {
    el.style.transform = `scaleX(${Math.max(0.02, ratio)})`;
  });
  const navBtn = document.getElementById('btnToggleNotesFocusTimer');
  if (navBtn && ft.running) {
    navBtn.textContent = `⏱ ${clockStr}`;
  }
}

export function stopFocusTimerInterval(deps: Pick<FocusTrackerDeps, 'state' | 'getNativeBridge'>): void {
  if (deps.state.focusTimer.handle !== null) {
    window.clearInterval(deps.state.focusTimer.handle);
    deps.state.focusTimer.handle = null;
  }
  deps.state.focusTimer.running = false;
  try {
    deps.getNativeBridge()?.setFocusTimerActive?.(false);
  } catch {
    // ignore bridge error
  }
}

export function logChapterFocusSession(deps: FocusTrackerDeps, autoCompleted: boolean): void {
  const { state, ui } = deps;
  const ft = state.focusTimer;
  stopFocusTimerInterval(deps);
  const actualMin = autoCompleted
    ? ft.durationMin
    : Math.max(1, Math.round(ft.elapsedSec / 60));
  if (!autoCompleted && ft.elapsedSec < 30) {
    deps.triggerCompletionPop(ui('Focus for at least 30s before logging a session.', 'सेशन लॉग करने के लिए कम से कम 30 सेकंड फ़ोकस करें।'));
    return;
  }
  const key = `${ft.subjectId}:${ft.chapterId}`;
  const prev = getChapterFocusStat(state, ft.subjectId, ft.chapterId);
  state.focusStore.byChapter[key] = {
    totalMinutes: prev.totalMinutes + actualMin,
    sessionsCount: prev.sessionsCount + 1,
    lastFocusedAt: Date.now(),
  };
  state.focusStore.history.unshift({
    id: `foc_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    subjectId: ft.subjectId,
    chapterId: ft.chapterId,
    chapterTitle: ft.chapterTitle || `Ch ${ft.chapterId}`,
    plannedMin: ft.durationMin,
    actualMin,
    completed: autoCompleted,
    endedAt: Date.now(),
  });
  state.focusStore.history = state.focusStore.history.slice(0, 50);
  persistFocusTrackerStore(deps);
  deps.recordTodayStudyActivity();
  void deps.syncMyStudyXpWeb();
  ft.remainingSec = ft.durationMin * 60;
  ft.elapsedSec = 0;
  if (autoCompleted) playFocusCompleteChime();
  deps.triggerCompletionPop(
    ui(`Focus Session Logged: +${actualMin}m on Ch ${ft.chapterId}`, `फ़ोकस सेशन लॉग हुआ: अध्याय ${ft.chapterId} में +${actualMin} मिनट`),
  );
  deps.renderApp();
}

export function startFocusCountdown(
  deps: FocusTrackerDeps,
  subjectId: string,
  chapterId: number,
  chapterTitle: string,
): void {
  const { state } = deps;
  const ft = state.focusTimer;
  if (!ft.running) {
    if (ft.elapsedSec === 0 || ft.subjectId !== subjectId || ft.chapterId !== chapterId) {
      ft.subjectId = subjectId;
      ft.chapterId = chapterId;
      ft.chapterTitle = chapterTitle;
      if (ft.remainingSec <= 0 || ft.remainingSec > ft.durationMin * 60) {
        ft.remainingSec = ft.durationMin * 60;
      }
    }
    ft.running = true;
    try {
      deps.getNativeBridge()?.setFocusTimerActive?.(true);
    } catch {
      // ignore bridge error
    }
    ft.handle = window.setInterval(() => {
      if (!state.focusTimer.running) {
        stopFocusTimerInterval(deps);
        return;
      }
      state.focusTimer.remainingSec = Math.max(0, state.focusTimer.remainingSec - 1);
      state.focusTimer.elapsedSec += 1;
      updateFocusTimerDomLive(state);
      if (state.focusTimer.remainingSec <= 0) {
        logChapterFocusSession(deps, true);
      }
    }, 1000);
    deps.renderApp();
  }
}

export function renderChapterFocusBarHtml(
  deps: Pick<FocusTrackerDeps, 'state' | 'ui'>,
  subjectId: string,
  chapterId: number,
  chapterTitle: string,
): string {
  const { state, ui } = deps;
  const ft = state.focusTimer;
  if (!ft.running && ft.elapsedSec === 0) {
    ft.subjectId = subjectId;
    ft.chapterId = chapterId;
    ft.chapterTitle = chapterTitle;
  }
  const activeSub = ft.running || ft.elapsedSec > 0 ? ft.subjectId : subjectId;
  const activeCh = ft.running || ft.elapsedSec > 0 ? ft.chapterId : chapterId;
  const activeTitle = ft.running || ft.elapsedSec > 0 ? ft.chapterTitle || chapterTitle : chapterTitle;
  const stat = getChapterFocusStat(state, activeSub, activeCh);
  const todayMin = getTodayFocusMinutesTotal(state);
  const totalSec = Math.max(1, ft.durationMin * 60);
  const progressRatio = Math.min(1, Math.max(0.02, (totalSec - ft.remainingSec) / totalSec));
  const chapterLogs = state.focusStore.history.filter(
    (h) => h.subjectId === activeSub && h.chapterId === activeCh,
  );
  const recentLogs = chapterLogs.length ? chapterLogs.slice(0, 8) : state.focusStore.history.slice(0, 8);
  const presets = [15, 25, 45, 60];

  return `
    <section class="focus-session-bar ${ft.running ? 'is-running' : ''}" aria-label="${ui('Chapter Focus Countdown Timer', 'अध्याय फ़ोकस टाइमर')}" data-focus-sub="${esc(activeSub)}" data-focus-ch="${activeCh}" data-focus-title="${esc(activeTitle)}">
      <div class="focus-top-row">
        <div class="focus-left-meta">
          <div class="focus-title">${ui('Chapter Focus Session', 'अध्याय फ़ोकस सेशन')} · ${esc(activeTitle)}</div>
          <div class="focus-sub-meta">
            <span>${ui('Chapter Total', 'अध्याय कुल')}: <strong>${stat.totalMinutes}m</strong> (${stat.sessionsCount} ${ui('sessions', 'सेशन')})</span>
            <span aria-hidden="true">·</span>
            <span>${ui('Today', 'आज')}: <strong>${todayMin}m</strong></span>
            ${ft.running ? `<span aria-hidden="true">·</span><span style="color:var(--brand-dark);font-weight:700;">${ui('Active', 'सक्रिय')}</span>` : ''}
          </div>
        </div>
        <div class="focus-clock-group">
          <div class="focus-clock-readout ${ft.running ? 'running' : ''} ${ft.remainingSec > 0 && ft.remainingSec <= 60 ? 'low' : ''}" data-focus-clock-el>${formatFocusClock(ft.remainingSec)}</div>
          <button type="button" class="btn ${ft.running ? 'btn-warn' : 'btn-primary'} btn-sm" id="btnFocusStartPause">
            ${ft.running ? `⏸ ${ui('Pause', 'रोकें')}` : ft.elapsedSec > 0 ? `▶ ${ui('Resume', 'जारी रखें')}` : `▶ ${ui('Start Focus', 'फ़ोकस शुरू करें')}`}
          </button>
        </div>
      </div>

      <div class="focus-progress-track">
        <div class="focus-progress-fill" data-focus-progress-el style="transform:scaleX(${progressRatio});"></div>
      </div>

      <div class="focus-controls-row">
        <div class="focus-preset-group" role="group" aria-label="${ui('Session Duration', 'सेशन अवधि')}">
          ${presets
            .map(
              (m) =>
                `<button type="button" class="focus-preset-btn ${ft.durationMin === m ? 'active' : ''}" data-focus-preset="${m}">${m}m</button>`,
            )
            .join('')}
        </div>
        <div class="focus-action-btns">
          ${ft.elapsedSec >= 30 ? `<button type="button" class="btn btn-ok btn-sm" id="btnFocusLogNow">✓ ${ui('Complete & Log', 'लॉग करें')}</button>` : ''}
          <button type="button" class="btn btn-sm" id="btnFocusReset" title="${ui('Reset Countdown', 'टाइमर रीसेट करें')}">↺ ${ui('Reset', 'रीसेट')}</button>
          <button type="button" class="btn btn-sm" id="btnFocusToggleLog">${ft.logOpen ? '▴' : '▾'} ${ui('Session Log', 'सेशन लॉग')} (${state.focusStore.history.length})</button>
        </div>
      </div>

      ${
        ft.logOpen
          ? `<div class="focus-log-panel">
              <div class="focus-log-head">
                <span>${chapterLogs.length ? ui('Logged Sessions for This Chapter', 'इस अध्याय के फ़ोकस सेशन') : ui('Recent Chapter Focus Sessions', 'हाल के अध्याय फ़ोकस सेशन')}</span>
                ${state.focusStore.history.length > 0 ? `<button type="button" class="btn btn-sm" id="btnFocusClearLog">${ui('Clear Log', 'साफ़ करें')}</button>` : ''}
              </div>
              ${
                recentLogs.length === 0
                  ? `<div style="font-size:11.6px;color:var(--muted);">${ui('Start a countdown above to log your first focused NCERT revision session.', 'अपना पहला NCERT फ़ोकस सेशन लॉग करने के लिए ऊपर टाइमर शुरू करें।')}</div>`
                  : `<div class="focus-log-list">
                      ${recentLogs
                        .map((entry) => {
                          const dt = new Date(entry.endedAt);
                          const timeLbl = dt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
                          const dateLbl = dt.toLocaleDateString([], { month: 'short', day: 'numeric' });
                          return `<div class="focus-log-row">
                            <span style="min-width:0;flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(entry.chapterTitle)} · ${esc(dateLbl)}, ${esc(timeLbl)}</span>
                            <span style="font-weight:800;color:${entry.completed ? 'var(--ok)' : 'var(--brand-dark)'};white-space:nowrap;">${entry.completed ? '✓' : '·'} ${entry.actualMin}m / ${entry.plannedMin}m</span>
                          </div>`;
                        })
                        .join('')}
                    </div>`
              }
            </div>`
          : ''
      }
    </section>
  `;
}

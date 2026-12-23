// Speech / podcast / TTS helpers extracted from src/main.ts (main.ts module
// split 2.2, docs/MAIN-TS-MODULE-SPLIT-PLAN.md). Function bodies are moved
// verbatim; every shell dependency arrives through SpeechTtsDeps. Eager import
// on purpose: delegated bindings in main.ts and the revision tab call these.
import type { ChapterModel } from '@shared/types/appTypes';
import { esc, sanitizeMathText } from '@shared/utils/mathSanitizer';
import { isUrduSubjectId } from '@shared/utils/subjectScopeShared';
import { resolveMcqOptions, resolveMcqQuestion } from '@shared/utils/bsebBlueprint';
import { containsUrduScript, saveSettings } from './storage/settingsStore';
import { triggerCompletionPop } from '../ui/notesRenderer';
import type { AppState, SpeechTtsShellFns } from '../main';

export type SpeechTtsState = Pick<
  AppState,
  | 'activeChapterId'
  | 'activeSubjectId'
  | 'chapterPodcast'
  | 'settings'
  | 'subjectCache'
  | 'ttsActiveSource'
  | 'ttsPlaying'
>;

export interface SpeechTtsDeps extends SpeechTtsShellFns {
  state: SpeechTtsState;
}

export function stopSpeechReadAloud(deps: SpeechTtsDeps, skipRender = false): void {
  const { getNativeBridge, renderApp, state } = deps;
  state.ttsPlaying = false;
  state.ttsActiveSource = '';
  try {
    const bridge = getNativeBridge();
    if (bridge && typeof bridge.stopSpeaking === 'function') {
      bridge.stopSpeaking();
    }
  } catch {
    // ignore native TTS stop error
  }
  try {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  } catch {
    // ignore WebView speech unavailability
  }
  if (!skipRender) renderApp();
}

export function setTtsSpeechRate(deps: SpeechTtsDeps, rate: number): void {
  const { renderApp, state } = deps;
  const cleanRate = [0.85, 1.0, 1.25, 1.5].includes(rate) ? rate : 1.0;
  state.settings.ttsSpeechRate = cleanRate;
  saveSettings(state.settings);
  renderApp();
}

export function speakTextOffline(deps: SpeechTtsDeps, rawText: string, langHint = '', sourceId = 'general'): void {
  const { getNativeBridge, isFeatureActive, renderApp, state } = deps;
  if (!isFeatureActive('voice_tts')) {
    stopSpeechReadAloud(deps);
    return;
  }
  const cleaned = sanitizeMathText(String(rawText || ''), false)
    /* eslint-disable no-misleading-character-class -- emoji/surrogate ranges are matched as UTF-16 code units by design */
    .replace(/[\uD83C-\uDBFF\uDC00-\uDFFF]+/g, ' ')
    .replace(/[•▪▸★☆✓✕⚡📌🎯💡🪜🏠📐📷🔊🤖]+/g, ' ')
    /* eslint-enable no-misleading-character-class */
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) {
    stopSpeechReadAloud(deps);
    return;
  }

  const resolvedLang = langHint
    ? langHint
    : containsUrduScript(cleaned)
      ? 'ur-PK'
      : /[\u0900-\u097F]/.test(cleaned)
        ? 'hi-IN'
        : 'en-IN';
  const rate = state.settings.ttsSpeechRate || 1.0;

  state.ttsPlaying = true;
  state.ttsActiveSource = sourceId;
  renderApp();

  const bridge = getNativeBridge();
  if (bridge && typeof bridge.speakText === 'function') {
    try {
      bridge.speakText(cleaned, resolvedLang, rate);
      return;
    } catch {
      // fall through to Web SpeechSynthesis
    }
  }

  try {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      state.ttsPlaying = false;
      state.ttsActiveSource = '';
      renderApp();
      return;
    }
    window.speechSynthesis.cancel();
    const chunks: string[] = [];
    let cursor = 0;
    const maxChunk = 1200;
    while (cursor < cleaned.length) {
      let end = Math.min(cleaned.length, cursor + maxChunk);
      if (end < cleaned.length) {
        const lastPunct = Math.max(
          cleaned.lastIndexOf('।', end),
          cleaned.lastIndexOf('.', end),
          cleaned.lastIndexOf('?', end),
          cleaned.lastIndexOf('؟', end),
        );
        if (lastPunct > cursor + 240) end = lastPunct + 1;
      }
      const part = cleaned.slice(cursor, end).trim();
      if (part) chunks.push(part);
      cursor = end;
    }
    const voices = window.speechSynthesis.getVoices?.() || [];
    const prefPrefix = resolvedLang.slice(0, 2).toLowerCase();
    const matchedVoice =
      voices.find((v) => v.lang.toLowerCase().startsWith(resolvedLang.toLowerCase())) ||
      voices.find((v) => v.lang.toLowerCase().startsWith(prefPrefix)) ||
      (prefPrefix === 'ur' ? voices.find((v) => v.lang.toLowerCase().startsWith('hi')) : undefined);

    chunks.forEach((part, idx) => {
      const utter = new SpeechSynthesisUtterance(part);
      utter.lang = resolvedLang;
      utter.rate = rate;
      if (matchedVoice) utter.voice = matchedVoice;
      if (idx === chunks.length - 1) {
        utter.onend = () => {
          if (sourceId === 'chapter_podcast' && state.chapterPodcast.playing && !state.chapterPodcast.paused) {
            advanceChapterPodcastItem(deps);
            return;
          }
          state.ttsPlaying = false;
          state.ttsActiveSource = '';
          renderApp();
        };
        utter.onerror = () => {
          state.ttsPlaying = false;
          state.ttsActiveSource = '';
          if (sourceId === 'chapter_podcast') {
            state.chapterPodcast.playing = false;
            state.chapterPodcast.paused = false;
          }
          renderApp();
        };
      }
      window.speechSynthesis.speak(utter);
    });
  } catch {
    state.ttsPlaying = false;
    state.ttsActiveSource = '';
    if (sourceId === 'chapter_podcast') {
      state.chapterPodcast.playing = false;
      state.chapterPodcast.paused = false;
    }
    renderApp();
  }
}

export function buildChapterPodcastItems(deps: SpeechTtsDeps, subjectId: string, ch: ChapterModel | undefined): Array<{ label: string; text: string; lang: string }> {
  const { ui, useEnglishFor } = deps;
  if (!ch) return [];
  const isUr = isUrduSubjectId(subjectId);
  const useEn = useEnglishFor(subjectId);
  const lang = isUr ? 'ur-PK' : useEn ? 'en-IN' : 'hi-IN';
  const items: Array<{ label: string; text: string; lang: string }> = [];

  const title = isUr ? ch.titleHindi : useEn ? ch.titleEnglish || ch.titleHindi : ch.titleHindi;
  const overview = useEn && ch.overviewEn ? ch.overviewEn : ch.overview;
  if (overview) {
    items.push({
      label: ui('Chapter Overview', 'अध्याय परिचय'),
      text: `${title}. ${overview}`,
      lang,
    });
  }

  const facts = useEn && ch.importantFactsEn?.length ? ch.importantFactsEn : ch.importantFacts || [];
  facts.slice(0, 12).forEach((fact, idx) => {
    const clean = String(fact || '').trim();
    if (clean) {
      items.push({
        label: ui(`VVI Fact #${idx + 1}`, `VVI तथ्य #${idx + 1}`),
        text: clean,
        lang,
      });
    }
  });

  const groups = useEn && ch.keyPointGroupsEn?.length ? ch.keyPointGroupsEn : ch.keyPointGroups || [];
  groups.slice(0, 8).forEach((g) => {
    const pts = (g.points || []).filter(Boolean).slice(0, 4);
    if (pts.length > 0) {
      items.push({
        label: String(g.heading || ui('Key Concept', 'मुख्य अवधारणा')).slice(0, 44),
        text: `${g.heading}. ${pts.join('. ')}`,
        lang,
      });
    }
  });

  const expMcqs = ch.expected2027?.mcqs || ch.mcqs || [];
  expMcqs.slice(0, 6).forEach((m, idx) => {
    const q = resolveMcqQuestion(m, useEn);
    const opts = resolveMcqOptions(m, useEn);
    const ans = opts[m.correctIndex] || '';
    if (q && ans) {
      items.push({
        label: ui(`Board VVI Q${idx + 1}`, `बोर्ड VVI प्रश्न ${idx + 1}`),
        text: `${q}. ${useEn ? 'Correct answer:' : isUr ? 'درست جواب:' : 'सही उत्तर:'} ${ans}`,
        lang,
      });
    }
  });

  return items;
}

export function playChapterPodcastAt(deps: SpeechTtsDeps, index: number): void {
  const { state } = deps;
  const pod = state.chapterPodcast;
  if (!pod.items.length) {
    stopChapterPodcast(deps);
    return;
  }
  const safeIdx = Math.max(0, Math.min(pod.items.length - 1, index));
  pod.index = safeIdx;
  pod.playing = true;
  pod.paused = false;
  state.settings.ttsSpeechRate = pod.rate;
  const item = pod.items[safeIdx];
  speakTextOffline(deps, item.text, item.lang, 'chapter_podcast');
}

export function advanceChapterPodcastItem(deps: SpeechTtsDeps): void {
  const { renderApp, state, ui } = deps;
  const pod = state.chapterPodcast;
  if (!pod.playing || pod.paused) return;
  if (pod.index + 1 < pod.items.length) {
    playChapterPodcastAt(deps, pod.index + 1);
  } else {
    pod.playing = false;
    pod.paused = false;
    pod.index = 0;
    state.ttsPlaying = false;
    state.ttsActiveSource = '';
    triggerCompletionPop(ui('🎧 Chapter Audio Revision Complete!', '🎧 अध्याय ऑडियो रिवीज़न पूर्ण!'));
    renderApp();
  }
}

export function stopChapterPodcast(deps: SpeechTtsDeps, skipRender = false): void {
  const { renderApp, state } = deps;
  state.chapterPodcast.playing = false;
  state.chapterPodcast.paused = false;
  stopSpeechReadAloud(deps, true);
  if (!skipRender) renderApp();
}

export function toggleChapterPodcast(deps: SpeechTtsDeps, subjectId: string, ch: ChapterModel | undefined): void {
  const { renderApp, state } = deps;
  if (!ch) return;
  const pod = state.chapterPodcast;
  const isSameChapter = pod.subjectId === subjectId && pod.chapterId === ch.id && pod.items.length > 0;
  if (isSameChapter && pod.playing && !pod.paused) {
    // Pause
    pod.paused = true;
    pod.playing = false;
    stopSpeechReadAloud(deps, true);
    renderApp();
    return;
  }
  if (!isSameChapter) {
    const items = buildChapterPodcastItems(deps, subjectId, ch);
    if (!items.length) return;
    pod.subjectId = subjectId;
    pod.chapterId = ch.id;
    pod.items = items;
    pod.index = 0;
  }
  playChapterPodcastAt(deps, pod.index);
}

export function setChapterPodcastSpeed(deps: SpeechTtsDeps, rate: 1.0 | 1.25 | 1.5): void {
  const { renderApp, state } = deps;
  state.chapterPodcast.rate = rate;
  state.settings.ttsSpeechRate = rate;
  saveSettings(state.settings);
  if (state.chapterPodcast.playing && !state.chapterPodcast.paused) {
    playChapterPodcastAt(deps, state.chapterPodcast.index);
  } else {
    renderApp();
  }
}

export function renderChapterPodcastCardHtml(deps: SpeechTtsDeps, subjectId: string, ch: ChapterModel | undefined): string {
  const { state, ui } = deps;
  if (!ch) return '';
  const pod = state.chapterPodcast;
  const isThisChapter = pod.subjectId === subjectId && pod.chapterId === ch.id && pod.items.length > 0;
  const previewItems = isThisChapter ? pod.items : buildChapterPodcastItems(deps, subjectId, ch);
  if (previewItems.length === 0) return '';
  const totalPts = previewItems.length;
  const currentIdx = isThisChapter ? Math.min(pod.index, totalPts - 1) : 0;
  const isPlayingHere = isThisChapter && pod.playing && !pod.paused;
  const isPausedHere = isThisChapter && pod.paused;
  const currentItem = previewItems[currentIdx];
  const progressPct = isThisChapter
    ? Math.round(((currentIdx + (isPlayingHere ? 1 : 0)) / Math.max(1, totalPts)) * 100)
    : 0;
  const speeds: Array<1.0 | 1.25 | 1.5> = [1.0, 1.25, 1.5];

  return `
    <div class="podcast-player-card ${isPlayingHere ? 'is-playing' : ''}" role="region" aria-label="${ui('Hands-Free Chapter Audio Podcast', 'हैंड्स-फ्री अध्याय ऑडियो पॉडकास्ट')}">
      <div class="podcast-player-top">
        <div class="podcast-player-head">
          <span class="podcast-icon-badge" aria-hidden="true">${isPlayingHere ? '🔊' : '🎧'}</span>
          <div class="podcast-titles">
            <div class="podcast-title-row">
              <span class="podcast-title">${ui('Listen Chapter · Hands-Free VVI Podcast', 'अध्याय सुनें · हैंड्स-फ्री VVI पॉडकास्ट')}</span>
              <span class="podcast-count-pill">${currentIdx + 1} / ${totalPts} ${ui('VVI Pts', 'VVI बिंदु')}</span>
            </div>
            <div class="podcast-sub">
              ${
                isPlayingHere || isPausedHere
                  ? `${isPlayingHere ? '▶' : '⏸'} <strong>${esc(currentItem?.label || '')}:</strong> ${esc((currentItem?.text || '').slice(0, 72))}${(currentItem?.text || '').length > 72 ? '…' : ''}`
                  : ui('Play all chapter VVI facts, key concepts & expected board answers offline', 'अध्याय के सभी VVI तथ्य, मुख्य बिंदु और संभावित उत्तर ऑफ़लाइन सुनें')
              }
            </div>
          </div>
        </div>
        <div class="podcast-speed-group" role="group" aria-label="${ui('Audio Playback Speed', 'ऑडियो गति')}">
          ${speeds
            .map(
              (spd) => `
              <button type="button" class="podcast-speed-btn ${Math.abs(pod.rate - spd) < 0.05 ? 'active' : ''}" data-podcast-speed="${spd}">${spd === 1 ? '1.0x' : `${spd}x`}</button>
            `,
            )
            .join('')}
        </div>
      </div>

      <div class="podcast-progress-track" aria-hidden="true">
        <div class="podcast-progress-fill" style="width:${progressPct}%;"></div>
      </div>

      <div class="podcast-controls-row">
        <button type="button" class="btn btn-sm podcast-ctl-btn" id="btnPodcastPrev" ${!isThisChapter || currentIdx <= 0 ? 'disabled' : ''}>⏮ ${ui('Prev', 'पिछला')}</button>
        <button type="button" class="btn btn-primary btn-sm podcast-play-btn" id="btnPodcastPlayToggle">
          ${isPlayingHere ? `⏸ ${ui('Pause', 'रोकें')}` : isPausedHere ? `▶ ${ui('Resume VVI Audio', 'जारी रखें')}` : `🎧 ${ui('Play All VVI Points', 'सभी VVI बिंदु सुनें')}`}
        </button>
        <button type="button" class="btn btn-sm podcast-ctl-btn" id="btnPodcastNext" ${!isThisChapter || currentIdx >= totalPts - 1 ? 'disabled' : ''}>${ui('Next', 'अगला')} ⏭</button>
        ${isPlayingHere || isPausedHere ? `<button type="button" class="btn btn-sm podcast-stop-btn" id="btnPodcastStop">⏹ ${ui('Stop', 'बंद')}</button>` : ''}
      </div>
    </div>
  `;
}

export function buildActiveChapterNotesSpeechText(deps: SpeechTtsDeps): string {
  const { state, useEnglishFor } = deps;
  const sub = state.subjectCache.get(state.activeSubjectId);
  if (!sub) return '';
  const ch = sub.chapters.find((c) => c.id === state.activeChapterId) || sub.chapters[0];
  if (!ch) return '';
  const useEn = useEnglishFor(sub.id);
  const parts: string[] = [];
  parts.push(useEn ? ch.titleEnglish || ch.titleHindi : ch.titleHindi);
  const overview = useEn && ch.overviewEn ? ch.overviewEn : ch.overview;
  if (overview) parts.push(overview);
  const groups = useEn && ch.keyPointGroupsEn?.length ? ch.keyPointGroupsEn : ch.keyPointGroups || [];
  groups.forEach((g) => {
    parts.push(`${g.heading}. ${(g.points || []).join('. ')}`);
  });
  const facts = useEn && ch.importantFactsEn?.length ? ch.importantFactsEn : ch.importantFacts || [];
  if (facts.length) {
    parts.push(facts.join('. '));
  }
  return parts.join('. ');
}

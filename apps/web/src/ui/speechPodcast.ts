// Offline TTS, Hands-Free Chapter Audio Podcast, Notes Read-Aloud & QR AutoPlay
// extracted from src/main.ts.
import type { ChapterModel, StoredSettings } from '@shared/types/appTypes';
import { resolveMcqOptions, resolveMcqQuestion } from '@shared/utils/bsebBlueprint';
import { esc, sanitizeMathText } from '@shared/utils/mathSanitizer';
import { isUrduSubjectId } from '@shared/utils/subjectScopeShared';
import type { AppState } from '../main';

export type SpeechPodcastState = Pick<
  AppState,
  | 'activeChapterId'
  | 'activeSubjectId'
  | 'chapterPodcast'
  | 'qrAutoPlayHandle'
  | 'qrAutoPlayIdx'
  | 'qrAutoPlayRunning'
  | 'qrAutoPlaySpeedMs'
  | 'qrAutoPlayVoice'
  | 'qrMode'
  | 'qrSubjectId'
  | 'settings'
  | 'subjectCache'
  | 'tab'
  | 'ttsActiveSource'
  | 'ttsPlaying'
>;

export interface SpeechPodcastDeps {
  state: SpeechPodcastState;
  containsUrduScript: (_text: string) => boolean;
  getNativeBridge: () =>
    | {
        speakText?: (_text: string, _lang: string, _rate: number) => void;
        stopSpeaking?: () => void;
      }
    | undefined;
  isFeatureActive: (_id: 'voice_tts') => boolean;
  renderApp: () => void;
  saveSettings: (_s: StoredSettings) => void;
  triggerCompletionPop: (_label: string) => void;
  ui: (_en: string, _hi: string) => string;
  useEnglishFor: (_subjectId: string) => boolean;
}

export function stopSpeechReadAloud(deps: SpeechPodcastDeps, skipRender = false): void {
  deps.state.ttsPlaying = false;
  deps.state.ttsActiveSource = '';
  try {
    const bridge = deps.getNativeBridge();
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
  if (!skipRender) deps.renderApp();
}

export function setTtsSpeechRate(deps: SpeechPodcastDeps, rate: number): void {
  const cleanRate = [0.85, 1.0, 1.25, 1.5].includes(rate) ? rate : 1.0;
  deps.state.settings.ttsSpeechRate = cleanRate;
  deps.saveSettings(deps.state.settings);
  deps.renderApp();
}

export function speakTextOffline(
  deps: SpeechPodcastDeps,
  rawText: string,
  langHint = '',
  sourceId = 'general',
): void {
  const { state } = deps;
  if (!deps.isFeatureActive('voice_tts')) {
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
    : deps.containsUrduScript(cleaned)
      ? 'ur-PK'
      : /[\u0900-\u097F]/.test(cleaned)
        ? 'hi-IN'
        : 'en-IN';
  const rate = state.settings.ttsSpeechRate || 1.0;

  state.ttsPlaying = true;
  state.ttsActiveSource = sourceId;
  deps.renderApp();

  const bridge = deps.getNativeBridge();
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
      deps.renderApp();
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
          deps.renderApp();
        };
        utter.onerror = () => {
          state.ttsPlaying = false;
          state.ttsActiveSource = '';
          if (sourceId === 'chapter_podcast') {
            state.chapterPodcast.playing = false;
            state.chapterPodcast.paused = false;
          }
          deps.renderApp();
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
    deps.renderApp();
  }
}

export function buildChapterPodcastItems(
  deps: Pick<SpeechPodcastDeps, 'ui' | 'useEnglishFor'>,
  subjectId: string,
  ch: ChapterModel | undefined,
): Array<{ label: string; text: string; lang: string }> {
  if (!ch) return [];
  const { ui, useEnglishFor } = deps;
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

export function playChapterPodcastAt(deps: SpeechPodcastDeps, index: number): void {
  const pod = deps.state.chapterPodcast;
  if (!pod.items.length) {
    stopChapterPodcast(deps);
    return;
  }
  const safeIdx = Math.max(0, Math.min(pod.items.length - 1, index));
  pod.index = safeIdx;
  pod.playing = true;
  pod.paused = false;
  deps.state.settings.ttsSpeechRate = pod.rate;
  const item = pod.items[safeIdx];
  speakTextOffline(deps, item.text, item.lang, 'chapter_podcast');
}

export function advanceChapterPodcastItem(deps: SpeechPodcastDeps): void {
  const pod = deps.state.chapterPodcast;
  if (!pod.playing || pod.paused) return;
  if (pod.index + 1 < pod.items.length) {
    playChapterPodcastAt(deps, pod.index + 1);
  } else {
    pod.playing = false;
    pod.paused = false;
    pod.index = 0;
    deps.state.ttsPlaying = false;
    deps.state.ttsActiveSource = '';
    deps.triggerCompletionPop(deps.ui('🎧 Chapter Audio Revision Complete!', '🎧 अध्याय ऑडियो रिवीज़न पूर्ण!'));
    deps.renderApp();
  }
}

export function stopChapterPodcast(deps: SpeechPodcastDeps, skipRender = false): void {
  deps.state.chapterPodcast.playing = false;
  deps.state.chapterPodcast.paused = false;
  stopSpeechReadAloud(deps, true);
  if (!skipRender) deps.renderApp();
}

export function toggleChapterPodcast(
  deps: SpeechPodcastDeps,
  subjectId: string,
  ch: ChapterModel | undefined,
): void {
  if (!ch) return;
  const pod = deps.state.chapterPodcast;
  const isSameChapter = pod.subjectId === subjectId && pod.chapterId === ch.id && pod.items.length > 0;
  if (isSameChapter && pod.playing && !pod.paused) {
    pod.paused = true;
    pod.playing = false;
    stopSpeechReadAloud(deps, true);
    deps.renderApp();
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

export function setChapterPodcastSpeed(deps: SpeechPodcastDeps, rate: 1.0 | 1.25 | 1.5): void {
  deps.state.chapterPodcast.rate = rate;
  deps.state.settings.ttsSpeechRate = rate;
  deps.saveSettings(deps.state.settings);
  if (deps.state.chapterPodcast.playing && !deps.state.chapterPodcast.paused) {
    playChapterPodcastAt(deps, deps.state.chapterPodcast.index);
  } else {
    deps.renderApp();
  }
}

export function renderChapterPodcastCardHtml(
  deps: Pick<SpeechPodcastDeps, 'state' | 'ui' | 'useEnglishFor'>,
  subjectId: string,
  ch: ChapterModel | undefined,
): string {
  if (!ch) return '';
  const { state, ui } = deps;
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

export function buildActiveChapterNotesSpeechText(
  deps: Pick<SpeechPodcastDeps, 'state' | 'useEnglishFor'>,
): string {
  const sub = deps.state.subjectCache.get(deps.state.activeSubjectId);
  if (!sub) return '';
  const ch = sub.chapters.find((c) => c.id === deps.state.activeChapterId) || sub.chapters[0];
  if (!ch) return '';
  const useEn = deps.useEnglishFor(sub.id);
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

export function speakAutoPlayItem(
  deps: SpeechPodcastDeps,
  item?: { lead: string; detail: string },
): void {
  if (!deps.state.qrAutoPlayVoice || !item) return;
  const text = `${sanitizeMathText(item.lead, false)}. ${sanitizeMathText(item.detail, false)}`;
  const lang = isUrduSubjectId(deps.state.qrSubjectId)
    ? 'ur-PK'
    : deps.useEnglishFor(deps.state.qrSubjectId)
      ? 'en-IN'
      : 'hi-IN';
  speakTextOffline(deps, text, lang, 'autoplay');
}

export function stopQrAutoPlay(deps: SpeechPodcastDeps): void {
  if (deps.state.qrAutoPlayHandle !== null) {
    window.clearInterval(deps.state.qrAutoPlayHandle);
    deps.state.qrAutoPlayHandle = null;
  }
  deps.state.qrAutoPlayRunning = false;
  stopSpeechReadAloud(deps, true);
}

export function startQrAutoPlay(
  deps: SpeechPodcastDeps,
  stream: Array<{ tag: string; lead: string; detail: string }>,
): void {
  stopQrAutoPlay(deps);
  const totalItems = stream.length;
  if (totalItems <= 1) return;
  deps.state.qrAutoPlayRunning = true;
  speakAutoPlayItem(deps, stream[deps.state.qrAutoPlayIdx % totalItems]);
  deps.state.qrAutoPlayHandle = window.setInterval(() => {
    if (!deps.state.qrAutoPlayRunning || deps.state.tab !== 'revision' || deps.state.qrMode !== 'autoplay') {
      stopQrAutoPlay(deps);
      return;
    }
    deps.state.qrAutoPlayIdx = (deps.state.qrAutoPlayIdx + 1) % totalItems;
    speakAutoPlayItem(deps, stream[deps.state.qrAutoPlayIdx]);
    deps.renderApp();
  }, deps.state.qrAutoPlaySpeedMs);
}

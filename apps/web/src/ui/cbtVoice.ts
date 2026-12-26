import type { AppState } from '../main';
import { isUrduSubjectId } from '@shared/utils/subjectScopeShared';
import { countAnswerWords } from './cbtHelpers';

export interface WebSpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onstart: (() => void) | null;
  onresult: ((_ev: { resultIndex: number; results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void) | null;
  onerror: ((_ev: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export interface CbtVoiceDeps {
  state: Pick<
    AppState,
    'activeTest' | 'analytics' | 'cbtVoiceActiveKey' | 'cbtVoiceInterim' | 'cbtVoiceLang' | 'cbtVoiceStatus'
  >;
  getEffectiveCbtLang: (_subjectId: string) => 'hi' | 'en' | 'both';
  containsUrduScript: (_text: string) => boolean;
  persistAnalytics: () => void;
  renderApp: () => void;
  ui: (_en: string, _hi: string) => string;
  getNativeBridge: () => {
    startVoiceDictation?: (_cbId: string, _lang: string) => void;
    stopVoiceDictation?: () => void;
  } | undefined;
}

let activeWebSpeechRec: WebSpeechRecognitionLike | null = null;

export function resolveCbtVoiceLangCode(deps: CbtVoiceDeps, subjectId: string): string {
  if (deps.state.cbtVoiceLang !== 'auto') return deps.state.cbtVoiceLang;
  if (isUrduSubjectId(subjectId)) return 'ur-PK';
  if (subjectId === 'english' || deps.getEffectiveCbtLang(subjectId) === 'en') return 'en-IN';
  return 'hi-IN';
}

export function appendDictatedTranscriptToDraft(
  deps: CbtVoiceDeps,
  cbId: string,
  transcript: string,
): void {
  const cleaned = (transcript || '').replace(/\s+/g, ' ').trim();
  const t = deps.state.activeTest;
  if (!t || t.submitted || !cleaned) return;
  const isShort = cbId.startsWith('short_');
  const isLong = cbId.startsWith('long_');
  if (!isShort && !isLong) return;
  const idx = Number(cbId.slice(isShort ? 6 : 5));
  if (!Number.isFinite(idx)) return;
  const map = isShort ? t.shortDrafts : t.longDrafts;
  const prev = (map[idx] || '').trim();
  const sep = prev ? (/[।.?!؟\n]$/.test(prev) ? ' ' : ' ') : '';
  const nextVal = prev ? `${prev}${sep}${cleaned}` : cleaned;
  map[idx] = nextVal;
  deps.state.analytics.resumableTest = t;
  deps.persistAnalytics();

  const ta = document.querySelector<HTMLTextAreaElement>(
    isShort ? `[data-short-draft="${idx}"]` : `[data-long-draft="${idx}"]`,
  );
  if (ta) {
    ta.value = nextVal;
    if (deps.containsUrduScript(nextVal) || isUrduSubjectId(t.subjectId)) {
      ta.dir = 'rtl';
      ta.lang = 'ur';
      ta.classList.add('rtl-urdu');
    }
  }
  const wcEl = document.getElementById('cbtWordCount');
  if (wcEl) {
    wcEl.textContent = `${countAnswerWords(nextVal)} ${deps.ui('words', 'शब्द')}`;
  }
}

export function stopCbtVoiceDictation(deps: CbtVoiceDeps, silent = false): void {
  const wasActive = Boolean(deps.state.cbtVoiceActiveKey);
  deps.state.cbtVoiceActiveKey = '';
  deps.state.cbtVoiceInterim = '';
  if (activeWebSpeechRec) {
    try {
      activeWebSpeechRec.onend = null;
      activeWebSpeechRec.stop();
    } catch {
      // ignore
    }
    activeWebSpeechRec = null;
  }
  try {
    deps.getNativeBridge()?.stopVoiceDictation?.();
  } catch {
    // ignore
  }
  if (!silent && wasActive) {
    deps.state.cbtVoiceStatus = '';
    deps.renderApp();
  }
}

export function startCbtVoiceDictation(deps: CbtVoiceDeps, cbId: string): void {
  const { state, ui } = deps;
  const t = state.activeTest;
  if (!t || t.submitted) return;
  if (state.cbtVoiceActiveKey === cbId) {
    stopCbtVoiceDictation(deps, false);
    return;
  }
  stopCbtVoiceDictation(deps, true);
  const langCode = resolveCbtVoiceLangCode(deps, t.subjectId);
  state.cbtVoiceActiveKey = cbId;
  state.cbtVoiceInterim = '';
  state.cbtVoiceStatus = ui('Listening… speak clearly', 'सुन रहे हैं… साफ़ बोलें');

  const bridge = deps.getNativeBridge();
  if (bridge && typeof bridge.startVoiceDictation === 'function') {
    try {
      bridge.startVoiceDictation(cbId, langCode);
      deps.renderApp();
      return;
    } catch {
      // fall through to Web Speech API
    }
  }

  const winSpeech = window as unknown as {
    SpeechRecognition?: new () => WebSpeechRecognitionLike;
    webkitSpeechRecognition?: new () => WebSpeechRecognitionLike;
  };
  const Ctor = winSpeech.SpeechRecognition || winSpeech.webkitSpeechRecognition;
  if (!Ctor) {
    state.cbtVoiceActiveKey = '';
    state.cbtVoiceStatus = ui(
      'Voice dictation requires Chrome/Edge or the Android APK. Type or use Photo/Scan instead.',
      'बोलकर लिखने के लिए Chrome/Edge या Android ऐप आवश्यक है। कृपया टाइप करें या फ़ोटो स्कैन करें।',
    );
    deps.renderApp();
    return;
  }

  try {
    const rec = new Ctor();
    rec.lang = langCode;
    rec.continuous = true;
    rec.interimResults = true;
    rec.onstart = () => {
      state.cbtVoiceActiveKey = cbId;
      state.cbtVoiceStatus = ui('Listening… tap again to stop', 'सुन रहे हैं… रोकने के लिए फिर टैप करें');
      deps.renderApp();
    };
    rec.onresult = (ev) => {
      let interim = '';
      let finalChunk = '';
      for (let i = ev.resultIndex; i < ev.results.length; i++) {
        const res = ev.results[i];
        const seg = res?.[0]?.transcript || '';
        if (res.isFinal) finalChunk += `${seg} `;
        else interim += seg;
      }
      if (finalChunk.trim()) {
        appendDictatedTranscriptToDraft(deps, cbId, finalChunk);
      }
      state.cbtVoiceInterim = interim.trim();
      const interimEl = document.getElementById('cbtVoiceInterimBox');
      if (interimEl) {
        interimEl.textContent = state.cbtVoiceInterim
          ? `🎙️ ${state.cbtVoiceInterim}`
          : ui('🎙️ Listening… speak your answer clearly', '🎙️ सुन रहे हैं… अपना उत्तर साफ़ बोलें');
      }
    };
    rec.onerror = (ev) => {
      const code = ev?.error || '';
      if (code === 'not-allowed' || code === 'service-not-allowed') {
        state.cbtVoiceStatus = ui('Microphone permission denied.', 'माइक्रोफ़ोन की अनुमति नहीं मिली।');
      } else if (code !== 'aborted') {
        state.cbtVoiceStatus = ui('Voice paused — tap mic to continue.', 'आवाज़ रुकी — जारी रखने के लिए माइक दबाएँ।');
      }
      state.cbtVoiceActiveKey = '';
      state.cbtVoiceInterim = '';
      activeWebSpeechRec = null;
      deps.renderApp();
    };
    rec.onend = () => {
      if (state.cbtVoiceActiveKey === cbId) {
        state.cbtVoiceActiveKey = '';
        state.cbtVoiceInterim = '';
        activeWebSpeechRec = null;
        deps.renderApp();
      }
    };
    activeWebSpeechRec = rec;
    rec.start();
    deps.renderApp();
  } catch {
    state.cbtVoiceActiveKey = '';
    state.cbtVoiceStatus = ui('Could not start voice dictation.', 'वॉइस इनपुट शुरू नहीं हो सका।');
    deps.renderApp();
  }
}

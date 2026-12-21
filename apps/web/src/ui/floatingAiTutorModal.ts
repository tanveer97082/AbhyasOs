import { esc } from '@shared/utils/mathSanitizer';

export interface FloatingAiMessageView {
  id: string;
  role: 'user' | 'ai';
  text: string;
  isUrdu?: boolean;
  copied?: boolean;
  savedCard?: boolean;
}

export interface FloatingAiTutorDrawerContext {
  isLocalReady: boolean;
  contextLabel: string;
  chapterOrSubjectName: string;
  isInputUrdu: boolean;
  floatingAiInput: string;
  floatingAiBusy: boolean;
  floatingAiFullscreen: boolean;
  floatingAiStatus: string;
  floatingAiVoiceListening: boolean;
  ttsPlaying: boolean;
  ttsActiveSource: string;
  allowModelDownload?: boolean;
  allowOcr?: boolean;
  messages: FloatingAiMessageView[];
  ui: (_en: string, _hi: string) => string;
  formatAiChatMarkdownHtml: (_text: string) => string;
}

export function renderFloatingAiTutorDrawerHtml(ctx: FloatingAiTutorDrawerContext): string {
  const {
    isLocalReady,
    contextLabel,
    chapterOrSubjectName,
    isInputUrdu,
    floatingAiInput,
    floatingAiBusy,
    floatingAiFullscreen,
    floatingAiStatus,
    floatingAiVoiceListening,
    ttsPlaying,
    ttsActiveSource,
    allowModelDownload = true,
    allowOcr = true,
    messages,
    ui,
    formatAiChatMarkdownHtml,
  } = ctx;

  const messagesHtml = messages.length
    ? messages
        .map((msg) => {
          const rtlClass = msg.isUrdu ? 'rtl-urdu' : '';
          const rtlAttrs = msg.isUrdu ? 'dir="rtl" lang="ur"' : '';
          if (msg.role === 'user') {
            return `
              <div class="fai-msg-row user">
                <div class="fai-msg-bubble ${rtlClass}" ${rtlAttrs}>${esc(msg.text)}</div>
              </div>
            `;
          }
          const isSpeakingThis = ttsPlaying && ttsActiveSource === `floating_ai_${msg.id}`;
          return `
            <div class="fai-msg-row ai">
              <div class="fai-msg-bubble ${rtlClass}" ${rtlAttrs}>${formatAiChatMarkdownHtml(msg.text)}</div>
              <div class="fai-msg-tools">
                <button type="button" class="fai-tool-btn ${isSpeakingThis ? 'is-active' : ''}" data-fai-speak="${esc(msg.id)}">
                  ${isSpeakingThis ? `⏹ ${ui('Stop', 'रोकें')}` : `🔊 ${ui('Listen', 'सुनें')}`}
                </button>
                <button type="button" class="fai-tool-btn ${msg.copied ? 'is-done' : ''}" data-fai-copy="${esc(msg.id)}">
                  ${msg.copied ? `✓ ${ui('Copied', 'कॉपी हुआ')}` : `📋 ${ui('Copy', 'कॉपी')}`}
                </button>
                <button type="button" class="fai-tool-btn ${msg.savedCard ? 'is-done' : ''}" data-fai-save-fc="${esc(msg.id)}">
                  ${msg.savedCard ? `✓ ${ui('Saved', 'सहेजा गया')}` : `🃏 ${ui('Save to Flashcards', 'फ़्लैशकार्ड में सहेजें')}`}
                </button>
              </div>
            </div>
          `;
        })
        .join('')
    : `
      <div class="fai-welcome-card">
        <div class="fai-welcome-icon" aria-hidden="true">🤖</div>
        <div class="fai-welcome-title">${ui('Ask Anything About Class 12 BSEB', 'कक्षा 12 BSEB का कोई भी प्रश्न पूछें')}</div>
        <div class="fai-welcome-sub">${esc(
          ui(
            `Tap a quick study chip below for ${chapterOrSubjectName}, snap a question photo with 📷, or speak your doubt with 🎙️.`,
            `${chapterOrSubjectName} के लिए नीचे दिए गए चिप दबाएँ, 📷 से प्रश्न स्कैन करें या 🎙️ से बोलकर पूछें।`,
          ),
        )}</div>
      </div>
    `;

  const typingHtml = floatingAiBusy
    ? `
      <div class="fai-msg-row ai">
        <div class="fai-msg-bubble">
          <div class="fai-typing-dots" aria-label="${ui('Thinking', 'उत्तर तैयार हो रहा है')}">
            <span></span><span></span><span></span>
          </div>
        </div>
      </div>
    `
    : '';

  return `
    <div class="floating-ai-backdrop no-print" id="floatingAiBackdrop"></div>
    <section class="floating-ai-drawer ${floatingAiFullscreen ? 'is-fullscreen' : ''} no-print" id="floatingAiPanel" role="dialog" aria-modal="true" aria-label="${ui('BSEB AI Tutor', 'BSEB AI ट्यूटर')}">
      <div class="fai-sheet-grabber" aria-hidden="true"></div>
      <header class="fai-drawer-head">
        <div class="fai-head-left">
          <div class="fai-head-title-row">
            <span class="fai-head-title">🤖 ${ui('BSEB AI Tutor', 'BSEB AI ट्यूटर')}</span>
            ${
              isLocalReady
                ? `<span class="fai-model-badge is-local" title="${ui('On-device AI model active', 'ऑन-डिवाइस AI मॉडल सक्रिय')}">⚡ Lite AI</span>`
                : allowModelDownload
                  ? `<button type="button" class="fai-model-badge is-setup" id="btnFloatingAiSetupModel" title="${ui('Configure offline on-device AI model', 'ऑफ़लाइन AI मॉडल सेटअप करें')}">⚙️ ${ui('Setup Model', 'मॉडल सेटअप')}</button>`
                  : ''
            }
          </div>
          <div class="fai-context-pill" title="${esc(contextLabel)}">
            <span class="fai-context-dot" aria-hidden="true"></span>
            <span>${esc(contextLabel)}</span>
          </div>
        </div>
        <div class="fai-head-actions">
          <button type="button" class="fai-icon-btn" id="btnFloatingAiClear" title="${ui('Clear chat', 'चैट साफ़ करें')}" aria-label="${ui('Clear chat', 'चैट साफ़ करें')}">🧹</button>
          <button type="button" class="fai-icon-btn" id="btnFloatingAiExpand" title="${floatingAiFullscreen ? ui('Exit fullscreen', 'फ़ुलस्क्रीन बंद करें') : ui('Expand fullscreen', 'फ़ुलस्क्रीन खोलें')}" aria-label="${ui('Toggle fullscreen', 'फ़ुलस्क्रीन बदलें')}">${floatingAiFullscreen ? '⤡' : '⤢'}</button>
          <button type="button" class="fai-icon-btn" id="btnFloatingAiMin" title="${ui('Minimize to bubble', 'बबल में छोटा करें')}" aria-label="${ui('Minimize', 'छोटा करें')}">✕</button>
        </div>
      </header>

      <div class="fai-chat-feed" id="faiChatFeed">
        ${messagesHtml}
        ${typingHtml}
      </div>

      ${floatingAiStatus ? `<div class="fai-status-bar" id="faiStatusBar">${esc(floatingAiStatus)}</div>` : ''}

      <div class="fai-prompt-rail" role="toolbar" aria-label="${ui('Quick study prompts', 'त्वरित अध्ययन विकल्प')}">
        <button type="button" class="fai-prompt-chip" data-fai-chip="explain">💡 ${ui('Explain Simply', 'आसान भाषा में')}</button>
        <button type="button" class="fai-prompt-chip" data-fai-chip="two_mark">✍️ ${ui('2-Mark Answer', '2-अंक उत्तर')}</button>
        <button type="button" class="fai-prompt-chip" data-fai-chip="five_mark">📝 ${ui('5-Mark Board Format', '5-अंक बोर्ड फॉर्मेट')}</button>
        <button type="button" class="fai-prompt-chip" data-fai-chip="trick">⚡ ${ui('Memory Trick', 'याद करने की ट्रिक')}</button>
        <button type="button" class="fai-prompt-chip" data-fai-chip="mcqs">❓ ${ui('Ask 3 MCQs', '3 MCQ पूछो')}</button>
      </div>

      <div class="fai-composer">
        ${allowOcr ? `<input type="file" id="floatingAiWebOcrInput" accept="image/*" capture="environment" style="display:none;" />
        <button type="button" class="fai-composer-btn" id="btnFloatingAiOcr" title="${ui('Snap Question (OCR)', 'प्रश्न स्कैन करें (OCR)')}" aria-label="${ui('Snap Question OCR', 'प्रश्न OCR स्कैन')}">📷</button>
        <button type="button" class="fai-composer-btn" id="btnFloatingAiSelectArea" title="${ui('Crop Screen Area', 'स्क्रीन भाग चुनें')}" aria-label="${ui('Crop Screen Area', 'स्क्रीन भाग चुनें')}">✂️</button>` : ''}
        <button type="button" class="fai-composer-btn ${floatingAiVoiceListening ? 'is-listening' : ''}" id="btnFloatingAiVoice" title="${ui('Voice Ask (Hindi / English / Urdu)', 'बोलकर पूछें (हिंदी / English / उर्दू)')}" aria-label="${ui('Voice Ask', 'बोलकर पूछें')}">${floatingAiVoiceListening ? '⏹' : '🎙️'}</button>
        <textarea class="fai-composer-input ${isInputUrdu ? 'rtl-urdu' : ''}" id="floatingAiInput" rows="1" ${isInputUrdu ? 'dir="rtl" lang="ur"' : ''} placeholder="${ui(
          'Ask any Class 12 doubt, formula, or question...',
          'कक्षा 12 का कोई भी प्रश्न या सूत्र पूछें...',
        )}">${esc(floatingAiInput)}</textarea>
        <button type="button" class="fai-send-btn" id="btnFloatingAiExplain" ${floatingAiBusy ? 'disabled' : ''} title="${ui('Send', 'भेजें')}" aria-label="${ui('Send message', 'संदेश भेजें')}">➤</button>
      </div>
    </section>
  `;
}

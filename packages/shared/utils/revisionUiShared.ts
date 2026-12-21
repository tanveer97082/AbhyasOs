import { esc } from './mathSanitizer';

export type TranslatorFn = (_en: string, _hi: string) => string;

export interface RevisionModeStripOptions {
  qrMode: string;
  dueTodayCount: number;
  weakTopicCount?: number;
  mistakeCount: number;
  tabAttr: 'data-web-qr-tab' | 'data-qr-tab';
  t: TranslatorFn;
}

const REVISION_MODE_DEFS: ReadonlyArray<{
  id: string;
  icon: string;
  en: string;
  hi: string;
  isAutoPlayLabel?: boolean;
}> = [
  { id: 'chapter_quiz', icon: '✓', en: '10-Q Chapter Quiz', hi: '10-Q अध्याय क्विज़' },
  { id: 'due_today', icon: '⏰', en: 'Due Today', hi: 'आज देय' },
  { id: 'flashcards', icon: '🃏', en: 'Flashcards', hi: 'फ्लैशकार्ड' },
  { id: 'diagram_quiz', icon: '🔬', en: 'Diagram Quiz', hi: 'आरेख क्विज़' },
  { id: 'last_hour', icon: '⚡', en: 'Last-Hour Sheet', hi: '1-पेज शीट' },
  { id: 'weak_topics', icon: '🎯', en: 'Weak Topics', hi: 'कमज़ोर टॉपिक' },
  { id: 'rapid_sheet', icon: '📄', en: '5-Min Sheet', hi: '5-मिनट शीट' },
  { id: 'sprint', icon: '🔥', en: '10-Q Sprint', hi: '10-Q स्प्रिंट' },
  { id: 'true_false', icon: '✓/✕', en: 'True/False', hi: 'सत्य/असत्य' },
  { id: 'fill_blank', icon: '✎', en: 'Fill Blanks', hi: 'रिक्त स्थान' },
  { id: 'autoplay', icon: '▶', en: 'Auto / Audio', hi: 'ऑटो / ऑडियो', isAutoPlayLabel: true },
  { id: 'match', icon: '🔗', en: 'Match Pairs', hi: 'मिलान करें' },
  { id: 'mistakes', icon: '📕', en: 'Mistakes', hi: 'मिस्टेक' },
];

export function renderQrSubjectScopeRowHtml(opts: {
  subjectLabel: string;
  scopeLabel: string;
  isUrdu: boolean;
  scopeTriggerAttr: string;
  marginBottomPx?: number;
}): string {
  const mb = typeof opts.marginBottomPx === 'number' ? opts.marginBottomPx : 8;
  return `
    <div class="qr-controls-row" style="margin-bottom:${mb}px;">
      <button type="button" class="picker-trigger" data-open-sheet="qrSubject">
        <span class="picker-trigger-text">${esc(opts.subjectLabel)}</span>
        <span class="picker-trigger-caret">▾</span>
      </button>
      <button type="button" class="picker-trigger ${opts.isUrdu ? 'rtl-urdu' : ''}" ${opts.scopeTriggerAttr} ${opts.isUrdu ? 'dir="rtl" lang="ur"' : ''}>
        <span class="picker-trigger-text">${esc(opts.scopeLabel)}</span>
        <span class="picker-trigger-caret">▾</span>
      </button>
    </div>
  `;
}

export function renderRevisionModeStripHtml(opts: RevisionModeStripOptions): string {
  const { qrMode, dueTodayCount, weakTopicCount = 0, mistakeCount, tabAttr, t } = opts;
  return `
    <div class="rev-mode-strip" role="tablist">
      ${REVISION_MODE_DEFS.map((m) => {
        const active = qrMode === m.id ? 'active' : '';
        const duePulse = m.id === 'due_today' && dueTodayCount > 0 ? 'due-pulse' : '';
        let suffix = '';
        if (m.id === 'due_today' && dueTodayCount > 0) suffix = ` (${dueTodayCount})`;
        else if (m.id === 'weak_topics' && weakTopicCount > 0) suffix = ` (${weakTopicCount})`;
        else if (m.id === 'mistakes') suffix = ` (${mistakeCount})`;
        return `<button type="button" class="rev-mode-btn ${active} ${duePulse}" ${tabAttr}="${m.id}"><span>${m.icon}</span><span>${t(m.en, m.hi)}${suffix}</span></button>`;
      }).join('')}
    </div>
  `;
}

export function renderFlashcardFilterBarHtml(opts: {
  subjectId: string;
  bioDefsOnly: boolean;
  searchQuery: string;
  activeFilter: string;
  t: TranslatorFn;
}): string {
  const { subjectId, bioDefsOnly, searchQuery, activeFilter, t } = opts;
  const bioDeckBar =
    subjectId === 'biology'
      ? `
        <div class="bio-fc-deck-bar" role="tablist" aria-label="${t('Biology Flashcard Deck', 'जीव विज्ञान फ्लैशकार्ड डेक')}">
          <button type="button" class="bio-fc-seg ${!bioDefsOnly ? 'active' : ''}" data-rev-action="fc-deck" data-qr-deck-mode="all">🃏 ${t('All Cards', 'सभी कार्ड')}</button>
          <button type="button" class="bio-fc-seg ${bioDefsOnly ? 'active' : ''}" data-rev-action="fc-deck" data-qr-deck-mode="bio_defs">🧬 ${t('Bio NCERT Terms', 'NCERT परिभाषाएँ')}</button>
        </div>
      `
      : '';

  const filters: ReadonlyArray<{ id: string; en: string; hi: string }> = [
    { id: 'all', en: 'All', hi: 'सभी' },
    { id: 'unseen', en: 'New', hi: 'नए' },
    { id: 'revise', en: 'Revise', hi: 'दोहराएं' },
    { id: 'known', en: 'Known', hi: 'याद' },
  ];

  return `
    ${bioDeckBar}
    <div class="bio-fc-filter-row">
      <input type="search" class="bio-fc-search" id="inputQrFcSearch" value="${esc(searchQuery)}" placeholder="${t('Search term or definition…', 'परिभाषा या शब्द खोजें…')}" />
      ${filters
        .map(
          (f) =>
            `<button type="button" class="btn btn-sm ${activeFilter === f.id ? 'btn-primary' : ''}" data-rev-action="fc-filter" data-qr-fc-filter="${f.id}">${t(f.en, f.hi)}</button>`,
        )
        .join('')}
      <button type="button" class="btn btn-sm" id="btnQrFcShuffle" data-rev-action="fc-shuffle" title="${t('Shuffle Unseen Cards', 'कार्ड शफल करें')}">🔀</button>
    </div>
  `;
}

export function renderFlashcardAntiRepeatBarHtml(opts: {
  unseenCount: number;
  totalCount: number;
  masteredPct: number;
  t: TranslatorFn;
}): string {
  const { unseenCount, totalCount, masteredPct, t } = opts;
  return `
    <div class="anti-rep-bar">
      <span>🛡️ ${t('Smart Anti-Repeat:', 'स्मार्ट एंटी-रिपीट:')} <strong>${unseenCount}/${totalCount}</strong> ${t('fresh cards ahead', 'नए कार्ड बाकी')}</span>
      ${unseenCount < totalCount ? `<button type="button" class="btn btn-sm" id="btnQrResetSeen" data-rev-action="fc-reset-seen" style="padding:2px 8px;min-height:24px;font-size:10.5px;">↺ ${t('Reset Cycle', 'रीसेट')}</button>` : ''}
    </div>
    <div class="bio-fc-progress-track" title="${masteredPct}% ${t('Mastered', 'याद')}"><div class="bio-fc-progress-fill" style="width:${masteredPct}%;"></div></div>
  `;
}

export function renderCardPrevNextBarHtml(opts: {
  prevAttr: string;
  nextAttr: string;
  flipAttr?: string;
  flipLabel?: string;
  resetAttr?: string;
  resetId?: string;
  t: TranslatorFn;
}): string {
  const { prevAttr, nextAttr, flipAttr, flipLabel, resetAttr, resetId, t } = opts;
  return `
    <div class="fc-actions" style="margin-top:8px;">
      ${flipAttr ? `<button type="button" class="btn btn-sm" ${flipAttr}>↻ ${flipLabel || t('Flip Card', 'पलटें')}</button>` : ''}
      <button type="button" class="btn btn-sm" ${prevAttr} title="${t('Previous (←)', 'पिछला')}">◀ ${t('Prev', 'पिछला')}</button>
      ${resetAttr ? `<button type="button" class="btn btn-sm" ${resetId ? `id="${esc(resetId)}"` : ''} ${resetAttr}>↻ ${t('Reset', 'रीसेट')}</button>` : ''}
      <button type="button" class="btn btn-sm" ${nextAttr} title="${t('Next (→)', 'अगला')}">${t('Next', 'अगला')} ▶</button>
    </div>
  `;
}

export function renderAutoPlayControlsHtml(opts: {
  running: boolean;
  audioOn: boolean;
  showAudioBtn: boolean;
  audioActionAttr: string;
  audioBtnId: string;
  speedMs: number;
  t: TranslatorFn;
}): string {
  const { running, audioOn, showAudioBtn, audioActionAttr, audioBtnId, speedMs, t } = opts;
  return `
    <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-top:10px;">
      <div style="display:flex;gap:6px;flex-wrap:wrap;">
        <button type="button" class="btn btn-sm" data-rev-action="autoplay-nav" data-autoplay-nav="-1" aria-label="${t('Previous', 'पिछला')}">◀</button>
        <button type="button" class="btn btn-primary btn-sm" id="btnAutoPlayToggle" data-rev-action="autoplay-toggle">${running ? `⏸ ${t('Pause', 'रोकें')}` : `▶ ${t('Auto-Play', 'ऑटो-प्ले')}`}</button>
        <button type="button" class="btn btn-sm" data-rev-action="autoplay-nav" data-autoplay-nav="1" aria-label="${t('Next', 'अगला')}">▶</button>
        ${
          showAudioBtn
            ? `<button type="button" class="btn btn-sm ${audioOn ? 'btn-ok btn-primary' : ''}" id="${esc(audioBtnId)}" data-rev-action="${esc(audioActionAttr)}" title="${t('Read Aloud Audio', 'बोलकर सुनाएं')}">${audioOn ? `🔊 ${t('Audio On', 'ऑडियो चालू')}` : `🔇 ${t('Read Aloud', 'सुनें')}`}</button>`
            : ''
        }
      </div>
      <div class="seg-group" style="max-width:170px;">
        <button type="button" class="seg-btn ${speedMs === 2500 ? 'active' : ''}" data-rev-action="autoplay-speed" data-autoplay-speed="2500">2.5s</button>
        <button type="button" class="seg-btn ${speedMs === 4000 ? 'active' : ''}" data-rev-action="autoplay-speed" data-autoplay-speed="4000">4s</button>
        <button type="button" class="seg-btn ${speedMs === 6000 ? 'active' : ''}" data-rev-action="autoplay-speed" data-autoplay-speed="6000">6s</button>
      </div>
    </div>
  `;
}

export function attachSwipeableFlashcardShared(
  shellEl: HTMLElement | null,
  onTapFlip: () => void,
  onSwipeLeft: () => void,
  onSwipeRight: () => void,
  dismissDelayMs = 185,
): void {
  if (!shellEl) return;
  const stampRight = shellEl.querySelector<HTMLElement>('.stamp-right');
  const stampLeft = shellEl.querySelector<HTMLElement>('.stamp-left');
  let pointerId: number | null = null;
  let startX = 0;
  let startY = 0;
  let startTime = 0;
  let dx = 0;
  let dy = 0;
  let draggingHorizontal = false;
  let lockedVertical = false;
  let dismissed = false;

  const resetTransform = () => {
    shellEl.classList.remove('is-dragging');
    shellEl.style.transform = '';
    if (stampRight) stampRight.style.opacity = '0';
    if (stampLeft) stampLeft.style.opacity = '0';
  };

  shellEl.addEventListener('pointerdown', (ev) => {
    if (dismissed || ev.button > 0) return;
    pointerId = ev.pointerId;
    startX = ev.clientX;
    startY = ev.clientY;
    startTime = Date.now();
    dx = 0;
    dy = 0;
    draggingHorizontal = false;
    lockedVertical = false;
    try {
      shellEl.setPointerCapture(ev.pointerId);
    } catch {
      // ignore pointer capture error
    }
  });

  shellEl.addEventListener('pointermove', (ev) => {
    if (pointerId !== ev.pointerId || dismissed) return;
    dx = ev.clientX - startX;
    dy = ev.clientY - startY;
    if (!draggingHorizontal && !lockedVertical) {
      if (Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy) * 1.1) {
        draggingHorizontal = true;
        shellEl.classList.add('is-dragging');
      } else if (Math.abs(dy) > 14 && Math.abs(dy) > Math.abs(dx)) {
        lockedVertical = true;
        return;
      }
    }
    if (!draggingHorizontal) return;
    const rot = Math.max(-14, Math.min(14, dx * 0.065));
    shellEl.style.transform = `translate3d(${dx}px, ${dy * 0.14}px, 0) rotate(${rot}deg)`;
    const strength = Math.min(1, Math.abs(dx) / 92);
    if (dx > 12) {
      if (stampRight) stampRight.style.opacity = String(strength);
      if (stampLeft) stampLeft.style.opacity = '0';
    } else if (dx < -12) {
      if (stampLeft) stampLeft.style.opacity = String(strength);
      if (stampRight) stampRight.style.opacity = '0';
    } else {
      if (stampRight) stampRight.style.opacity = '0';
      if (stampLeft) stampLeft.style.opacity = '0';
    }
  });

  const finishGesture = (ev: PointerEvent, cancelled: boolean) => {
    if (pointerId !== ev.pointerId || dismissed) return;
    pointerId = null;
    const elapsed = Math.max(1, Date.now() - startTime);
    const velocity = Math.abs(dx) / elapsed;
    if (!cancelled && draggingHorizontal && (Math.abs(dx) >= 76 || (Math.abs(dx) >= 42 && velocity >= 0.42))) {
      dismissed = true;
      shellEl.dataset.justHandledAt = String(Date.now());
      shellEl.classList.remove('is-dragging');
      const goRight = dx > 0;
      shellEl.classList.add(goRight ? 'fly-right' : 'fly-left');
      window.setTimeout(() => {
        if (goRight) onSwipeRight();
        else onSwipeLeft();
      }, dismissDelayMs);
      return;
    }
    const wasTap = !cancelled && !draggingHorizontal && !lockedVertical && Math.abs(dx) < 12 && Math.abs(dy) < 12;
    resetTransform();
    if (wasTap) {
      shellEl.dataset.justHandledAt = String(Date.now());
      onTapFlip();
    }
  };

  shellEl.addEventListener('pointerup', (ev) => finishGesture(ev, false));
  shellEl.addEventListener('pointercancel', (ev) => finishGesture(ev, true));
}

export function bindImeSafeSearchInput(
  inputEl: HTMLInputElement | null,
  onQueryChange: (_value: string) => void,
): void {
  if (!inputEl) return;
  let composing = false;
  inputEl.addEventListener('compositionstart', () => {
    composing = true;
  });
  inputEl.addEventListener('compositionend', () => {
    composing = false;
    onQueryChange(inputEl.value);
  });
  inputEl.addEventListener('input', (ev) => {
    const ie = ev as InputEvent;
    if (composing || ie.isComposing) return;
    onQueryChange(inputEl.value);
  });
}

const HORIZONTAL_RAIL_SELECTORS = [
  '.rev-mode-strip',
  '.diagram-picker-strip',
  '.topic-pills-rail',
  '.bs-sub-strip',
] as const;

export function captureHorizontalScrolls(root: ParentNode = document): Array<{ selector: string; scrollLeft: number }> {
  const out: Array<{ selector: string; scrollLeft: number }> = [];
  for (const selector of HORIZONTAL_RAIL_SELECTORS) {
    const el = root.querySelector<HTMLElement>(selector);
    if (el && el.scrollLeft > 0) {
      out.push({ selector, scrollLeft: el.scrollLeft });
    }
  }
  return out;
}

export function restoreHorizontalScrolls(
  saved: Array<{ selector: string; scrollLeft: number }>,
  root: ParentNode = document,
): void {
  for (const item of saved) {
    const el = root.querySelector<HTMLElement>(item.selector);
    if (el) el.scrollLeft = item.scrollLeft;
  }
}

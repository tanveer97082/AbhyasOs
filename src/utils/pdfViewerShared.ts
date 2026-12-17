import { esc, sanitizeHttpUrl } from './mathSanitizer';

export type InAppPdfMode = 'native' | 'web_blob' | 'web_iframe';

export interface InAppPdfViewerState {
  ebookId: string;
  title: string;
  url: string;
  mode: InAppPdfMode;
  pageCount: number;
  currentPage: number;
  zoom: number;
  nightMode: boolean;
  fitWidth: boolean;
  chromeVisible: boolean;
  loading: boolean;
  pageDataUrl: string;
  blobUrl: string;
  error: string;
}

export interface PdfViewerBridge {
  openEbookPdfSession?: (_ebookId: string) => string;
  renderEbookPdfPage?: (_ebookId: string, _pageIndex: number, _scale: number, _nightMode?: boolean) => string;
  closeEbookPdfSession?: () => unknown;
  openDownloadedEbook?: (_ebookId: string) => boolean;
}

export interface PdfViewerHostAdapter {
  getViewer: () => InAppPdfViewerState | null;
  setViewer: (_next: InAppPdfViewerState | null) => void;
  getBridge: () => PdfViewerBridge | null | undefined;
  isNightDefault: () => boolean;
  render: () => void;
  t: (_en: string, _hi: string) => string;
  sanitizeUrl?: (_url: string) => string;
}

function capturePdfScrollState(): { top: number; left: number } {
  const scroller =
    document.querySelector<HTMLElement>('.inapp-pdf-page-scroll') ||
    document.getElementById('inAppPdfStage');
  return {
    top: scroller ? scroller.scrollTop : 0,
    left: scroller ? scroller.scrollLeft : 0,
  };
}

function restorePdfScrollState(pos: { top: number; left: number }): void {
  if (pos.top <= 0 && pos.left <= 0) return;
  const scroller =
    document.querySelector<HTMLElement>('.inapp-pdf-page-scroll') ||
    document.getElementById('inAppPdfStage');
  if (scroller) {
    scroller.scrollTop = pos.top;
    scroller.scrollLeft = pos.left;
  }
}

function renderPreservingPdfScroll(adapter: PdfViewerHostAdapter): void {
  const pos = capturePdfScrollState();
  adapter.render();
  restorePdfScrollState(pos);
}

export function closeInAppPdfViewerShared(adapter: PdfViewerHostAdapter): void {
  const current = adapter.getViewer();
  if (!current) return;
  if (current.blobUrl) {
    try {
      URL.revokeObjectURL(current.blobUrl);
    } catch {
      // ignore revoke errors
    }
  }
  try {
    adapter.getBridge()?.closeEbookPdfSession?.();
  } catch {
    // ignore outside Android
  }
  adapter.setViewer(null);
  adapter.render();
}

export function renderNativePdfPageShared(
  adapter: PdfViewerHostAdapter,
  pageIndex: number,
  zoom: number,
): void {
  const viewer = adapter.getViewer();
  if (!viewer || viewer.mode !== 'native') return;
  const bridge = adapter.getBridge();
  if (!bridge || typeof bridge.renderEbookPdfPage !== 'function') return;

  const samePage = viewer.currentPage === Math.max(0, Math.min(Math.max(0, viewer.pageCount - 1), pageIndex));
  const pos = samePage ? capturePdfScrollState() : { top: 0, left: 0 };

  const safePage = Math.max(0, Math.min(Math.max(0, viewer.pageCount - 1), pageIndex));
  const safeZoom = Math.max(1, Math.min(3, Math.round(zoom * 100) / 100));
  viewer.currentPage = safePage;
  viewer.zoom = safeZoom;
  viewer.loading = true;
  viewer.error = '';
  adapter.render();
  if (samePage) restorePdfScrollState(pos);

  window.setTimeout(() => {
    const active = adapter.getViewer();
    if (!active || active.ebookId !== viewer.ebookId) return;
    try {
      let raw: string;
      try {
        // Call 4-arg overload directly because Android WebView Java bridges report .length === 0
        raw = bridge.renderEbookPdfPage!(active.ebookId, safePage, safeZoom, active.nightMode);
      } catch {
        raw = bridge.renderEbookPdfPage!(active.ebookId, safePage, safeZoom);
      }
      const res = JSON.parse(raw || '{}') as {
        ok?: boolean;
        dataUrl?: string;
        pageCount?: number;
        error?: string;
      };
      if (res.ok && res.dataUrl) {
        active.pageDataUrl = res.dataUrl;
        if (typeof res.pageCount === 'number' && res.pageCount > 0) active.pageCount = res.pageCount;
        active.loading = false;
        active.error = '';
      } else {
        active.loading = false;
        active.error = res.error || adapter.t('Could not render PDF page.', 'PDF पेज लोड नहीं हो सका।');
      }
    } catch {
      active.loading = false;
      active.error = adapter.t('PDF renderer unavailable for this file.', 'इस फ़ाइल के लिए PDF रेंडरर उपलब्ध नहीं है।');
    }
    adapter.render();
    if (samePage) restorePdfScrollState(pos);
  }, 16);
}

export async function openInAppPdfViewerShared(
  adapter: PdfViewerHostAdapter,
  ebookId: string,
  title: string,
  url: string,
): Promise<void> {
  const prev = adapter.getViewer();
  if (prev?.blobUrl) {
    try {
      URL.revokeObjectURL(prev.blobUrl);
    } catch {
      // ignore
    }
  }
  const safeTitle = String(title || '').trim() || String(ebookId || '').replace(/_/g, ' ');
  const isCurrentlyDark = adapter.isNightDefault();
  const bridge = adapter.getBridge();

  if (bridge && typeof bridge.openEbookPdfSession === 'function' && typeof bridge.renderEbookPdfPage === 'function') {
    try {
      const sessionRaw = bridge.openEbookPdfSession(ebookId);
      const session = JSON.parse(sessionRaw || '{}') as { ok?: boolean; pageCount?: number };
      if (session.ok && Number(session.pageCount || 0) > 0) {
        adapter.setViewer({
          ebookId,
          title: safeTitle,
          url: url || '',
          mode: 'native',
          pageCount: Number(session.pageCount || 1),
          currentPage: 0,
          zoom: 1,
          nightMode: isCurrentlyDark,
          fitWidth: true,
          chromeVisible: true,
          loading: true,
          pageDataUrl: '',
          blobUrl: '',
          error: '',
        });
        renderNativePdfPageShared(adapter, 0, 1);
        return;
      }
    } catch {
      // fall through to native dialog or web iframe fallback
    }
    if (typeof bridge.openDownloadedEbook === 'function') {
      try {
        if (bridge.openDownloadedEbook(ebookId)) return;
      } catch {
        // fall through to embedded web viewer
      }
    }
  }

  const cleanUrl = adapter.sanitizeUrl ? adapter.sanitizeUrl(url) : sanitizeHttpUrl(url, '');
  adapter.setViewer({
    ebookId,
    title: safeTitle,
    url: cleanUrl,
    mode: 'web_iframe',
    pageCount: 1,
    currentPage: 0,
    zoom: 1,
    nightMode: isCurrentlyDark,
    fitWidth: true,
    chromeVisible: true,
    loading: Boolean(cleanUrl),
    pageDataUrl: '',
    blobUrl: '',
    error: cleanUrl ? '' : adapter.t('PDF source URL missing.', 'PDF लिंक उपलब्ध नहीं है।'),
  });
  adapter.render();

  if (!cleanUrl) return;
  const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = ctrl ? window.setTimeout(() => ctrl.abort(), 25000) : null;
  try {
    const resp = await fetch(cleanUrl, { mode: 'cors', ...(ctrl ? { signal: ctrl.signal } : {}) });
    if (resp.ok) {
      const contentLen = Number(resp.headers.get('content-length') || 0);
      if (contentLen > 50 * 1024 * 1024) {
        throw new Error('PDF exceeds 50 MB size limit.');
      }
      const blob = await resp.blob();
      if (blob.size > 50 * 1024 * 1024) {
        throw new Error('PDF exceeds 50 MB size limit.');
      }
      const cur = adapter.getViewer();
      if (blob.size > 512 && cur && cur.ebookId === ebookId) {
        const blobUrl = URL.createObjectURL(blob);
        cur.mode = 'web_blob';
        cur.blobUrl = blobUrl;
        cur.loading = false;
        adapter.render();
        return;
      }
    }
  } catch {
    // CORS blocked direct fetch; embed safely inside in-app iframe using Google PDF viewer fallback
  } finally {
    if (timer !== null) window.clearTimeout(timer);
  }
  const cur = adapter.getViewer();
  if (cur && cur.ebookId === ebookId) {
    cur.mode = 'web_iframe';
    cur.loading = false;
    adapter.render();
  }
}

export function renderInAppPdfModalHtmlShared(
  v: InAppPdfViewerState | null,
  t: (_en: string, _hi: string) => string,
): string {
  if (!v) return '';
  const zoomPct = Math.round(v.zoom * 100);
  const isNative = v.mode === 'native';
  const canStepPage = isNative || v.mode === 'web_blob';
  const prevDisabled = !canStepPage || v.currentPage <= 0;
  const nextDisabled = !canStepPage || (isNative && v.currentPage >= v.pageCount - 1);
  const zoomOutDisabled = v.zoom <= 1;
  const zoomInDisabled = v.zoom >= 3;
  const iframeSrc =
    v.mode === 'web_blob' && v.blobUrl
      ? `${v.blobUrl}#toolbar=1&navpanes=0&page=${v.currentPage + 1}`
      : v.url
        ? `https://docs.google.com/gview?embedded=true&url=${encodeURIComponent(v.url)}`
        : '';

  return `
    <div class="modal-backdrop inapp-pdf-backdrop" id="inAppPdfBackdrop" role="dialog" aria-modal="true" aria-label="${esc(v.title)}">
      <div class="inapp-pdf-shell ${v.nightMode ? 'is-night' : ''} ${!v.chromeVisible && !v.error ? 'pdf-chrome-hidden-shell' : ''}">
        <div class="inapp-pdf-topbar">
          <button type="button" class="inapp-pdf-back-btn" id="btnCloseInAppPdf" aria-label="${t('Back', 'वापस')}">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M15 5L8 12L15 19" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>
          </button>
          <div class="inapp-pdf-title">${esc(v.title)}</div>
          <div class="inapp-pdf-top-actions">
            <div class="inapp-pdf-seg" role="group" aria-label="${t('Day / Night', 'डे / नाइट')}">
              <button type="button" class="inapp-pdf-seg-btn ${!v.nightMode ? 'active' : ''}" id="btnPdfDay">☀️ ${t('Day', 'डे')}</button>
              <button type="button" class="inapp-pdf-seg-btn ${v.nightMode ? 'active' : ''}" id="btnPdfNight">🌙 ${t('Night', 'नाइट')}</button>
            </div>
            <button type="button" class="inapp-pdf-fit-btn ${v.fitWidth ? 'active' : ''}" id="btnPdfFitWidth" title="${t('Fit Width', 'Fit Width')}">↔ ${t('Fit Width', 'Fit Width')}</button>
          </div>
        </div>

        <div class="inapp-pdf-stage ${v.nightMode ? 'is-night' : ''}" id="inAppPdfStage">
          ${
            v.error
              ? `<div class="inapp-pdf-state-card">
                   <div style="font-size:24px;">📄</div>
                   <div style="font-weight:800;margin-top:6px;">${esc(v.error)}</div>
                 </div>`
              : isNative
                ? v.loading && !v.pageDataUrl
                  ? `<div class="inapp-pdf-state-card">${t('Rendering NCERT PDF page…', 'NCERT PDF पेज लोड हो रहा है…')}</div>`
                  : `<div class="inapp-pdf-page-scroll">
                       <img
                         src="${esc(v.pageDataUrl)}"
                         alt="${esc(v.title)} — ${t('Page', 'पृष्ठ')} ${v.currentPage + 1}"
                         class="inapp-pdf-page-img"
                         style="width:${v.fitWidth ? 100 : zoomPct}%;"
                       />
                     </div>`
                : v.loading
                  ? `<div class="inapp-pdf-state-card">${t('Opening NCERT PDF inside app…', 'ऐप के अंदर NCERT PDF खुल रहा है…')}</div>`
                  : `<iframe
                       src="${esc(iframeSrc)}"
                       title="${esc(v.title)}"
                       class="inapp-pdf-iframe ${v.nightMode ? 'is-inverted' : ''}"
                       style="${v.fitWidth ? '' : `transform:scale(${v.zoom.toFixed(2)});transform-origin:top left;`}"
                       sandbox="allow-scripts allow-forms"
                     ></iframe>`
          }
        </div>

        <div class="inapp-pdf-bottom-pill">
          <button type="button" class="pdf-pill-btn" id="btnPdfPrevPage" ${prevDisabled ? 'disabled' : ''} aria-label="${t('Previous Page', 'पिछला पेज')}">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M15 5L8 12L15 19" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>
          </button>
          <button type="button" class="pdf-pill-page" id="btnPdfPageJumpBtn" title="${t('Tap to jump to page', 'पेज पर जाएँ')}"><span class="tabular-nums">${t('Page', 'पेज')} ${v.currentPage + 1} / ${isNative ? v.pageCount : 'PDF'}</span></button>
          ${
            canStepPage
              ? `<input
                   type="number"
                   id="inputPdfPageJump"
                   class="inapp-pdf-page-input"
                   min="1"
                   ${isNative ? `max="${Math.max(1, v.pageCount)}"` : ''}
                   value="${v.currentPage + 1}"
                   aria-label="${t('Jump to page', 'पेज नंबर')}"
                 />`
              : ''
          }
          ${
            isNative
              ? `<input type="range" id="inputPdfPageScrub" class="pdf-scrub" min="1" max="${Math.max(1, v.pageCount)}" value="${v.currentPage + 1}" aria-label="${t('Scrub pages', 'पेज स्क्रब करें')}" />`
              : ''
          }
          <button type="button" class="pdf-pill-btn" id="btnPdfNextPage" ${nextDisabled ? 'disabled' : ''} aria-label="${t('Next Page', 'अगला पेज')}">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M9 5L16 12L9 19" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>
          </button>
          <span class="pdf-pill-divider"></span>
          <button type="button" class="pdf-pill-btn" id="btnPdfZoomOut" ${zoomOutDisabled ? 'disabled' : ''} aria-label="${t('Zoom Out', 'ज़ूम कम करें')}">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M5 12H19" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>
          </button>
          <button type="button" class="pdf-pill-zoomval tabular-nums" id="btnPdfZoomReset" title="${t('Reset zoom to 100%', 'ज़ूम 100% रीसेट करें')}">${zoomPct}%</button>
          <button type="button" class="pdf-pill-btn" id="btnPdfZoomIn" ${zoomInDisabled ? 'disabled' : ''} aria-label="${t('Zoom In', 'ज़ूम बढ़ाएँ')}">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 5V19M5 12H19" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>
          </button>
        </div>
      </div>
    </div>
  `;
}

export function bindInAppPdfModalEventsShared(adapter: PdfViewerHostAdapter): void {
  const closeBtn = document.getElementById('btnCloseInAppPdf');
  if (closeBtn) closeBtn.onclick = () => closeInAppPdfViewerShared(adapter);

  const backdrop = document.getElementById('inAppPdfBackdrop');
  if (backdrop) {
    backdrop.onclick = (ev) => {
      if (ev.target === backdrop) closeInAppPdfViewerShared(adapter);
    };
  }

  const setNightMode = (night: boolean) => {
    const v = adapter.getViewer();
    if (!v || v.nightMode === night) return;
    v.nightMode = night;
    if (v.mode === 'native') renderNativePdfPageShared(adapter, v.currentPage, v.zoom);
    else renderPreservingPdfScroll(adapter);
  };

  const btnDay = document.getElementById('btnPdfDay');
  if (btnDay) btnDay.onclick = () => setNightMode(false);
  const btnNight = document.getElementById('btnPdfNight');
  if (btnNight) btnNight.onclick = () => setNightMode(true);

  const btnFit = document.getElementById('btnPdfFitWidth');
  if (btnFit) {
    btnFit.onclick = () => {
      const v = adapter.getViewer();
      if (!v) return;
      v.fitWidth = !v.fitWidth;
      if (v.fitWidth) v.zoom = 1;
      if (v.mode === 'native') renderNativePdfPageShared(adapter, v.currentPage, v.zoom);
      else renderPreservingPdfScroll(adapter);
    };
  }

  const btnPrev = document.getElementById('btnPdfPrevPage');
  if (btnPrev) {
    btnPrev.onclick = () => {
      const v = adapter.getViewer();
      if (!v || v.currentPage <= 0) return;
      if (v.mode === 'native') renderNativePdfPageShared(adapter, v.currentPage - 1, v.zoom);
      else if (v.mode === 'web_blob') {
        v.currentPage -= 1;
        adapter.render();
      }
    };
  }

  const btnNext = document.getElementById('btnPdfNextPage');
  if (btnNext) {
    btnNext.onclick = () => {
      const v = adapter.getViewer();
      if (!v) return;
      if (v.mode === 'native') {
        if (v.currentPage < v.pageCount - 1) renderNativePdfPageShared(adapter, v.currentPage + 1, v.zoom);
      } else if (v.mode === 'web_blob') {
        v.currentPage += 1;
        adapter.render();
      }
    };
  }

  const inpJump = document.getElementById('inputPdfPageJump') as HTMLInputElement | null;
  if (inpJump) {
    inpJump.onchange = () => {
      const v = adapter.getViewer();
      if (!v) return;
      const rawNum = Math.max(1, Math.floor(Number(inpJump.value || 1)));
      const clamped = v.mode === 'native' ? Math.min(Math.max(1, v.pageCount), rawNum) : rawNum;
      const target = clamped - 1;
      if (v.mode === 'native') renderNativePdfPageShared(adapter, target, v.zoom);
      else if (v.mode === 'web_blob') {
        v.currentPage = target;
        adapter.render();
      }
    };
  }

  const btnJump = document.getElementById('btnPdfPageJumpBtn');
  if (btnJump && inpJump) {
    btnJump.onclick = () => {
      inpJump.focus();
      inpJump.select();
    };
  }

  const inpScrub = document.getElementById('inputPdfPageScrub') as HTMLInputElement | null;
  if (inpScrub) {
    inpScrub.onchange = () => {
      const v = adapter.getViewer();
      if (!v || v.mode !== 'native') return;
      const target = Math.max(1, Math.min(Math.max(1, v.pageCount), Number(inpScrub.value || 1))) - 1;
      renderNativePdfPageShared(adapter, target, v.zoom);
    };
  }

  const btnZOut = document.getElementById('btnPdfZoomOut');
  if (btnZOut) {
    btnZOut.onclick = () => {
      const v = adapter.getViewer();
      if (!v || v.zoom <= 1) return;
      const nextZoom = Math.max(1, Math.round((v.zoom - 0.25) * 100) / 100);
      v.fitWidth = nextZoom <= 1;
      if (v.mode === 'native') renderNativePdfPageShared(adapter, v.currentPage, nextZoom);
      else {
        v.zoom = nextZoom;
        renderPreservingPdfScroll(adapter);
      }
    };
  }

  const btnZIn = document.getElementById('btnPdfZoomIn');
  if (btnZIn) {
    btnZIn.onclick = () => {
      const v = adapter.getViewer();
      if (!v || v.zoom >= 3) return;
      const nextZoom = Math.min(3, Math.round((v.zoom + 0.25) * 100) / 100);
      v.fitWidth = false;
      if (v.mode === 'native') renderNativePdfPageShared(adapter, v.currentPage, nextZoom);
      else {
        v.zoom = nextZoom;
        renderPreservingPdfScroll(adapter);
      }
    };
  }

  const btnZReset = document.getElementById('btnPdfZoomReset');
  if (btnZReset) {
    btnZReset.onclick = () => {
      const v = adapter.getViewer();
      if (!v) return;
      v.fitWidth = true;
      if (v.mode === 'native') renderNativePdfPageShared(adapter, v.currentPage, 1);
      else {
        v.zoom = 1;
        renderPreservingPdfScroll(adapter);
      }
    };
  }

  const stageEl = document.getElementById('inAppPdfStage');
  if (stageEl) {
    let pinchStartDist = 0;
    let pinchStartZoom = 1;
    let touchStartTime = 0;
    let touchMoved = false;
    let lastTouchEndAt = 0;
    const twoFingerDist = (touches: TouchList) =>
      Math.hypot(touches[0].clientX - touches[1].clientX, touches[0].clientY - touches[1].clientY);

    stageEl.addEventListener(
      'touchstart',
      (ev) => {
        touchMoved = false;
        touchStartTime = Date.now();
        const v = adapter.getViewer();
        if (v && ev.touches.length === 2) {
          pinchStartDist = twoFingerDist(ev.touches);
          pinchStartZoom = v.zoom;
        }
      },
      { passive: true },
    );
    stageEl.addEventListener(
      'touchmove',
      (ev) => {
        touchMoved = true;
        const v = adapter.getViewer();
        if (!v || ev.touches.length !== 2 || pinchStartDist <= 0) return;
        const next = Math.max(1, Math.min(3, pinchStartZoom * (twoFingerDist(ev.touches) / pinchStartDist)));
        if (Math.abs(next - v.zoom) > 0.01) {
          v.zoom = Math.round(next * 100) / 100;
          v.fitWidth = false;
          const img = stageEl.querySelector<HTMLImageElement>('.inapp-pdf-page-img');
          if (img) img.style.width = `${Math.round(v.zoom * 100)}%`;
          const zVal = document.getElementById('btnPdfZoomReset');
          if (zVal) zVal.textContent = `${Math.round(v.zoom * 100)}%`;
          const zOutBtn = document.getElementById('btnPdfZoomOut') as HTMLButtonElement | null;
          if (zOutBtn) zOutBtn.disabled = v.zoom <= 1;
          const zInBtn = document.getElementById('btnPdfZoomIn') as HTMLButtonElement | null;
          if (zInBtn) zInBtn.disabled = v.zoom >= 3;
        }
      },
      { passive: true },
    );
    stageEl.addEventListener('touchend', (ev) => {
      lastTouchEndAt = Date.now();
      const quickTap = Date.now() - touchStartTime < 300;
      pinchStartDist = 0;
      const v = adapter.getViewer();
      if (quickTap && !touchMoved && ev.touches.length === 0 && v && !v.error && !v.loading) {
        v.chromeVisible = !v.chromeVisible;
        renderPreservingPdfScroll(adapter);
      }
    });
    stageEl.addEventListener('click', () => {
      if (Date.now() - lastTouchEndAt < 500) return;
      const v = adapter.getViewer();
      if (!v || v.error || v.loading) return;
      v.chromeVisible = !v.chromeVisible;
      renderPreservingPdfScroll(adapter);
    });
  }
}

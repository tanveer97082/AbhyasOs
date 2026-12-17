export const COOKIE_CONSENT_KEY = 'abhyasos.cookieConsent.v1';

export function renderCookieConsentBannerHtml(ui: (_en: string, _hi: string) => string): string {
  if (typeof window !== 'undefined' && (window as unknown as { AndroidBridge?: unknown }).AndroidBridge) return '';
  try {
    if (localStorage.getItem(COOKIE_CONSENT_KEY) === '1') return '';
  } catch {
    return '';
  }
  return `
    <aside id="cookieConsentBanner" class="no-print" role="region" aria-label="${ui('Essential storage notice', 'आवश्यक स्टोरेज सूचना')}" style="position:fixed;left:12px;right:12px;bottom:76px;z-index:1200;max-width:560px;margin:0 auto;padding:12px 14px;border-radius:14px;background:var(--surface,#0f172a);color:var(--text-primary,#f8fafc);border:1px solid var(--border-subtle,#334155);box-shadow:0 12px 32px rgba(2,6,23,0.35);display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px;font-size:12.5px;line-height:1.45;">
      <div style="flex:1 1 240px;">
        <strong>🍪 ${ui('Essential Storage Only', 'केवल आवश्यक स्टोरेज')}</strong> — ${ui('AbhyasOS uses localStorage for offline notes, progress &amp; sign-in. Zero ad trackers.', 'AbhyasOS ऑफ़लाइन नोट्स व प्रगति सहेजने के लिए localStorage उपयोग करता है — कोई विज्ञापन ट्रैकर नहीं।')}
      </div>
      <div style="display:flex;gap:8px;align-items:center;">
        <button type="button" class="btn btn-sm" id="btnOpenCookiePolicy">${ui('Cookie Policy', 'कुकी नीति')}</button>
        <button type="button" class="btn btn-primary btn-sm" id="btnAcceptCookieConsent">${ui('Accept Essential', 'स्वीकार करें')}</button>
      </div>
    </aside>
  `;
}

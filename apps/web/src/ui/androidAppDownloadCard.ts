import { esc, sanitizeHttpUrl } from '@shared/utils/mathSanitizer';

export interface AndroidAppDownloadCardRelease {
  releaseName: string;
  tagName: string;
  publishedAt?: string;
  apkName: string;
  apkSizeBytes: number;
}

export interface AndroidAppDownloadCardDeps {
  latestRelease: AndroidAppDownloadCardRelease | null;
  checking: boolean;
  releasesWebUrl: string;
  formatFileBytes: (_bytes: number) => string;
  ui: (_en: string, _hi: string) => string;
}

function formatShortApkVersion(rel: AndroidAppDownloadCardRelease): string {
  const buildMatch = /Build\s*#(\d+)/i.exec(rel.releaseName || '');
  if (buildMatch) return `v${buildMatch[1]}`;
  return rel.tagName || rel.releaseName || 'Latest';
}

export function renderAndroidAppDownloadCardHtml(deps: AndroidAppDownloadCardDeps): string {
  const { latestRelease: rel, checking, releasesWebUrl, formatFileBytes, ui } = deps;
  const safeReleasesUrl = sanitizeHttpUrl(releasesWebUrl, releasesWebUrl);
  const shortVer = rel ? formatShortApkVersion(rel) : '';
  const detailTooltip = rel
    ? `${rel.releaseName} (${rel.tagName}) · ${rel.apkName}`
    : ui('View all releases, SHA checksums & release notes on GitHub', 'GitHub पर सभी रिलीज़, SHA और विवरण देखें');
  const sizeLabel = rel && rel.apkSizeBytes > 0 ? formatFileBytes(rel.apkSizeBytes) : '';
  const badgeText = rel
    ? `${shortVer}${sizeLabel ? ` · ${sizeLabel}` : ''}`
    : checking
      ? ui('Checking…', 'जांच जारी…')
      : 'Android 7.0+';
  return `
    <section class="apk-banner" aria-label="${ui('Download the AbhyasOS Android App', 'AbhyasOS Android ऐप डाउनलोड करें')}">
      <div class="apk-banner-main">
        <div class="apk-banner-icon" aria-hidden="true">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="2" width="14" height="20" rx="2" ry="2"/><line x1="12" y1="18" x2="12.01" y2="18"/></svg>
        </div>
        <div class="apk-banner-copy">
          <div class="apk-banner-title-row">
            <h3 class="apk-banner-title">${ui('Get the AbhyasOS Android App', 'AbhyasOS Android ऐप पाएं')}</h3>
            <span class="apk-version-pill" title="${esc(detailTooltip)}">${esc(badgeText)}</span>
          </div>
          <p class="apk-banner-desc">
            ${ui(
              'Offline notes, timed CBT exams, AI/OCR tutor and print studio — one signed universal APK for Android phones.',
              'ऑफ़लाइन नोट्स, टाइम्ड CBT परीक्षा, AI/OCR ट्यूटर और प्रिंट स्टूडियो — Android फ़ोन के लिए एक साइन किया हुआ APK।',
            )}
          </p>
        </div>
      </div>
      <div class="apk-banner-actions">
        <button type="button" class="apk-dl-btn" id="btnWebDownloadApk" ${checking && !rel ? 'disabled' : ''}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
          <span>${checking && !rel ? ui('Checking…', 'जांच हो रही…') : ui('Download APK', 'APK डाउनलोड करें')}</span>
        </button>
        <div class="apk-banner-sublinks">
          <details class="apk-install-help">
            <summary>${ui('How to install', 'इंस्टॉल कैसे करें')}</summary>
            <div class="apk-install-steps">
              <span><strong>01</strong> ${ui('Tap Download APK above', 'ऊपर APK डाउनलोड पर टैप करें')}</span>
              <span><strong>02</strong> ${ui('Allow “Install via browser” &amp; open', '“ब्राउज़र से इंस्टॉल” की अनुमति दें और खोलें')}</span>
            </div>
          </details>
          <a href="${esc(safeReleasesUrl)}" target="_blank" rel="noopener noreferrer" class="apk-releases-link" title="${esc(detailTooltip)}">${ui('All releases', 'सभी रिलीज़')} ↗</a>
        </div>
      </div>
    </section>
  `;
}

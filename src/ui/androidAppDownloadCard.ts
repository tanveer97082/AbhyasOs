import { esc, sanitizeHttpUrl } from '../utils/mathSanitizer';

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
  return `
    <section class="settings-card" aria-label="${ui('Download the AbhyasOS Android App', 'AbhyasOS Android ऐप डाउनलोड करें')}" style="border:1px solid var(--brand);">
      <h3 style="margin:0 0 5px;">📲 ${ui('Get the AbhyasOS Android App', 'AbhyasOS Android ऐप पाएं')}</h3>
      <div style="font-size:12px;color:var(--muted);line-height:1.5;">
        ${ui(
          'Offline notes, timed CBT exams, AI/OCR tutor and print studio — one signed universal APK for Android phones.',
          'ऑफ़लाइन नोट्स, टाइम्ड CBT परीक्षा, AI/OCR ट्यूटर और प्रिंट स्टूडियो — Android फ़ोन के लिए एक साइन किया हुआ APK।',
        )}
      </div>
      ${
        rel
          ? `<div class="apk-meta-line" title="${esc(detailTooltip)}">
               <strong>${ui('Latest Version:', 'नवीनतम संस्करण:')} ${esc(shortVer)}</strong>${rel.publishedAt ? ` · ${ui('Updated', 'अपडेट')} ${esc(rel.publishedAt)}` : ''} · ${formatFileBytes(rel.apkSizeBytes)} · Android 7.0+
             </div>`
          : `<div style="margin-top:8px;font-size:11.6px;color:var(--muted);font-weight:700;">${checking ? ui('⏳ Checking latest release on GitHub…', '⏳ GitHub पर नवीनतम रिलीज़ जांची जा रही है…') : ''}</div>`
      }
      <div style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap;">
        <button type="button" class="btn btn-primary btn-sm" style="flex:1;min-width:180px;" id="btnWebDownloadApk" ${checking && !rel ? 'disabled' : ''}>
          ${checking && !rel ? `⏳ ${ui('Checking…', 'जांच हो रही…')}` : `⬇ ${ui('Download Android App (.apk)', 'Android ऐप डाउनलोड करें (.apk)')}${rel && rel.apkSizeBytes > 0 ? ` · ${formatFileBytes(rel.apkSizeBytes)}` : ''}`}
        </button>
        <a href="${esc(safeReleasesUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-sm" style="text-decoration:none;" title="${esc(detailTooltip)}">${ui('All releases ↗', 'सभी रिलीज़ ↗')}</a>
      </div>
      <details class="apk-install-help">
        <summary>ℹ️ ${ui('How to install (.apk)', 'इंस्टॉल कैसे करें (.apk)')}</summary>
        <div class="apk-install-steps">
          <span>1️⃣ ${ui('Tap Download above', 'ऊपर डाउनलोड पर टैप करें')}</span>
          <span>2️⃣ ${ui('Allow “Install via browser” &amp; Open', '“ब्राउज़र से इंस्टॉल” अनुमति दें व खोलें')}</span>
        </div>
      </details>
    </section>
  `;
}

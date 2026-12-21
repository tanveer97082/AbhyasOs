import type { WebReleaseInfo } from '@shared/types/appTypes';
import { sanitizeHttpUrl } from '@shared/utils/mathSanitizer';

export const GITHUB_LATEST_API = 'https://api.github.com/repos/tanveer97082/AbhyasOs/releases/latest';
export const GITHUB_RELEASES_WEB_URL = 'https://github.com/tanveer97082/AbhyasOs/releases/latest';

export async function fetchLatestGithubRelease(): Promise<
  { ok: true; rel: WebReleaseInfo } | { ok: false; message: string }
> {
  const resp = await fetch(GITHUB_LATEST_API, {
    headers: { Accept: 'application/vnd.github+json' },
  });
  if (!resp.ok) {
    return { ok: false, message: `GitHub Releases returned HTTP ${resp.status}.` };
  }
  const data = (await resp.json()) as {
    tag_name?: string;
    name?: string;
    body?: string;
    html_url?: string;
    published_at?: string;
    assets?: Array<{ name?: string; size?: number; browser_download_url?: string }>;
  };
  const assets = data.assets || [];
  const apkAsset =
    assets.find((a) => (a.name || '').toLowerCase().endsWith('.apk') && !(a.name || '').toLowerCase().includes('debug')) ||
    assets.find((a) => (a.name || '').toLowerCase().endsWith('.apk'));
  const tag = (data.tag_name || '').trim();
  if (!apkAsset || !apkAsset.browser_download_url) {
    return { ok: false, message: `Latest release (${tag || 'latest'}) does not have an .apk asset attached yet.` };
  }
  return {
    ok: true,
    rel: {
      tagName: tag,
      releaseName: (data.name || tag || 'Latest Release').trim(),
      releaseNotes: (data.body || 'Latest AbhyasOS release.').trim(),
      publishedAt: (data.published_at || '').slice(0, 10),
      apkName: apkAsset.name || 'AbhyasOS_Update.apk',
      apkDownloadUrl: apkAsset.browser_download_url,
      apkSizeBytes: apkAsset.size || 0,
      htmlUrl: data.html_url || '',
    },
  };
}

export function triggerBrowserApkDownload(rel: WebReleaseInfo): void {
  const url = sanitizeHttpUrl(rel.apkDownloadUrl, GITHUB_RELEASES_WEB_URL);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = rel.apkName || 'AbhyasOS.apk';
  anchor.rel = 'noopener';
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
}

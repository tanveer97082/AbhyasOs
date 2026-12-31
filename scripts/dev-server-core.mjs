import path from 'node:path';

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.htm': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.txt': 'text/plain; charset=utf-8',
};

const ROOT_SINGLE_FILES = new Set();

export function getMimeType(filePath) {
  const ext = path.extname(String(filePath || '')).toLowerCase();
  return MIME_TYPES[ext] || 'application/octet-stream';
}

export function normalizeUrlPath(rawUrl) {
  if (typeof rawUrl !== 'string' || !rawUrl) return '/';
  const withoutQuery = rawUrl.split('?')[0].split('#')[0];
  let decoded;
  try {
    decoded = decodeURIComponent(withoutQuery);
  } catch {
    return null;
  }
  if (decoded.includes('\0') || decoded.includes('\\')) {
    return null;
  }
  const rawSegments = decoded.split('/');
  if (rawSegments.includes('..')) {
    return null;
  }
  const normalized = path.posix.normalize(decoded.startsWith('/') ? decoded : `/${decoded}`);
  if (normalized === '..' || normalized.startsWith('../') || normalized.includes('/../')) {
    return null;
  }
  return normalized;
}

export function isPathInside(parentDir, targetPath) {
  const parent = path.resolve(parentDir);
  const target = path.resolve(targetPath);
  return target === parent || target.startsWith(parent + path.sep);
}

export function resolveRequestCandidates(rawUrl, config) {
  const urlPath = normalizeUrlPath(rawUrl);
  if (urlPath === null) {
    return { status: 400, urlPath: null, candidates: [] };
  }

  if (urlPath === '/favicon.ico') {
    return { status: 204, urlPath, candidates: [] };
  }

  const defaultIndex = config.indexFile || '/index.html';
  const mappedPath = urlPath === '/' ? defaultIndex : urlPath;

  if (ROOT_SINGLE_FILES.has(mappedPath) && config.workspaceRoot) {
    const candidate = path.resolve(config.workspaceRoot, mappedPath.slice(1));
    if (isPathInside(config.workspaceRoot, candidate)) {
      return { status: 200, urlPath: mappedPath, candidates: [candidate] };
    }
  }

  const candidates = [];
  const relativePath = mappedPath.replace(/^\/+/, '');

  if (config.primaryRoot) {
    const primaryCandidate = path.resolve(config.primaryRoot, relativePath);
    if (isPathInside(config.primaryRoot, primaryCandidate)) {
      candidates.push(primaryCandidate);
    }
  }

  if (
    (mappedPath.startsWith('/portal/') ||
      mappedPath.startsWith('/fonts/') ||
      mappedPath === '/update_router.json' ||
      mappedPath === '/exam_portal.html') &&
    Array.isArray(config.assetFallbackRoots)
  ) {
    for (const root of config.assetFallbackRoots) {
      const candidate = path.resolve(root, relativePath);
      if (isPathInside(root, candidate)) {
        candidates.push(candidate);
      }
    }
  }

  if (mappedPath.startsWith('/notes_data/') && Array.isArray(config.notesFallbackRoots)) {
    const notesRel = mappedPath.slice('/notes_data/'.length);
    for (const root of config.notesFallbackRoots) {
      const candidate = path.resolve(root, notesRel);
      if (isPathInside(root, candidate)) {
        candidates.push(candidate);
      }
    }
  }

  return { status: 200, urlPath: mappedPath, candidates };
}

import type { ActiveTab } from '@shared/types/appTypes';

// Client-side routing: URL pathname <-> state.tab is kept in sync here.
// Canonical routes: '/' dashboard, '/notes' notes, '/library' notes+ebooks,
// '/cbt' tests, '/revision' revision, '/feeds' notices. Aliases ('/tests',
// '/notices', '/dashboard', '/home') resolve to the same tab and are
// canonicalized with replaceState. Unknown paths fall back to dashboard.
export type NotesTopMode = 'notes' | 'ebooks';

export interface AbhyasHistoryState {
  abhyasTab?: ActiveTab;
  abhyasGuestTab?: ActiveTab;
  abhyasGateWindow?: string;
  abhyasReturnTab?: ActiveTab;
  abhyasNotesTopMode?: NotesTopMode;
}

export interface ResolvedRoute {
  tab: ActiveTab;
  // Only set for the notes tab: '/notes' -> 'notes', '/library' -> 'ebooks'.
  mode: NotesTopMode | null;
  // Deploy prefix captured from the pathname ('/app/notes' -> '/app'), '' at root.
  prefix: string;
  known: boolean;
}

const SEGMENT_ROUTES: Record<string, { tab: ActiveTab; mode: NotesTopMode | null }> = {
  dashboard: { tab: 'dashboard', mode: null },
  home: { tab: 'dashboard', mode: null },
  notes: { tab: 'notes', mode: 'notes' },
  library: { tab: 'notes', mode: 'ebooks' },
  cbt: { tab: 'tests', mode: null },
  tests: { tab: 'tests', mode: null },
  revision: { tab: 'revision', mode: null },
  feeds: { tab: 'notices', mode: null },
  notices: { tab: 'notices', mode: null },
};

const VALID_TABS: ReadonlySet<string> = new Set(['dashboard', 'notes', 'revision', 'tests', 'notices']);

export function isValidActiveTab(value: unknown): value is ActiveTab {
  return typeof value === 'string' && VALID_TABS.has(value);
}

export function resolvePathname(pathname: string): ResolvedRoute {
  const segments = pathname.split('/').filter((seg) => seg.length > 0);
  if (segments.length === 0) return { tab: 'dashboard', mode: null, prefix: '', known: true };
  const last = segments[segments.length - 1].toLowerCase();
  const route = SEGMENT_ROUTES[last];
  const prefix = segments.length > 1 ? `/${segments.slice(0, -1).join('/')}` : '';
  if (route) return { tab: route.tab, mode: route.mode, prefix, known: true };
  return { tab: 'dashboard', mode: null, prefix, known: false };
}

export function pathForTab(tab: ActiveTab, mode?: NotesTopMode | null, prefix = ''): string {
  const base = prefix.replace(/\/+$/, '');
  switch (tab) {
    case 'notes':
      return `${base}${mode === 'ebooks' ? '/library' : '/notes'}`;
    case 'tests':
      return `${base}/cbt`;
    case 'revision':
      return `${base}/revision`;
    case 'notices':
      return `${base}/feeds`;
    default:
      return `${base}/`;
  }
}

export function routeKey(tab: ActiveTab, mode?: NotesTopMode | null): string {
  return tab === 'notes' ? `notes:${mode === 'ebooks' ? 'ebooks' : 'notes'}` : tab;
}

// Pathname routing only makes sense over http(s). Under file:// (Android
// portal assets / local dist) pushState with a new path can throw or clobber
// the asset path, so callers fall back to marker-only history entries there.
export function isPathRoutingEnabled(): boolean {
  try {
    return window.location.protocol === 'http:' || window.location.protocol === 'https:';
  } catch {
    return false;
  }
}

let routePrefix = '';
let routePrefixCaptured = false;
let lastSyncedRouteKey: string | null = null;

export function captureRoutePrefix(pathname: string): void {
  routePrefix = resolvePathname(pathname).prefix;
  routePrefixCaptured = true;
}

// Initial tab/mode from the URL the user actually loaded (deep link). Falls
// back to dashboard/'notes' when pathname routing is disabled (file://).
export function resolveInitialRoute(): { tab: ActiveTab; notesTopMode: NotesTopMode } {
  if (!isPathRoutingEnabled()) return { tab: 'dashboard', notesTopMode: 'notes' };
  const resolved = resolvePathname(window.location.pathname);
  captureRoutePrefix(window.location.pathname);
  return { tab: resolved.tab, notesTopMode: resolved.mode ?? 'notes' };
}

export function markRouteSynced(tab: ActiveTab, mode?: NotesTopMode | null): void {
  lastSyncedRouteKey = routeKey(tab, mode);
}

function buildTabState(tab: ActiveTab, mode: NotesTopMode | null | undefined, guest: boolean): AbhyasHistoryState {
  const state: AbhyasHistoryState = { abhyasTab: tab };
  if (tab === 'notes') state.abhyasNotesTopMode = mode === 'ebooks' ? 'ebooks' : 'notes';
  if (guest) state.abhyasGuestTab = tab;
  return state;
}

function urlForTab(tab: ActiveTab, mode: NotesTopMode | null | undefined): string {
  const search = window.location.search || '';
  return `${pathForTab(tab, mode, routePrefix)}${search}`;
}

export function pushTabHistoryState(tab: ActiveTab, mode: NotesTopMode | null | undefined, opts: { guest?: boolean } = {}): void {
  try {
    const state = buildTabState(tab, mode, Boolean(opts.guest));
    if (isPathRoutingEnabled()) window.history.pushState(state, '', urlForTab(tab, mode));
    else window.history.pushState(state, '');
  } catch {
    // history unavailable
  }
  markRouteSynced(tab, mode);
}

export function replaceTabHistoryState(tab: ActiveTab, mode: NotesTopMode | null | undefined, opts: { guest?: boolean } = {}): void {
  try {
    const state = buildTabState(tab, mode, Boolean(opts.guest));
    if (isPathRoutingEnabled()) window.history.replaceState(state, '', urlForTab(tab, mode));
    else window.history.replaceState(state, '');
  } catch {
    // history unavailable
  }
  markRouteSynced(tab, mode);
}

// Syncs the URL to the tab that is actually being rendered. Called once per
// shell render from renderAppInner, so every tab change (nav clicks, quick
// actions, programmatic jumps) gets exactly one history entry, and unrelated
// re-renders (modals, timers) get none. `entryKey` is the route key captured
// at render entry: when the tab/mode changed *during* render (forced
// dashboard, forced ebooks mode) the URL describes entryKey, so we replace
// instead of push — otherwise browser Back would loop onto the forced view.
export function syncTabToUrl(
  tab: ActiveTab,
  mode: NotesTopMode | null | undefined,
  opts: { guest?: boolean; entryKey?: string } = {},
): void {
  const desiredKey = routeKey(tab, mode);
  if (desiredKey === lastSyncedRouteKey) return;
  if (!isPathRoutingEnabled()) {
    markRouteSynced(tab, mode);
    return;
  }
  if (!routePrefixCaptured) captureRoutePrefix(window.location.pathname);
  const desiredPath = pathForTab(tab, mode, routePrefix);
  const current = resolvePathname(window.location.pathname);
  const currentKey = routeKey(current.tab, current.mode);
  const useReplace =
    window.location.pathname === desiredPath || currentKey === desiredKey || (opts.entryKey !== undefined && currentKey === opts.entryKey);
  const state = buildTabState(tab, mode, Boolean(opts.guest));
  try {
    if (useReplace) window.history.replaceState(state, '', urlForTab(tab, mode));
    else window.history.pushState(state, '', urlForTab(tab, mode));
  } catch {
    // history unavailable
  }
  markRouteSynced(tab, mode);
}

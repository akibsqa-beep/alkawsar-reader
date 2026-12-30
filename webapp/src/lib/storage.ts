import {
  HOME_URL,
  type BookmarkItem,
  type ReaderPreferences,
  type ReaderTab,
} from '../types';

const STORAGE_KEYS = {
  tabs: 'alkawsar_reader_tabs_v1',
  activeTabId: 'alkawsar_reader_active_tab_v1',
  bookmarks: 'alkawsar_reader_bookmarks_v1',
  prefs: 'alkawsar_reader_prefs_v1',
} as const;

export const DEFAULT_PREFS: ReaderPreferences = {
  theme: 'paper',
  fontFamily: 'serif',
  fontSize: 18,
  lineHeight: 1.9,
  textAlign: 'left',
  defaultReadingMode: true,
};

export function createNewTab(url = HOME_URL, title = 'মাসিক আলকাউসার', viewMode: 'native' | 'web' = 'native'): ReaderTab {
  const now = Date.now();
  const id = `tab_${now}_${Math.random().toString(36).slice(2, 7)}`;
  return {
    id,
    url,
    title,
    history: [{ url, title }],
    historyIndex: 0,
    viewMode,
    scrollProgress: 0,
    createdAt: now,
    updatedAt: now,
  };
}

export function loadTabsState(): { tabs: ReaderTab[]; activeTabId: string } {
  try {
    const rawTabs = localStorage.getItem(STORAGE_KEYS.tabs);
    const rawActive = localStorage.getItem(STORAGE_KEYS.activeTabId);
    if (rawTabs) {
      const parsed = JSON.parse(rawTabs) as ReaderTab[];
      if (Array.isArray(parsed) && parsed.length > 0) {
        const activeId =
          rawActive && parsed.some((t) => t.id === rawActive) ? rawActive : parsed[0].id;
        return { tabs: parsed, activeTabId: activeId };
      }
    }
  } catch {
    // ignore corrupted storage
  }
  const initial = createNewTab();
  return { tabs: [initial], activeTabId: initial.id };
}

export function saveTabsState(tabs: ReaderTab[], activeTabId: string): void {
  try {
    localStorage.setItem(STORAGE_KEYS.tabs, JSON.stringify(tabs));
    localStorage.setItem(STORAGE_KEYS.activeTabId, activeTabId);
  } catch {
    // storage quota guard
  }
}

export function loadBookmarks(): BookmarkItem[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.bookmarks);
    if (raw) {
      const parsed = JSON.parse(raw) as BookmarkItem[];
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // ignore
  }
  return [];
}

export function saveBookmarks(bookmarks: BookmarkItem[]): boolean {
  try {
    localStorage.setItem(STORAGE_KEYS.bookmarks, JSON.stringify(bookmarks));
    return true;
  } catch {
    // If offline HTML pushed over quota, retry without embedded article bodies
    try {
      const compact = bookmarks.map(({ offlineArticle: _drop, ...rest }) => rest);
      localStorage.setItem(STORAGE_KEYS.bookmarks, JSON.stringify(compact));
      return true;
    } catch {
      return false;
    }
  }
}

export function loadPreferences(): ReaderPreferences {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.prefs);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<ReaderPreferences>;
      return { ...DEFAULT_PREFS, ...parsed };
    }
  } catch {
    // ignore
  }
  return DEFAULT_PREFS;
}

export function savePreferences(prefs: ReaderPreferences): void {
  try {
    localStorage.setItem(STORAGE_KEYS.prefs, JSON.stringify(prefs));
  } catch {
    // ignore
  }
}

export function applyThemeToDocument(theme: ReaderPreferences['theme']): void {
  const root = document.documentElement;
  root.classList.remove('dark', 'sepia');
  if (theme === 'dark') root.classList.add('dark');
  if (theme === 'sepia') root.classList.add('sepia');

  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) {
    metaTheme.setAttribute(
      'content',
      theme === 'dark' ? '#101413' : theme === 'sepia' ? '#F2E8D5' : '#0B4D3E'
    );
  }
}

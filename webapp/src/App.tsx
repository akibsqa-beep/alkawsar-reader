import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  BookOpen,
  Globe,
  Home,
  Layers,
  Library,
  Plus,
  Type,
  X,
} from 'lucide-react';
import {
  HOME_URL,
  ISSUES_URL,
  extractDomainPath,
  isArticleUrl,
  isHomeUrl,
  isIssuesIndexUrl,
  type AppScreen,
  type ArticlePayload,
  type ArticleSummary,
  type BookmarkItem,
  type IssueSummary,
  type ReaderPreferences,
  type ReaderTab,
} from './types';
import {
  applyThemeToDocument,
  createNewTab,
  loadBookmarks,
  loadPreferences,
  loadTabsState,
  saveBookmarks,
  savePreferences,
  saveTabsState,
} from './lib/storage';
import { AppLogo } from './components/AppLogo';
import { PWAInstallButton } from './components/PWAInstallButton';
import { OfflineBanner } from './components/OfflineBanner';
import { BookmarkModal } from './components/BookmarkModal';
import { ReaderSettingsSheet } from './components/ReaderSettingsSheet';
import { TabSwitcherView } from './components/TabSwitcherView';
import { BookmarksView } from './components/BookmarksView';
import { IssuesView } from './components/IssuesView';
import { HomeFeedView } from './components/HomeFeedView';
import { ListView } from './components/ListView';
import { ArticleReaderView } from './components/ArticleReaderView';

interface BookmarkModalTarget {
  url: string;
  originalTitle: string;
  section?: string;
  readingMinutes?: number;
  existingBookmark: BookmarkItem | null;
  articleForOffline: ArticlePayload | null;
}

export default function App() {
  const initialTabsState = useMemo(() => loadTabsState(), []);
  const [tabs, setTabs] = useState<ReaderTab[]>(initialTabsState.tabs);
  const [activeTabId, setActiveTabId] = useState<string>(initialTabsState.activeTabId);
  const [screen, setScreen] = useState<AppScreen>('browser');
  const [bookmarks, setBookmarks] = useState<BookmarkItem[]>(() => loadBookmarks());
  const [prefs, setPrefs] = useState<ReaderPreferences>(() => loadPreferences());

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [bookmarkTarget, setBookmarkTarget] = useState<BookmarkModalTarget | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const currentArticleRef = useRef<ArticlePayload | null>(null);

  const activeTab = useMemo(
    () => tabs.find((t) => t.id === activeTabId) || tabs[0],
    [tabs, activeTabId]
  );

  // Persist tabs, bookmarks & prefs
  useEffect(() => {
    saveTabsState(tabs, activeTabId);
  }, [tabs, activeTabId]);

  useEffect(() => {
    saveBookmarks(bookmarks);
  }, [bookmarks]);

  useEffect(() => {
    savePreferences(prefs);
    applyThemeToDocument(prefs.theme);
  }, [prefs]);

  const showToast = useCallback((message: string) => {
    setToast(message);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2200);
  }, []);

  const findBookmarkByUrl = useCallback(
    (url: string) => bookmarks.find((b) => b.url === url) || null,
    [bookmarks]
  );

  const existingFolders = useMemo(
    () => Array.from(new Set(bookmarks.map((b) => b.folder).filter(Boolean))),
    [bookmarks]
  );

  const navigateActiveTab = useCallback(
    (url: string, title = 'মাসিক আলকাউসার', options?: { viewMode?: 'native' | 'web' }) => {
      if (isIssuesIndexUrl(url)) {
        setScreen('issues');
        return;
      }
      currentArticleRef.current = null;
      setTabs((prev) =>
        prev.map((tab) => {
          if (tab.id !== activeTabId) return tab;
          const nextHistory = tab.history.slice(0, tab.historyIndex + 1);
          const last = nextHistory[nextHistory.length - 1];
          const history =
            last && last.url === url ? nextHistory : [...nextHistory, { url, title }];
          const viewMode = options?.viewMode ?? (isArticleUrl(url) ? 'native' : tab.viewMode);
          return {
            ...tab,
            url,
            title,
            history,
            historyIndex: history.length - 1,
            viewMode,
            scrollProgress: 0,
            updatedAt: Date.now(),
          };
        })
      );
      setScreen('browser');
      window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    },
    [activeTabId]
  );

  const openInNewTab = useCallback(
    (url: string, title = 'মাসিক আলকাউসার', switchTo = false) => {
      const nextTab = createNewTab(url, title, 'native');
      setTabs((prev) => [...prev, nextTab]);
      if (switchTo) {
        setActiveTabId(nextTab.id);
        setScreen('browser');
        window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
      } else {
        showToast('Opened in new tab');
      }
    },
    [showToast]
  );

  const handleOpenUrl = useCallback(
    (url: string, title: string, inNewTab = false) => {
      if (inNewTab) {
        openInNewTab(url, title, false);
      } else {
        navigateActiveTab(url, title);
      }
    },
    [openInNewTab, navigateActiveTab]
  );

  const handleOpenIssue = useCallback(
    (issue: IssueSummary, inNewTab = false) => {
      handleOpenUrl(issue.url, issue.title, inNewTab);
    },
    [handleOpenUrl]
  );

  const handleSearch = useCallback(
    (query: string) => {
      const searchUrl = `https://www.alkawsar.com/bn/search/?q=${encodeURIComponent(query)}`;
      navigateActiveTab(searchUrl, `খোঁজ: ${query}`, { viewMode: 'native' });
    },
    [navigateActiveTab]
  );

  const handleBack = () => {
    if (!activeTab || activeTab.historyIndex <= 0) return;
    const prevIdx = activeTab.historyIndex - 1;
    const target = activeTab.history[prevIdx];
    currentArticleRef.current = null;
    setTabs((prev) =>
      prev.map((tab) =>
        tab.id === activeTab.id
          ? {
              ...tab,
              url: target.url,
              title: target.title,
              historyIndex: prevIdx,
              updatedAt: Date.now(),
            }
          : tab
      )
    );
    setScreen('browser');
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  };

  const handleForward = () => {
    if (!activeTab || activeTab.historyIndex >= activeTab.history.length - 1) return;
    const nextIdx = activeTab.historyIndex + 1;
    const target = activeTab.history[nextIdx];
    currentArticleRef.current = null;
    setTabs((prev) =>
      prev.map((tab) =>
        tab.id === activeTab.id
          ? {
              ...tab,
              url: target.url,
              title: target.title,
              historyIndex: nextIdx,
              updatedAt: Date.now(),
            }
          : tab
      )
    );
    setScreen('browser');
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  };

  const handleToggleViewMode = useCallback(() => {
    if (!activeTab) return;
    setTabs((prev) =>
      prev.map((t) =>
        t.id === activeTab.id
          ? { ...t, viewMode: t.viewMode === 'native' ? 'web' : 'native', updatedAt: Date.now() }
          : t
      )
    );
    setScreen('browser');
  }, [activeTab]);

  const handleNewTab = useCallback(() => {
    const newTab = createNewTab(HOME_URL, 'মাসিক আলকাউসার', 'native');
    setTabs((prev) => [...prev, newTab]);
    setActiveTabId(newTab.id);
    setScreen('browser');
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, []);

  const handleCloseTab = useCallback(
    (tabId: string) => {
      setTabs((prev) => {
        if (prev.length === 1) {
          const fresh = createNewTab(HOME_URL, 'মাসিক আলকাউসার', 'native');
          setActiveTabId(fresh.id);
          return [fresh];
        }
        const next = prev.filter((t) => t.id !== tabId);
        if (tabId === activeTabId) {
          setActiveTabId(next[next.length - 1].id);
        }
        return next;
      });
    },
    [activeTabId]
  );

  const handleDuplicateTab = useCallback(
    (tabId: string) => {
      const source = tabs.find((t) => t.id === tabId);
      if (!source) return;
      const copy = createNewTab(source.url, source.title, source.viewMode);
      setTabs((prev) => [...prev, copy]);
      showToast('Tab duplicated');
    },
    [tabs, showToast]
  );

  const handleCloseOtherTabs = useCallback(
    (keepTabId: string) => {
      setTabs((prev) => prev.filter((t) => t.id === keepTabId));
      setActiveTabId(keepTabId);
      showToast('Closed other tabs');
    },
    [showToast]
  );

  const handleUpdateTabTitle = useCallback(
    (title: string) => {
      if (!activeTab || !title) return;
      setTabs((prev) =>
        prev.map((t) => {
          if (t.id !== activeTab.id || t.title === title) return t;
          const history = t.history.map((h, i) =>
            i === t.historyIndex ? { ...h, title } : h
          );
          return { ...t, title, history };
        })
      );
    },
    [activeTab]
  );

  const handleScrollProgress = useCallback(
    (progress: number) => {
      setTabs((prev) =>
        prev.map((t) => (t.id === activeTabId && t.scrollProgress !== progress ? { ...t, scrollProgress: progress } : t))
      );
    },
    [activeTabId]
  );

  // Bookmark handlers
  const handleSaveBookmark = (payload: {
    url: string;
    customName: string;
    originalTitle: string;
    folder: string;
    note?: string;
    section?: string;
    readingMinutes?: number;
    offlineArticle?: ArticlePayload;
  }) => {
    setBookmarks((prev) => {
      const existing = prev.find((b) => b.url === payload.url);
      if (existing) {
        return prev.map((b) =>
          b.url === payload.url
            ? {
                ...b,
                customName: payload.customName,
                folder: payload.folder,
                note: payload.note,
                section: payload.section ?? b.section,
                readingMinutes: payload.readingMinutes ?? b.readingMinutes,
                offlineArticle: payload.offlineArticle,
              }
            : b
        );
      }
      const next: BookmarkItem = {
        id: `bm_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        url: payload.url,
        customName: payload.customName,
        originalTitle: payload.originalTitle,
        folder: payload.folder,
        note: payload.note,
        section: payload.section,
        readingMinutes: payload.readingMinutes,
        savedAt: Date.now(),
        offlineArticle: payload.offlineArticle,
      };
      return [next, ...prev];
    });
    showToast(`Saved "${payload.customName}"`);
  };

  const handleDeleteBookmark = (id: string) => {
    setBookmarks((prev) => prev.filter((b) => b.id !== id));
    showToast('Bookmark removed');
  };

  const handleImportBookmarks = (items: BookmarkItem[]) => {
    setBookmarks((prev) => {
      const map = new Map(prev.map((b) => [b.url, b]));
      items.forEach((item) => {
        if (item && item.url && item.customName) {
          map.set(item.url, {
            ...item,
            id: item.id || `bm_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            folder: item.folder || 'General',
            savedAt: item.savedAt || Date.now(),
          });
        }
      });
      return Array.from(map.values()).sort((a, b) => b.savedAt - a.savedAt);
    });
  };

  const openBookmarkModalForCurrent = (articleForOffline: ArticlePayload | null = null) => {
    if (!activeTab) return;
    const existing = findBookmarkByUrl(activeTab.url);
    const offlineCopy =
      articleForOffline ||
      (currentArticleRef.current?.sourceUrl === activeTab.url ? currentArticleRef.current : null);
    setBookmarkTarget({
      url: activeTab.url,
      originalTitle: offlineCopy?.title || activeTab.title || 'মাসিক আলকাউসার',
      section: offlineCopy?.section,
      readingMinutes: offlineCopy?.readingMinutes,
      existingBookmark: existing,
      articleForOffline: offlineCopy,
    });
  };

  const openQuickBookmarkForSummary = (article: ArticleSummary) => {
    const existing = findBookmarkByUrl(article.url);
    setBookmarkTarget({
      url: article.url,
      originalTitle: article.title,
      section: article.section,
      existingBookmark: existing,
      articleForOffline: null,
    });
  };

  // Listen to link clicks & search submissions inside the live Web View iframe
  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      const data = event.data as {
        type?: string;
        url?: string;
        title?: string;
        newTab?: boolean;
        query?: string;
      } | null;
      if (!data || typeof data !== 'object') return;
      if (data.type === 'ALK_NAVIGATE' && data.url) {
        if (data.newTab) {
          openInNewTab(data.url, data.title || 'মাসিক আলকাউসার', false);
        } else {
          navigateActiveTab(data.url, data.title || 'মাসিক আলকাউসার', {
            viewMode: isArticleUrl(data.url) ? 'native' : 'web',
          });
        }
      } else if (data.type === 'ALK_SEARCH' && data.query) {
        handleSearch(data.query);
      }
    };
    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [navigateActiveTab, openInNewTab, handleSearch]);

  const activeBookmark = activeTab ? findBookmarkByUrl(activeTab.url) : null;
  const canGoBack = Boolean(activeTab && activeTab.historyIndex > 0);
  const canGoForward = Boolean(
    activeTab && activeTab.historyIndex < activeTab.history.length - 1
  );

  const renderBrowserBody = () => {
    if (!activeTab) return null;

    if (activeTab.viewMode === 'web') {
      return (
        <div className="w-full h-[calc(100dvh-110px)] lg:h-[calc(100dvh-52px)] bg-white">
          <iframe
            key={activeTab.url}
            src={`/api/proxy?url=${encodeURIComponent(activeTab.url)}`}
            title={activeTab.title}
            className="w-full h-full border-0"
            sandbox="allow-scripts allow-same-origin allow-forms"
          />
        </div>
      );
    }

    if (isHomeUrl(activeTab.url)) {
      return (
        <HomeFeedView
          bookmarks={bookmarks}
          onOpenUrl={handleOpenUrl}
          onQuickBookmark={openQuickBookmarkForSummary}
          onSearch={handleSearch}
          onOpenIssuesTab={() => setScreen('issues')}
          onToggleWebMode={handleToggleViewMode}
        />
      );
    }

    if (isArticleUrl(activeTab.url)) {
      return (
        <ArticleReaderView
          url={activeTab.url}
          prefs={prefs}
          existingBookmark={activeBookmark}
          onArticleLoaded={(art) => {
            currentArticleRef.current = art;
            handleUpdateTabTitle(art.title);
          }}
          onScrollProgress={handleScrollProgress}
          onOpenSettings={() => setSettingsOpen(true)}
          onOpenBookmarkModal={(art) => openBookmarkModalForCurrent(art)}
          onOpenUrl={handleOpenUrl}
          onToggleWebMode={handleToggleViewMode}
        />
      );
    }

    return (
      <ListView
        url={activeTab.url}
        bookmarks={bookmarks}
        onTitleResolved={handleUpdateTabTitle}
        onOpenUrl={handleOpenUrl}
        onQuickBookmark={openQuickBookmarkForSummary}
        onToggleWebMode={handleToggleViewMode}
      />
    );
  };

  return (
    <div className="min-h-dvh bg-[var(--canvas)] text-[var(--ink)] flex">
      {/* Desktop Persistent Sidebar */}
      <aside className="hidden lg:flex lg:w-72 lg:flex-col lg:fixed lg:inset-y-0 lg:left-0 border-r border-[var(--hairline)] bg-[var(--surface)] z-30">
        <div className="h-[52px] px-4 border-b border-[var(--hairline)] flex items-center gap-2.5 shrink-0">
          <AppLogo size={28} className="shrink-0" />
          <span className="text-base font-bold tracking-tight text-[var(--ink)] whitespace-nowrap">
            Al-Kawsar Reader
          </span>
        </div>

        <nav className="p-3 space-y-1 border-b border-[var(--hairline)]">
          <button
            type="button"
            onClick={() => {
              setScreen('browser');
              if (!isHomeUrl(activeTab.url)) navigateActiveTab(HOME_URL, 'মাসিক আলকাউসার', { viewMode: 'native' });
            }}
            className={`w-full min-h-[42px] px-3 rounded-xl flex items-center gap-3 text-sm font-medium transition-colors cursor-pointer ${
              screen === 'browser' && isHomeUrl(activeTab.url)
                ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                : 'text-[var(--ink)] hover:bg-[var(--surface-muted)]'
            }`}
          >
            <Home className="h-4 w-4 shrink-0" />
            <span>Home</span>
          </button>

          <button
            type="button"
            onClick={() => setScreen('issues')}
            className={`w-full min-h-[42px] px-3 rounded-xl flex items-center gap-3 text-sm font-medium transition-colors cursor-pointer ${
              screen === 'issues'
                ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                : 'text-[var(--ink)] hover:bg-[var(--surface-muted)]'
            }`}
          >
            <Library className="h-4 w-4 shrink-0" />
            <span>All Issues</span>
          </button>

          <button
            type="button"
            onClick={() => setScreen('bookmarks')}
            className={`w-full min-h-[42px] px-3 rounded-xl flex items-center justify-between text-sm font-medium transition-colors cursor-pointer ${
              screen === 'bookmarks'
                ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                : 'text-[var(--ink)] hover:bg-[var(--surface-muted)]'
            }`}
          >
            <span className="flex items-center gap-3">
              <Bookmark className="h-4 w-4 shrink-0" />
              <span>Bookmarks</span>
            </span>
            {bookmarks.length > 0 && (
              <span className="text-xs tabular-nums text-[var(--ink-muted)]">{bookmarks.length}</span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setScreen('tabs')}
            className={`w-full min-h-[42px] px-3 rounded-xl flex items-center justify-between text-sm font-medium transition-colors cursor-pointer ${
              screen === 'tabs'
                ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                : 'text-[var(--ink)] hover:bg-[var(--surface-muted)]'
            }`}
          >
            <span className="flex items-center gap-3">
              <Layers className="h-4 w-4 shrink-0" />
              <span>Tab Overview</span>
            </span>
            <span className="text-xs tabular-nums text-[var(--ink-muted)]">{tabs.length}</span>
          </button>
        </nav>

        {/* Open Tabs Strip */}
        <div className="flex-1 overflow-y-auto p-3">
          <div className="flex items-center justify-between px-1 mb-2">
            <span className="text-xs font-medium text-[var(--ink-muted)]">
              Open Tabs ({tabs.length})
            </span>
            <button
              type="button"
              onClick={handleNewTab}
              className="min-h-[30px] px-2 rounded-lg inline-flex items-center gap-1 text-xs font-medium text-[var(--accent)] hover:bg-[var(--accent-soft)] cursor-pointer"
              title="New Tab"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>New</span>
            </button>
          </div>
          <div className="space-y-1">
            {tabs.map((tab) => {
              const selected = screen === 'browser' && tab.id === activeTabId;
              return (
                <div
                  key={tab.id}
                  onClick={() => {
                    setActiveTabId(tab.id);
                    setScreen('browser');
                  }}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setActiveTabId(tab.id);
                      setScreen('browser');
                    }
                  }}
                  className={`group flex items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left transition-colors cursor-pointer ${
                    selected
                      ? 'bg-[var(--surface-muted)] text-[var(--ink)] font-medium'
                      : 'text-[var(--ink-muted)] hover:bg-[var(--surface-muted)]/60 hover:text-[var(--ink)]'
                  }`}
                >
                  <span className="text-xs truncate flex-1">{tab.title || 'মাসিক আলকাউসার'}</span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleCloseTab(tab.id);
                    }}
                    className="p-1 rounded-md opacity-60 hover:opacity-100 hover:bg-[var(--hairline)]/60 cursor-pointer"
                    aria-label={`Close ${tab.title}`}
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        <div className="p-3 border-t border-[var(--hairline)] space-y-2">
          <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[var(--surface-muted)]">
            {(['paper', 'sepia', 'dark'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setPrefs((prev) => ({ ...prev, theme: t }))}
                className={`min-h-[34px] rounded-lg text-xs font-medium capitalize transition-colors cursor-pointer ${
                  prefs.theme === t
                    ? 'bg-[var(--surface)] text-[var(--ink)] shadow-xs'
                    : 'text-[var(--ink-muted)]'
                }`}
              >
                {t === 'dark' ? 'Night' : t === 'paper' ? 'Paper' : 'Sepia'}
              </button>
            ))}
          </div>
          <PWAInstallButton />
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 lg:pl-72 min-w-0 flex flex-col">
        {/* Top App Bar (52px compact) */}
        <header className="sticky top-0 z-30 h-[52px] px-2 sm:px-4 border-b border-[var(--hairline)] bg-[var(--surface)]/92 backdrop-blur-md flex items-center justify-between gap-2">
          <div className="flex items-center gap-1 min-w-0 flex-1">
            {/* Mobile back / logo */}
            {screen === 'browser' && canGoBack ? (
              <button
                type="button"
                onClick={handleBack}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[var(--ink)] hover:bg-[var(--surface-muted)] cursor-pointer shrink-0"
                aria-label="Go back"
              >
                <ArrowLeft className="h-5 w-5" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setScreen('browser');
                  navigateActiveTab(HOME_URL, 'মাসিক আলকাউসার', { viewMode: 'native' });
                }}
                className="lg:hidden min-h-[44px] px-1.5 flex items-center gap-2 shrink-0 cursor-pointer"
                aria-label="Al-Kawsar Home"
              >
                <AppLogo size={26} />
              </button>
            )}

            {canGoForward && (
              <button
                type="button"
                onClick={handleForward}
                className="hidden sm:flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl text-[var(--ink)] hover:bg-[var(--surface-muted)] cursor-pointer shrink-0"
                aria-label="Go forward"
              >
                <ArrowRight className="h-4.5 w-4.5" />
              </button>
            )}

            <div className="min-w-0 flex-1 pl-1">
              <p className="text-sm font-semibold text-[var(--ink)] truncate leading-tight">
                {screen === 'issues'
                  ? 'All Issues'
                  : screen === 'bookmarks'
                    ? 'Bookmarks'
                    : screen === 'tabs'
                      ? `Open Tabs (${tabs.length})`
                      : activeTab?.title || 'Al-Kawsar'}
              </p>
              {screen === 'browser' && activeTab && (
                <p className="text-[11px] text-[var(--ink-muted)] truncate leading-tight">
                  {extractDomainPath(activeTab.url)}
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-0.5 shrink-0">
            {screen === 'browser' && (
              <>
                <button
                  type="button"
                  onClick={handleToggleViewMode}
                  className={`min-h-[42px] min-w-[42px] flex items-center justify-center rounded-xl transition-colors cursor-pointer ${
                    activeTab?.viewMode === 'web'
                      ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                      : 'text-[var(--ink-muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--ink)]'
                  }`}
                  title={
                    activeTab?.viewMode === 'web'
                      ? 'Switch to Reading Mode'
                      : 'Switch to Original Live Site'
                  }
                  aria-label="Toggle reading mode"
                >
                  {activeTab?.viewMode === 'web' ? (
                    <BookOpen className="h-4.5 w-4.5" />
                  ) : (
                    <Globe className="h-4.5 w-4.5" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => openBookmarkModalForCurrent()}
                  className={`min-h-[42px] min-w-[42px] flex items-center justify-center rounded-xl transition-colors cursor-pointer ${
                    activeBookmark
                      ? 'text-[var(--accent)] bg-[var(--accent-soft)]'
                      : 'text-[var(--ink-muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--ink)]'
                  }`}
                  title={activeBookmark ? `Edit bookmark: ${activeBookmark.customName}` : 'Bookmark this page'}
                  aria-label="Bookmark this page"
                >
                  <Bookmark
                    className="h-4.5 w-4.5"
                    fill={activeBookmark ? 'currentColor' : 'none'}
                  />
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="min-h-[42px] min-w-[42px] flex items-center justify-center rounded-xl text-[var(--ink-muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--ink)] cursor-pointer"
              title="Reading Settings"
              aria-label="Reading Settings"
            >
              <Type className="h-4.5 w-4.5" />
            </button>

            <div className="lg:hidden">
              <PWAInstallButton compact className="ml-1" />
            </div>
          </div>
        </header>

        {/* Main Scrollable Content */}
        <main className="flex-1 min-w-0">
          {screen === 'browser' && renderBrowserBody()}
          {screen === 'issues' && (
            <IssuesView
              onOpenIssue={(issue, inNewTab) => handleOpenIssue(issue, inNewTab)}
            />
          )}
          {screen === 'bookmarks' && (
            <BookmarksView
              bookmarks={bookmarks}
              onOpen={(url, title, inNewTab) => {
                if (inNewTab) {
                  openInNewTab(url, title, true);
                } else {
                  navigateActiveTab(url, title, { viewMode: 'native' });
                }
              }}
              onEdit={(bm) =>
                setBookmarkTarget({
                  url: bm.url,
                  originalTitle: bm.originalTitle,
                  section: bm.section,
                  readingMinutes: bm.readingMinutes,
                  existingBookmark: bm,
                  articleForOffline: bm.offlineArticle || null,
                })
              }
              onDelete={handleDeleteBookmark}
              onImport={handleImportBookmarks}
            />
          )}
          {screen === 'tabs' && (
            <TabSwitcherView
              tabs={tabs}
              activeTabId={activeTabId}
              onSelectTab={(id) => {
                setActiveTabId(id);
                setScreen('browser');
              }}
              onCloseTab={handleCloseTab}
              onNewTab={handleNewTab}
              onDuplicateTab={handleDuplicateTab}
              onCloseOthers={handleCloseOtherTabs}
            />
          )}
        </main>
      </div>

      {/* Mobile Fixed Bottom Thumb Navigation Bar (58px, total sticky 110px <= 15% cap) */}
      <nav
        aria-label="Primary navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-30 border-t border-[var(--hairline)] bg-[var(--surface)]/95 backdrop-blur-md pb-safe"
      >
        <div className="grid grid-cols-4 h-[58px]">
          <button
            type="button"
            onClick={() => {
              if (screen === 'browser' && activeTab && !isHomeUrl(activeTab.url)) {
                navigateActiveTab(HOME_URL, 'মাসিক আলকাউসার', { viewMode: 'native' });
              } else {
                setScreen('browser');
              }
            }}
            className={`flex flex-col items-center justify-center gap-0.5 cursor-pointer ${
              screen === 'browser' ? 'text-[var(--accent)]' : 'text-[var(--ink-muted)]'
            }`}
          >
            <Home className="h-5 w-5" strokeWidth={screen === 'browser' ? 2.4 : 1.8} />
            <span className="text-[11px] font-medium leading-none">Home</span>
          </button>

          <button
            type="button"
            onClick={() => setScreen('issues')}
            className={`flex flex-col items-center justify-center gap-0.5 cursor-pointer ${
              screen === 'issues' ? 'text-[var(--accent)]' : 'text-[var(--ink-muted)]'
            }`}
          >
            <Library className="h-5 w-5" strokeWidth={screen === 'issues' ? 2.4 : 1.8} />
            <span className="text-[11px] font-medium leading-none">Issues</span>
          </button>

          <button
            type="button"
            onClick={() => setScreen('bookmarks')}
            className={`flex flex-col items-center justify-center gap-0.5 cursor-pointer ${
              screen === 'bookmarks' ? 'text-[var(--accent)]' : 'text-[var(--ink-muted)]'
            }`}
          >
            <Bookmark
              className="h-5 w-5"
              strokeWidth={screen === 'bookmarks' ? 2.4 : 1.8}
              fill={screen === 'bookmarks' ? 'currentColor' : 'none'}
            />
            <span className="text-[11px] font-medium leading-none">Bookmarks</span>
          </button>

          <button
            type="button"
            onClick={() => setScreen('tabs')}
            className={`flex flex-col items-center justify-center gap-0.5 cursor-pointer ${
              screen === 'tabs' ? 'text-[var(--accent)]' : 'text-[var(--ink-muted)]'
            }`}
          >
            <span
              className={`h-5 w-5 rounded-[5px] border-[1.8px] flex items-center justify-center text-[11px] font-bold tabular-nums leading-none ${
                screen === 'tabs'
                  ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-ink)]'
                  : 'border-current'
              }`}
            >
              {tabs.length > 99 ? '99' : tabs.length}
            </span>
            <span className="text-[11px] font-medium leading-none">Tabs</span>
          </button>
        </div>
      </nav>

      {/* Sheets & Modals */}
      <BookmarkModal
        isOpen={Boolean(bookmarkTarget)}
        onClose={() => setBookmarkTarget(null)}
        url={bookmarkTarget?.url || HOME_URL}
        originalTitle={bookmarkTarget?.originalTitle || ''}
        section={bookmarkTarget?.section}
        readingMinutes={bookmarkTarget?.readingMinutes}
        existingBookmark={bookmarkTarget?.existingBookmark || null}
        articleForOffline={bookmarkTarget?.articleForOffline || null}
        existingFolders={existingFolders}
        onSave={handleSaveBookmark}
        onDelete={handleDeleteBookmark}
      />

      <ReaderSettingsSheet
        isOpen={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        prefs={prefs}
        onChange={(next) => setPrefs((prev) => ({ ...prev, ...next }))}
      />

      <OfflineBanner />

      {/* Transient toast */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-[72px] lg:bottom-6 left-1/2 -translate-x-1/2 z-50 rounded-xl bg-[var(--ink)] text-[var(--canvas)] px-4 py-2 text-xs font-medium shadow-lg whitespace-nowrap"
        >
          {toast}
        </div>
      )}
    </div>
  );
}

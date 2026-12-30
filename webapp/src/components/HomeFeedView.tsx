import { useEffect, useState, type FormEvent } from 'react';
import { Bookmark, ExternalLink, RefreshCw, Search } from 'lucide-react';
import type { ArticleSummary, BookmarkItem, HomePayload, IssueSummary } from '../types';
import { AppLogo } from './AppLogo';

interface HomeFeedViewProps {
  bookmarks: BookmarkItem[];
  onOpenUrl: (url: string, title: string, inNewTab?: boolean) => void;
  onQuickBookmark: (article: ArticleSummary) => void;
  onSearch: (query: string) => void;
  onOpenIssuesTab: () => void;
  onToggleWebMode: () => void;
}

function RecentIssueCard({
  issue,
  onOpen,
}: {
  issue: IssueSummary;
  onOpen: (issue: IssueSummary) => void;
}) {
  const [broken, setBroken] = useState(false);

  return (
    <button
      type="button"
      onClick={() => onOpen(issue)}
      className="w-28 sm:w-32 shrink-0 text-left group cursor-pointer"
    >
      {issue.coverUrl && !broken ? (
        <img
          src={issue.coverUrl}
          alt={issue.title}
          referrerPolicy="no-referrer"
          onError={() => setBroken(true)}
          className="aspect-[3/4] w-full rounded-xl object-cover border border-[var(--hairline)] bg-[var(--surface-muted)]"
          loading="lazy"
        />
      ) : (
        <div className="aspect-[3/4] w-full rounded-xl bg-[var(--accent)] text-[#FAF7F0] flex flex-col items-center justify-center p-2 text-center gap-2">
          <AppLogo size={28} />
          <span className="text-[10px] font-medium line-clamp-2">{issue.title}</span>
        </div>
      )}
      <p className="mt-1.5 text-xs font-medium text-[var(--ink)] line-clamp-2 leading-snug group-hover:text-[var(--accent)]">
        {issue.title}
      </p>
    </button>
  );
}

export function HomeFeedView({
  bookmarks,
  onOpenUrl,
  onQuickBookmark,
  onSearch,
  onOpenIssuesTab,
  onToggleWebMode,
}: HomeFeedViewProps) {
  const [data, setData] = useState<HomePayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchInput, setSearchInput] = useState('');

  const bookmarkedUrls = new Set(bookmarks.map((b) => b.url));

  const fetchHome = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/home');
      if (!res.ok) throw new Error('Unable to reach alkawsar.com/bn right now.');
      const json = (await res.json()) as HomePayload;
      setData(json);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load homepage.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void fetchHome();
  }, []);

  const handleSearchSubmit = (e: FormEvent) => {
    e.preventDefault();
    const q = searchInput.trim();
    if (!q) return;
    onSearch(q);
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-4 sm:py-6 pb-24 lg:pb-12">
      {/* Live Search */}
      <form onSubmit={handleSearchSubmit} className="flex items-center gap-2">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--ink-muted)]" />
          <input
            type="search"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="বাংলায় খুঁজুন (যেমন: নামায, যাকাত, রোযা)…"
            className="w-full min-h-[46px] rounded-xl border border-[var(--hairline)] bg-[var(--surface)] pl-10 pr-4 text-sm text-[var(--ink)] placeholder:text-[var(--ink-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
          />
        </div>
        <button
          type="submit"
          className="min-h-[46px] px-4 rounded-xl bg-[var(--accent)] text-[var(--accent-ink)] text-sm font-medium hover:bg-[var(--accent-hover)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          Search
        </button>
      </form>

      {/* Current Issue Banner */}
      <div className="mt-4 rounded-2xl bg-[var(--accent)] text-[#FAF7F0] p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-0">
            <p className="text-xs text-[#D8BC83] font-medium">
              {data?.issueDate || 'মাসিক আলকাউসার · alkawsar.com/bn'}
            </p>
            <h1 className="mt-1 text-2xl sm:text-3xl font-bold font-serif leading-tight text-balance">
              {data?.issueVolume || 'মাসিক আলকাউসার'}
            </h1>
            <p className="mt-1.5 text-sm text-[#FAF7F0]/85">
              Tap any article to open it in distraction-free Reading Mode.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => void fetchHome()}
              className="min-h-[42px] min-w-[42px] flex items-center justify-center rounded-xl bg-white/15 hover:bg-white/25 text-[#FAF7F0] transition-colors cursor-pointer"
              aria-label="Refresh home feed"
              title="Refresh"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>
      </div>

      {/* Quick Section Navigation Strip */}
      {data?.quickSections && data.quickSections.length > 0 && (
        <div className="mt-4 flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
          {data.quickSections.map((sec) => (
            <button
              key={sec.url}
              type="button"
              onClick={() => onOpenUrl(sec.url, sec.label, false)}
              className="min-h-[40px] px-3.5 rounded-xl border border-[var(--hairline)] bg-[var(--surface)] text-sm font-medium text-[var(--ink)] hover:border-[var(--accent)] hover:text-[var(--accent)] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {sec.label}
            </button>
          ))}
        </div>
      )}

      {/* Loading skeleton */}
      {loading && !data && (
        <div className="mt-6 space-y-4 animate-pulse">
          <div className="h-36 rounded-2xl bg-[var(--surface-muted)]" />
          <div className="grid sm:grid-cols-2 gap-4">
            <div className="h-28 rounded-2xl bg-[var(--surface-muted)]" />
            <div className="h-28 rounded-2xl bg-[var(--surface-muted)]" />
          </div>
        </div>
      )}

      {/* Error */}
      {error && !data && (
        <div className="mt-6 rounded-2xl border border-[var(--hairline)] bg-[var(--surface)] p-6 text-center">
          <p className="text-sm text-[var(--ink)]">{error}</p>
          <p className="mt-1 text-xs text-[var(--ink-muted)]">
            You can still read any articles saved offline in your Bookmarks tab.
          </p>
          <div className="mt-4 flex items-center justify-center gap-2">
            <button
              type="button"
              onClick={() => void fetchHome()}
              className="min-h-[44px] rounded-xl bg-[var(--accent)] px-5 text-sm font-medium text-[var(--accent-ink)] cursor-pointer"
            >
              Retry
            </button>
            <button
              type="button"
              onClick={onToggleWebMode}
              className="min-h-[44px] rounded-xl border border-[var(--hairline)] px-5 text-sm font-medium text-[var(--ink)] cursor-pointer"
            >
              Open Live Site
            </button>
          </div>
        </div>
      )}

      {/* Lead & Featured Articles */}
      {data && (
        <>
          {data.leadArticle && (
            <section className="mt-6">
              <div className="rounded-2xl border border-[var(--hairline)] bg-[var(--surface)] p-5 sm:p-6">
                <div className="flex items-start justify-between gap-3">
                  <button
                    type="button"
                    onClick={() =>
                      onOpenUrl(data.leadArticle!.url, data.leadArticle!.title, false)
                    }
                    className="min-w-0 flex-1 text-left cursor-pointer group"
                  >
                    <p className="text-xs font-medium text-[var(--accent)]">
                      {data.leadArticle.section || 'প্রধান প্রবন্ধ'}
                    </p>
                    <h2 className="mt-1.5 text-xl sm:text-2xl font-bold font-serif leading-snug text-[var(--accent)] group-hover:underline transition-colors text-balance">
                      {data.leadArticle.title}
                    </h2>
                    {data.leadArticle.excerpt && (
                      <p className="mt-2.5 text-sm leading-relaxed text-[var(--ink-muted)] line-clamp-3 font-serif">
                        {data.leadArticle.excerpt}
                      </p>
                    )}
                  </button>
                </div>
                <div className="mt-4 pt-3 border-t border-[var(--hairline)] flex items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() =>
                      onOpenUrl(data.leadArticle!.url, data.leadArticle!.title, false)
                    }
                    className="min-h-[40px] text-sm font-semibold text-[var(--accent)] hover:underline cursor-pointer"
                  >
                    Read article
                  </button>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => onQuickBookmark(data.leadArticle!)}
                      className={`min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl transition-colors cursor-pointer ${
                        bookmarkedUrls.has(data.leadArticle.url)
                          ? 'text-[var(--accent)] bg-[var(--accent-soft)]'
                          : 'text-[var(--ink-muted)] hover:bg-[var(--surface-muted)]'
                      }`}
                      title="Save bookmark"
                      aria-label="Save bookmark"
                    >
                      <Bookmark
                        className="h-4 w-4"
                        fill={bookmarkedUrls.has(data.leadArticle.url) ? 'currentColor' : 'none'}
                      />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onOpenUrl(data.leadArticle!.url, data.leadArticle!.title, true)
                      }
                      className="min-h-[40px] px-3 inline-flex items-center gap-1.5 rounded-xl text-xs font-medium text-[var(--ink-muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--ink)] cursor-pointer"
                      title="Open in new tab"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      <span>New tab</span>
                    </button>
                  </div>
                </div>
              </div>
            </section>
          )}

          {/* Featured Grid */}
          {data.featuredArticles.length > 0 && (
            <section className="mt-5 grid sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {data.featuredArticles.map((art) => (
                <article
                  key={art.url}
                  className="flex flex-col justify-between rounded-2xl border border-[var(--hairline)] bg-[var(--surface)] p-4 hover:border-[var(--accent)]/50 transition-colors"
                >
                  <button
                    type="button"
                    onClick={() => onOpenUrl(art.url, art.title, false)}
                    className="text-left cursor-pointer group"
                  >
                    {art.section && (
                      <p className="text-xs text-[var(--ink-muted)] mb-1">{art.section}</p>
                    )}
                    <h3 className="text-base font-semibold font-serif leading-snug text-[var(--accent)] group-hover:underline transition-colors line-clamp-3">
                      {art.title}
                    </h3>
                    {art.excerpt && (
                      <p className="mt-2 text-xs leading-relaxed text-[var(--ink-muted)] line-clamp-2 font-serif">
                        {art.excerpt}
                      </p>
                    )}
                  </button>
                  <div className="mt-3 pt-2.5 border-t border-[var(--hairline)] flex items-center justify-end gap-1">
                    <button
                      type="button"
                      onClick={() => onQuickBookmark(art)}
                      className={`min-h-[38px] min-w-[38px] flex items-center justify-center rounded-lg cursor-pointer ${
                        bookmarkedUrls.has(art.url)
                          ? 'text-[var(--accent)] bg-[var(--accent-soft)]'
                          : 'text-[var(--ink-muted)] hover:bg-[var(--surface-muted)]'
                      }`}
                      aria-label={`Bookmark ${art.title}`}
                    >
                      <Bookmark
                        className="h-4 w-4"
                        fill={bookmarkedUrls.has(art.url) ? 'currentColor' : 'none'}
                      />
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenUrl(art.url, art.title, true)}
                      className="min-h-[38px] px-2.5 inline-flex items-center gap-1 rounded-lg text-xs text-[var(--ink-muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--ink)] cursor-pointer"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      <span>Tab</span>
                    </button>
                  </div>
                </article>
              ))}
            </section>
          )}

          {/* More Articles */}
          {data.moreArticles.length > 0 && (
            <section className="mt-7">
              <h2 className="text-base font-bold text-[var(--ink)] mb-3">
                অন্যান্য প্রবন্ধ ও বিভাগ
              </h2>
              <div className="divide-y divide-[var(--hairline)] rounded-2xl border border-[var(--hairline)] bg-[var(--surface)] overflow-hidden">
                {data.moreArticles.map((art) => (
                  <div
                    key={art.url}
                    className="flex items-start justify-between gap-3 p-4 hover:bg-[var(--surface-muted)]/35 transition-colors"
                  >
                    <button
                      type="button"
                      onClick={() => onOpenUrl(art.url, art.title, false)}
                      className="min-w-0 flex-1 text-left cursor-pointer group"
                    >
                      {art.section && (
                        <p className="text-xs text-[var(--ink-muted)] mb-0.5">{art.section}</p>
                      )}
                      <h3 className="text-[15px] font-semibold font-serif leading-snug text-[var(--accent)] group-hover:underline transition-colors">
                        {art.title}
                      </h3>
                      {art.excerpt && (
                        <p className="mt-1 text-xs leading-relaxed text-[var(--ink-muted)] line-clamp-2 font-serif">
                          {art.excerpt}
                        </p>
                      )}
                    </button>
                    <div className="flex items-center gap-0.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => onQuickBookmark(art)}
                        className={`min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl cursor-pointer ${
                          bookmarkedUrls.has(art.url)
                            ? 'text-[var(--accent)] bg-[var(--accent-soft)]'
                            : 'text-[var(--ink-muted)] hover:bg-[var(--surface-muted)]'
                        }`}
                        title="Bookmark"
                        aria-label={`Bookmark ${art.title}`}
                      >
                        <Bookmark
                          className="h-4 w-4"
                          fill={bookmarkedUrls.has(art.url) ? 'currentColor' : 'none'}
                        />
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenUrl(art.url, art.title, true)}
                        className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-[var(--ink-muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--ink)] cursor-pointer"
                        title="Open in new tab"
                        aria-label={`Open ${art.title} in new tab`}
                      >
                        <ExternalLink className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Recent Issues Strip */}
          {data.recentIssues.length > 0 && (
            <section className="mt-8">
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-base font-bold text-[var(--ink)]">সাম্প্রতিক সংখ্যা</h2>
                <button
                  type="button"
                  onClick={onOpenIssuesTab}
                  className="text-xs font-semibold text-[var(--accent)] hover:underline cursor-pointer"
                >
                  All issues
                </button>
              </div>
              <div className="flex gap-3 overflow-x-auto no-scrollbar pb-2">
                {data.recentIssues.map((issue) => (
                  <RecentIssueCard
                    key={issue.url}
                    issue={issue}
                    onOpen={(it) => onOpenUrl(it.url, it.title, false)}
                  />
                ))}
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
}

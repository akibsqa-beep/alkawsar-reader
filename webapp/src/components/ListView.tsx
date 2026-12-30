import { useEffect, useState } from 'react';
import { Bookmark, ExternalLink, RefreshCw } from 'lucide-react';
import {
  isIssueDetailUrl,
  isSearchUrl,
  type ArticleSummary,
  type BookmarkItem,
  type IssueDetailPayload,
  type ListPayload,
  type SearchPayload,
} from '../types';

interface ListViewProps {
  url: string;
  bookmarks: BookmarkItem[];
  onTitleResolved: (title: string) => void;
  onOpenUrl: (url: string, title: string, inNewTab?: boolean) => void;
  onQuickBookmark: (article: ArticleSummary) => void;
  onToggleWebMode: () => void;
}

export function ListView({
  url,
  bookmarks,
  onTitleResolved,
  onOpenUrl,
  onQuickBookmark,
  onToggleWebMode,
}: ListViewProps) {
  const [title, setTitle] = useState('');
  const [items, setItems] = useState<ArticleSummary[]>([]);
  const [directoryLinks, setDirectoryLinks] = useState<Array<{ label: string; url: string }>>([]);
  const [prevUrl, setPrevUrl] = useState<string | null>(null);
  const [nextUrl, setNextUrl] = useState<string | null>(null);
  const [coverUrl, setCoverUrl] = useState<string | undefined>(undefined);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const bookmarkedUrls = new Set(bookmarks.map((b) => b.url));

  const fetchData = async () => {
    setLoading(true);
    setError(null);
    try {
      if (isSearchUrl(url)) {
        const parsed = new URL(url);
        const q = parsed.searchParams.get('q') || '';
        const page = parsed.searchParams.get('page') || '';
        const res = await fetch(
          `/api/search?q=${encodeURIComponent(q)}${page ? `&page=${encodeURIComponent(page)}` : ''}`
        );
        if (!res.ok) throw new Error('Search request failed.');
        const data = (await res.json()) as SearchPayload;
        const heading = `খোঁজ: ${data.query}`;
        setTitle(heading);
        onTitleResolved(heading);
        setItems(data.items);
        setDirectoryLinks([]);
        setPrevUrl(null);
        setNextUrl(data.nextUrl);
        setCoverUrl(undefined);
      } else if (isIssueDetailUrl(url)) {
        const res = await fetch(`/api/issue?url=${encodeURIComponent(url)}`);
        if (!res.ok) throw new Error('Issue could not be loaded.');
        const data = (await res.json()) as IssueDetailPayload;
        setTitle(data.title);
        onTitleResolved(data.title);
        setItems(data.items);
        setDirectoryLinks([]);
        setPrevUrl(null);
        setNextUrl(null);
        setCoverUrl(data.coverUrl);
      } else {
        const res = await fetch(`/api/list?url=${encodeURIComponent(url)}`);
        if (!res.ok) throw new Error('Section could not be loaded.');
        const data = (await res.json()) as ListPayload;
        setTitle(data.title);
        onTitleResolved(data.title);
        setItems(data.items);
        setDirectoryLinks(data.directoryLinks || []);
        setPrevUrl(data.pagination?.prevUrl || null);
        setNextUrl(data.pagination?.nextUrl || null);
        setCoverUrl(undefined);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load page.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void fetchData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [url]);

  return (
    <div className="mx-auto max-w-4xl px-4 py-5 pb-24 lg:pb-12">
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-start gap-4 min-w-0">
          {coverUrl && (
            <img
              src={coverUrl}
              alt={title}
              referrerPolicy="no-referrer"
              className="hidden sm:block h-28 w-20 rounded-xl object-cover border border-[var(--hairline)] shrink-0"
            />
          )}
          <div className="min-w-0">
            <p className="text-xs text-[var(--ink-muted)]">alkawsar.com/bn</p>
            <h1 className="mt-1 text-xl sm:text-2xl font-bold font-serif text-[var(--ink)] leading-snug text-balance">
              {title || 'Loading…'}
            </h1>
            {!loading && items.length > 0 && (
              <p className="mt-1 text-xs text-[var(--ink-muted)] tabular-nums">
                {items.length} item(s)
              </p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onToggleWebMode}
            className="min-h-[40px] px-3 rounded-xl border border-[var(--hairline)] bg-[var(--surface)] text-xs font-medium text-[var(--ink)] hover:bg-[var(--surface-muted)] cursor-pointer whitespace-nowrap"
          >
            Web View
          </button>
          <button
            type="button"
            onClick={() => void fetchData()}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl border border-[var(--hairline)] bg-[var(--surface)] text-[var(--ink-muted)] cursor-pointer"
            aria-label="Refresh"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {loading && (
        <div className="mt-6 space-y-3 animate-pulse">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-20 rounded-2xl bg-[var(--surface-muted)]" />
          ))}
        </div>
      )}

      {error && (
        <div className="mt-8 rounded-2xl border border-[var(--hairline)] bg-[var(--surface)] p-6 text-center">
          <p className="text-sm text-[var(--ink)]">{error}</p>
          <div className="mt-4 flex justify-center gap-2">
            <button
              type="button"
              onClick={() => void fetchData()}
              className="min-h-[44px] rounded-xl bg-[var(--accent)] px-5 text-sm font-medium text-[var(--accent-ink)] cursor-pointer"
            >
              Retry
            </button>
            <button
              type="button"
              onClick={onToggleWebMode}
              className="min-h-[44px] rounded-xl border border-[var(--hairline)] px-5 text-sm font-medium text-[var(--ink)] cursor-pointer"
            >
              Open Web View
            </button>
          </div>
        </div>
      )}

      {!loading && !error && directoryLinks.length > 0 && (
        <div className="mt-6 grid sm:grid-cols-2 md:grid-cols-3 gap-2.5">
          {directoryLinks.map((link) => (
            <button
              key={link.url}
              type="button"
              onClick={() => onOpenUrl(link.url, link.label, false)}
              className="min-h-[48px] text-left rounded-xl border border-[var(--hairline)] bg-[var(--surface)] px-4 py-3 text-sm font-medium text-[var(--ink)] hover:border-[var(--accent)] hover:text-[var(--accent)] transition-colors cursor-pointer"
            >
              {link.label}
            </button>
          ))}
        </div>
      )}

      {!loading && !error && items.length > 0 && (
        <div className="mt-6 divide-y divide-[var(--hairline)] rounded-2xl border border-[var(--hairline)] bg-[var(--surface)] overflow-hidden">
          {items.map((art) => (
            <div
              key={art.url}
              className="flex items-start justify-between gap-3 p-4 hover:bg-[var(--surface-muted)]/35 transition-colors"
            >
              <button
                type="button"
                onClick={() => onOpenUrl(art.url, art.title, false)}
                className="min-w-0 flex-1 text-left cursor-pointer group"
              >
                {(art.section || art.dateText) && (
                  <p className="text-xs text-[var(--ink-muted)] mb-0.5 flex flex-wrap items-center gap-x-1.5">
                    {art.section && <span>{art.section}</span>}
                    {art.section && art.dateText && <span aria-hidden="true">·</span>}
                    {art.dateText && <span>{art.dateText}</span>}
                  </p>
                )}
                <h2 className="text-[15px] font-semibold font-serif leading-snug text-[var(--ink)] group-hover:text-[var(--accent)] transition-colors">
                  {art.title}
                </h2>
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
      )}

      {!loading && !error && items.length === 0 && directoryLinks.length === 0 && (
        <div className="mt-10 text-center space-y-3">
          <p className="text-sm text-[var(--ink-muted)]">
            No structured items found on this page.
          </p>
          <button
            type="button"
            onClick={onToggleWebMode}
            className="min-h-[44px] rounded-xl bg-[var(--accent)] px-5 text-sm font-medium text-[var(--accent-ink)] cursor-pointer"
          >
            View Original Page
          </button>
        </div>
      )}

      {(prevUrl || nextUrl) && (
        <div className="mt-6 flex items-center justify-between gap-3">
          {prevUrl ? (
            <button
              type="button"
              onClick={() => onOpenUrl(prevUrl, title || 'Previous', false)}
              className="min-h-[44px] px-5 rounded-xl border border-[var(--hairline)] bg-[var(--surface)] text-sm font-medium text-[var(--ink)] cursor-pointer"
            >
              Previous
            </button>
          ) : (
            <span />
          )}
          {nextUrl && (
            <button
              type="button"
              onClick={() => onOpenUrl(nextUrl, title || 'Next', false)}
              className="min-h-[44px] px-5 rounded-xl bg-[var(--accent)] text-sm font-medium text-[var(--accent-ink)] cursor-pointer"
            >
              Next page
            </button>
          )}
        </div>
      )}
    </div>
  );
}

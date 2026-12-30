import { useEffect, useRef, useState, type MouseEvent } from 'react';
import { Bookmark, ExternalLink, Globe, Type } from 'lucide-react';
import type { ArticlePayload, BookmarkItem, ReaderPreferences } from '../types';

interface ArticleReaderViewProps {
  url: string;
  prefs: ReaderPreferences;
  existingBookmark: BookmarkItem | null;
  onArticleLoaded: (article: ArticlePayload) => void;
  onScrollProgress: (progress: number) => void;
  onOpenSettings: () => void;
  onOpenBookmarkModal: (article: ArticlePayload | null) => void;
  onOpenUrl: (url: string, title: string, inNewTab?: boolean) => void;
  onToggleWebMode: () => void;
}

export function ArticleReaderView({
  url,
  prefs,
  existingBookmark,
  onArticleLoaded,
  onScrollProgress,
  onOpenSettings,
  onOpenBookmarkModal,
  onOpenUrl,
  onToggleWebMode,
}: ArticleReaderViewProps) {
  const [article, setArticle] = useState<ArticlePayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [usedOffline, setUsedOffline] = useState(false);
  const [progress, setProgress] = useState(0);
  const contentRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      setError(null);
      setUsedOffline(false);

      // Try network first for fresh article, fall back to saved offline bookmark copy
      try {
        const res = await fetch(`/api/article?url=${encodeURIComponent(url)}`);
        if (!res.ok) throw new Error('Could not fetch article from alkawsar.com.');
        const data = (await res.json()) as ArticlePayload;
        if (!active) return;
        setArticle(data);
        onArticleLoaded(data);
      } catch (err) {
        if (!active) return;
        if (existingBookmark?.offlineArticle) {
          setArticle(existingBookmark.offlineArticle);
          setUsedOffline(true);
          onArticleLoaded(existingBookmark.offlineArticle);
        } else {
          setError(err instanceof Error ? err.message : 'Unable to load article.');
        }
      } finally {
        if (active) setLoading(false);
      }
    };
    void load();
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [url]);

  // Track window scroll progress for reading progress hairline
  useEffect(() => {
    const handleScroll = () => {
      const el = document.documentElement;
      const max = el.scrollHeight - el.clientHeight;
      const pct = max > 0 ? Math.min(100, Math.max(0, Math.round((window.scrollY / max) * 100))) : 0;
      setProgress(pct);
      onScrollProgress(pct);
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, [onScrollProgress]);

  const handleProseClick = (e: MouseEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement | null;
    const anchor = target?.closest('a[data-alkawsar-href]') as HTMLAnchorElement | null;
    if (!anchor) return;
    const href = anchor.getAttribute('data-alkawsar-href');
    if (!href) return;
    e.preventDefault();
    const inNewTab = e.metaKey || e.ctrlKey || e.shiftKey;
    onOpenUrl(href, anchor.textContent?.trim() || 'মাসিক আলকাউসার', inNewTab);
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-2xl px-5 py-8 space-y-4 animate-pulse">
        <div className="h-4 w-28 rounded bg-[var(--surface-muted)]" />
        <div className="h-8 w-5/6 rounded bg-[var(--surface-muted)]" />
        <div className="h-4 w-44 rounded bg-[var(--surface-muted)]" />
        <div className="pt-6 space-y-3">
          {Array.from({ length: 10 }).map((_, i) => (
            <div key={i} className="h-4 rounded bg-[var(--surface-muted)]" style={{ width: `${92 - (i % 3) * 8}%` }} />
          ))}
        </div>
      </div>
    );
  }

  if (error || !article) {
    return (
      <div className="mx-auto max-w-md px-5 py-16 text-center">
        <h2 className="text-lg font-semibold text-[var(--ink)]">Article unavailable</h2>
        <p className="mt-2 text-sm text-[var(--ink-muted)]">{error}</p>
        <div className="mt-5 flex justify-center gap-2.5">
          <button
            type="button"
            onClick={onToggleWebMode}
            className="min-h-[44px] rounded-xl bg-[var(--accent)] px-5 text-sm font-medium text-[var(--accent-ink)] cursor-pointer"
          >
            Open Live Web View
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="relative pb-28 lg:pb-16">
      {/* Subtle 2px reading progress indicator */}
      <div className="fixed top-[52px] left-0 right-0 lg:left-72 z-20 h-[2px] bg-transparent pointer-events-none">
        <div
          className="h-full bg-[var(--accent)] transition-all duration-150"
          style={{ width: `${progress}%` }}
        />
      </div>

      <article className="mx-auto max-w-[68ch] px-5 sm:px-8 pt-6 sm:pt-9">
        {/* Clean unboxed metadata row */}
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[var(--ink-muted)]">
          {article.section && (
            <button
              type="button"
              onClick={() =>
                article.sectionUrl && onOpenUrl(article.sectionUrl, article.section!, false)
              }
              className="font-medium text-[var(--accent)] hover:underline cursor-pointer"
            >
              {article.section}
            </button>
          )}
          {article.section && <span aria-hidden="true">·</span>}
          <span className="tabular-nums">{article.readingMinutes} min read</span>
          {article.issueLabel && (
            <>
              <span aria-hidden="true">·</span>
              <span>{article.issueLabel}</span>
            </>
          )}
          {usedOffline && (
            <>
              <span aria-hidden="true">·</span>
              <span className="text-[var(--accent)] font-medium">Offline copy</span>
            </>
          )}
        </div>

        <h1 className="mt-3 text-2xl sm:text-[32px] font-bold font-serif leading-[1.35] text-[var(--ink)] text-balance">
          {article.title}
        </h1>
        {article.subtitle && (
          <p className="mt-2.5 text-base sm:text-lg font-serif text-[var(--ink-muted)] leading-relaxed">
            {article.subtitle}
          </p>
        )}
        {article.author && (
          <p className="mt-3 text-sm font-medium text-[var(--ink-muted)]">
            {article.author}
          </p>
        )}

        {/* Inline Reading Mode Action Bar */}
        <div className="mt-5 pb-5 border-b border-[var(--hairline)] flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onOpenBookmarkModal(article)}
            className={`min-h-[42px] inline-flex items-center gap-2 rounded-xl px-3.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap max-w-[240px] ${
              existingBookmark
                ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                : 'border border-[var(--hairline)] bg-[var(--surface)] text-[var(--ink)] hover:bg-[var(--surface-muted)]'
            }`}
          >
            <Bookmark
              className="h-4 w-4 shrink-0"
              fill={existingBookmark ? 'currentColor' : 'none'}
            />
            <span className="truncate">
              {existingBookmark ? existingBookmark.customName : 'Bookmark & Name'}
            </span>
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            className="min-h-[42px] inline-flex items-center gap-1.5 rounded-xl border border-[var(--hairline)] bg-[var(--surface)] px-3.5 text-xs font-medium text-[var(--ink)] hover:bg-[var(--surface-muted)] cursor-pointer whitespace-nowrap"
          >
            <Type className="h-4 w-4" />
            <span>Aa</span>
          </button>

          <button
            type="button"
            onClick={onToggleWebMode}
            className="min-h-[42px] inline-flex items-center gap-1.5 rounded-xl border border-[var(--hairline)] bg-[var(--surface)] px-3.5 text-xs font-medium text-[var(--ink)] hover:bg-[var(--surface-muted)] cursor-pointer whitespace-nowrap"
          >
            <Globe className="h-4 w-4" />
            <span>Original Web</span>
          </button>
        </div>

        {/* Clean Sanitized Prose */}
        <div
          ref={contentRef}
          onClick={handleProseClick}
          className={`reader-prose mt-7 ${
            prefs.fontFamily === 'serif' ? 'font-serif' : 'font-sans'
          }`}
          style={{
            fontSize: `${prefs.fontSize}px`,
            lineHeight: prefs.lineHeight,
            textAlign: prefs.textAlign,
          }}
          dangerouslySetInnerHTML={{ __html: article.contentHtml }}
        />

        {/* Source attribution & open externally */}
        <div className="mt-10 pt-6 border-t border-[var(--hairline)] flex flex-wrap items-center justify-between gap-3 text-xs text-[var(--ink-muted)]">
          <span>Source: Monthly Al-Kawsar (alkawsar.com/bn)</span>
          <a
            href={article.sourceUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-[var(--accent)] font-medium hover:underline"
          >
            <span>Open on alkawsar.com</span>
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </div>

        {/* Related Articles */}
        {article.related && article.related.length > 0 && (
          <section className="mt-10 pt-6 border-t border-[var(--hairline)]">
            <h2 className="text-base font-bold text-[var(--ink)] mb-3">আরও পড়ুন</h2>
            <div className="divide-y divide-[var(--hairline)] rounded-2xl border border-[var(--hairline)] bg-[var(--surface)] overflow-hidden">
              {article.related.map((rel) => (
                <div
                  key={rel.url}
                  className="flex items-center justify-between gap-3 p-3.5 hover:bg-[var(--surface-muted)]/40 transition-colors"
                >
                  <button
                    type="button"
                    onClick={() => onOpenUrl(rel.url, rel.title, false)}
                    className="min-w-0 flex-1 text-left cursor-pointer"
                  >
                    <h3 className="text-sm font-semibold font-serif leading-snug text-[var(--ink)] line-clamp-2">
                      {rel.title}
                    </h3>
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenUrl(rel.url, rel.title, true)}
                    className="min-h-[38px] px-2.5 inline-flex items-center gap-1 rounded-lg text-xs text-[var(--ink-muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--ink)] shrink-0 cursor-pointer"
                    title="Open in new tab"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    <span>Tab</span>
                  </button>
                </div>
              ))}
            </div>
          </section>
        )}
      </article>
    </div>
  );
}

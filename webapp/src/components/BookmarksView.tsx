import { useMemo, useRef, useState } from 'react';
import {
  Bookmark,
  Download,
  ExternalLink,
  Pencil,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import type { BookmarkItem } from '../types';

interface BookmarksViewProps {
  bookmarks: BookmarkItem[];
  onOpen: (url: string, title: string, inNewTab?: boolean) => void;
  onEdit: (bookmark: BookmarkItem) => void;
  onDelete: (id: string) => void;
  onImport: (items: BookmarkItem[]) => void;
}

export function BookmarksView({
  bookmarks,
  onOpen,
  onEdit,
  onDelete,
  onImport,
}: BookmarksViewProps) {
  const [query, setQuery] = useState('');
  const [activeFolder, setActiveFolder] = useState('All');
  const [feedback, setFeedback] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const folders = useMemo(() => {
    const set = new Set<string>(['All']);
    bookmarks.forEach((b) => set.add(b.folder || 'General'));
    return Array.from(set);
  }, [bookmarks]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return bookmarks
      .filter((b) => activeFolder === 'All' || (b.folder || 'General') === activeFolder)
      .filter((b) => {
        if (!q) return true;
        return (
          b.customName.toLowerCase().includes(q) ||
          b.originalTitle.toLowerCase().includes(q) ||
          (b.note && b.note.toLowerCase().includes(q)) ||
          (b.folder && b.folder.toLowerCase().includes(q)) ||
          b.url.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => b.savedAt - a.savedAt);
  }, [bookmarks, activeFolder, query]);

  const handleExport = () => {
    const blob = new Blob([JSON.stringify(bookmarks, null, 2)], { type: 'application/json' });
    const href = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = href;
    a.download = `alkawsar-bookmarks-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(href);
    setFeedback('Bookmarks exported.');
    setTimeout(() => setFeedback(null), 2500);
  };

  const handleImportFile = (file: File | undefined) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        if (Array.isArray(parsed)) {
          onImport(parsed as BookmarkItem[]);
          setFeedback(`Imported ${parsed.length} bookmark(s).`);
        } else {
          setFeedback('Invalid backup file.');
        }
      } catch {
        setFeedback('Could not read JSON file.');
      }
      setTimeout(() => setFeedback(null), 3000);
    };
    reader.readAsText(file);
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-5 pb-24 lg:pb-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[var(--ink)]">
            Bookmarks{' '}
            <span className="text-[var(--ink-muted)] font-normal tabular-nums">
              ({bookmarks.length})
            </span>
          </h1>
          <p className="text-xs text-[var(--ink-muted)] mt-0.5">
            Rename, organize into folders, and read saved articles offline.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl border border-[var(--hairline)] bg-[var(--surface)] px-3 text-xs font-medium text-[var(--ink)] hover:bg-[var(--surface-muted)] cursor-pointer"
          >
            <Upload className="h-3.5 w-3.5" />
            <span>Import</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json"
            className="hidden"
            onChange={(e) => {
              handleImportFile(e.target.files?.[0]);
              e.target.value = '';
            }}
          />
          {bookmarks.length > 0 && (
            <button
              type="button"
              onClick={handleExport}
              className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl border border-[var(--hairline)] bg-[var(--surface)] px-3 text-xs font-medium text-[var(--ink)] hover:bg-[var(--surface-muted)] cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Export</span>
            </button>
          )}
        </div>
      </div>

      {feedback && (
        <p className="mt-3 text-xs font-medium text-[var(--accent)]">{feedback}</p>
      )}

      {/* Search & folder filter */}
      {bookmarks.length > 0 && (
        <div className="mt-4 space-y-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--ink-muted)]" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search bookmark names, notes, or titles…"
              className="w-full min-h-[44px] rounded-xl border border-[var(--hairline)] bg-[var(--surface)] pl-10 pr-4 text-sm text-[var(--ink)] placeholder:text-[var(--ink-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
            />
          </div>

          {folders.length > 1 && (
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
              {folders.map((folder) => (
                <button
                  key={folder}
                  type="button"
                  onClick={() => setActiveFolder(folder)}
                  className={`min-h-[36px] px-3.5 rounded-xl text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    activeFolder === folder
                      ? 'bg-[var(--accent)] text-[var(--accent-ink)]'
                      : 'bg-[var(--surface-muted)] text-[var(--ink-muted)] hover:text-[var(--ink)]'
                  }`}
                >
                  {folder}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* List */}
      {filtered.length === 0 ? (
        <div className="mt-12 flex flex-col items-center text-center px-4">
          <div className="h-12 w-12 rounded-2xl bg-[var(--surface-muted)] flex items-center justify-center text-[var(--ink-muted)]">
            <Bookmark className="h-6 w-6" />
          </div>
          <h2 className="mt-4 text-base font-semibold text-[var(--ink)]">
            {bookmarks.length === 0 ? 'No bookmarks yet' : 'No matching bookmarks'}
          </h2>
          <p className="mt-1 max-w-xs text-sm text-[var(--ink-muted)]">
            {bookmarks.length === 0
              ? 'Tap the bookmark icon on any article or page to save it with your own custom name.'
              : 'Try another search term or switch folder filters.'}
          </p>
        </div>
      ) : (
        <div className="mt-5 divide-y divide-[var(--hairline)] rounded-2xl border border-[var(--hairline)] bg-[var(--surface)] overflow-hidden">
          {filtered.map((item) => (
            <div
              key={item.id}
              className="p-4 hover:bg-[var(--surface-muted)]/40 transition-colors"
            >
              <div className="flex items-start justify-between gap-3">
                <button
                  type="button"
                  onClick={() => onOpen(item.url, item.customName, false)}
                  className="min-w-0 flex-1 text-left cursor-pointer"
                >
                  <h3 className="text-base font-semibold text-[var(--ink)] leading-snug font-serif">
                    {item.customName}
                  </h3>
                  {item.originalTitle && item.originalTitle !== item.customName && (
                    <p className="mt-0.5 text-xs text-[var(--ink-muted)] line-clamp-1">
                      {item.originalTitle}
                    </p>
                  )}
                  <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[var(--ink-muted)]">
                    <span>{item.folder || 'General'}</span>
                    {item.section && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{item.section}</span>
                      </>
                    )}
                    {item.readingMinutes && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">{item.readingMinutes} min read</span>
                      </>
                    )}
                    {item.offlineArticle && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-[var(--accent)] font-medium">Saved offline</span>
                      </>
                    )}
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">
                      {new Date(item.savedAt).toLocaleDateString()}
                    </span>
                  </div>
                  {item.note && (
                    <p className="mt-2 text-xs text-[var(--ink)]/85 bg-[var(--surface-muted)] rounded-lg px-2.5 py-1.5 leading-relaxed">
                      {item.note}
                    </p>
                  )}
                </button>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => onEdit(item)}
                    className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-[var(--ink-muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--ink)] cursor-pointer"
                    title="Rename / edit bookmark"
                    aria-label={`Rename ${item.customName}`}
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpen(item.url, item.customName, true)}
                    className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-[var(--ink-muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--ink)] cursor-pointer"
                    title="Open in new tab"
                    aria-label={`Open ${item.customName} in new tab`}
                  >
                    <ExternalLink className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDelete(item.id)}
                    className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-[var(--ink-muted)] hover:bg-red-50 dark:hover:bg-red-950/30 hover:text-red-600 dark:hover:text-red-400 cursor-pointer"
                    title="Delete bookmark"
                    aria-label={`Delete ${item.customName}`}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

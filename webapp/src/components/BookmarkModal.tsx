import { useEffect, useState, type FormEvent } from 'react';
import { Trash2, X } from 'lucide-react';
import type { ArticlePayload, BookmarkItem } from '../types';

const SUGGESTED_FOLDERS = ['General', 'Masalah', 'Editorial', 'Students', 'Quran', 'History'];

interface BookmarkModalProps {
  isOpen: boolean;
  onClose: () => void;
  url: string;
  originalTitle: string;
  section?: string;
  readingMinutes?: number;
  existingBookmark?: BookmarkItem | null;
  articleForOffline?: ArticlePayload | null;
  onSave: (data: {
    url: string;
    customName: string;
    originalTitle: string;
    folder: string;
    note?: string;
    section?: string;
    readingMinutes?: number;
    offlineArticle?: ArticlePayload;
  }) => void;
  onDelete?: (id: string) => void;
  existingFolders: string[];
}

export function BookmarkModal({
  isOpen,
  onClose,
  url,
  originalTitle,
  section,
  readingMinutes,
  existingBookmark,
  articleForOffline,
  onSave,
  onDelete,
  existingFolders,
}: BookmarkModalProps) {
  const [customName, setCustomName] = useState('');
  const [folder, setFolder] = useState('General');
  const [note, setNote] = useState('');
  const [saveOffline, setSaveOffline] = useState(true);

  useEffect(() => {
    if (!isOpen) return;
    if (existingBookmark) {
      setCustomName(existingBookmark.customName);
      setFolder(existingBookmark.folder || 'General');
      setNote(existingBookmark.note || '');
      setSaveOffline(Boolean(existingBookmark.offlineArticle || articleForOffline));
    } else {
      setCustomName(originalTitle);
      setFolder('General');
      setNote('');
      setSaveOffline(Boolean(articleForOffline));
    }
  }, [isOpen, existingBookmark, originalTitle, articleForOffline]);

  if (!isOpen) return null;

  const folderOptions = Array.from(new Set([...SUGGESTED_FOLDERS, ...existingFolders])).slice(0, 10);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmedName = customName.trim() || originalTitle || 'Saved page';
    onSave({
      url,
      customName: trimmedName,
      originalTitle,
      folder: folder.trim() || 'General',
      note: note.trim() || undefined,
      section,
      readingMinutes,
      offlineArticle: saveOffline
        ? articleForOffline || existingBookmark?.offlineArticle || undefined
        : undefined,
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 backdrop-blur-xs sm:items-center p-0 sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={existingBookmark ? 'Edit bookmark' : 'Save bookmark'}
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-t-3xl sm:rounded-2xl bg-[var(--surface)] text-[var(--ink)] border border-[var(--hairline)] p-5 sm:p-6 pb-safe shadow-xl"
      >
        <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-[var(--hairline)] sm:hidden" />

        <div className="flex items-center justify-between gap-3">
          <h2 className="text-lg font-semibold">
            {existingBookmark ? 'Edit Bookmark' : 'Save Bookmark'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[var(--ink-muted)] hover:bg-[var(--surface-muted)] cursor-pointer"
            aria-label="Close"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-3 space-y-4">
          <div>
            <label htmlFor="bookmark-name-input" className="block text-sm font-medium text-[var(--ink)] mb-1.5">
              Bookmark Name
            </label>
            <input
              id="bookmark-name-input"
              type="text"
              value={customName}
              onChange={(e) => setCustomName(e.target.value)}
              placeholder="Give this bookmark a memorable name"
              autoFocus
              className="w-full min-h-[46px] rounded-xl border border-[var(--hairline)] bg-[var(--canvas)] px-3.5 text-sm text-[var(--ink)] placeholder:text-[var(--ink-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
            />
            {originalTitle && customName.trim() !== originalTitle && (
              <p className="mt-1 text-xs text-[var(--ink-muted)] truncate">
                Original: {originalTitle}
              </p>
            )}
          </div>

          <div>
            <label htmlFor="bookmark-folder-input" className="block text-sm font-medium text-[var(--ink)] mb-1.5">
              Folder
            </label>
            <input
              id="bookmark-folder-input"
              type="text"
              value={folder}
              onChange={(e) => setFolder(e.target.value)}
              placeholder="General"
              className="w-full min-h-[44px] rounded-xl border border-[var(--hairline)] bg-[var(--canvas)] px-3.5 text-sm text-[var(--ink)] placeholder:text-[var(--ink-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
            />
            <div className="mt-2 flex flex-wrap gap-1.5">
              {folderOptions.map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => setFolder(item)}
                  className={`min-h-[34px] px-3 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    folder === item
                      ? 'bg-[var(--accent)] text-[var(--accent-ink)]'
                      : 'bg-[var(--surface-muted)] text-[var(--ink-muted)] hover:text-[var(--ink)]'
                  }`}
                >
                  {item}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label htmlFor="bookmark-note-input" className="block text-sm font-medium text-[var(--ink)] mb-1.5">
              Note (optional)
            </label>
            <textarea
              id="bookmark-note-input"
              rows={2}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Add a reminder or page reference…"
              className="w-full rounded-xl border border-[var(--hairline)] bg-[var(--canvas)] px-3.5 py-2.5 text-sm text-[var(--ink)] placeholder:text-[var(--ink-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)] resize-none"
            />
          </div>

          {(articleForOffline || existingBookmark?.offlineArticle) && (
            <label className="flex items-center justify-between gap-3 py-1 cursor-pointer select-none">
              <span className="text-sm text-[var(--ink)]">Keep copy for offline reading</span>
              <input
                type="checkbox"
                checked={saveOffline}
                onChange={(e) => setSaveOffline(e.target.checked)}
                className="h-5 w-5 accent-[var(--accent)] rounded cursor-pointer"
              />
            </label>
          )}
        </div>

        <div className="mt-6 flex items-center gap-2.5">
          {existingBookmark && onDelete && (
            <button
              type="button"
              onClick={() => {
                onDelete(existingBookmark.id);
                onClose();
              }}
              className="min-h-[46px] min-w-[46px] flex items-center justify-center rounded-xl border border-[var(--hairline)] text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors cursor-pointer"
              aria-label="Remove bookmark"
              title="Remove bookmark"
            >
              <Trash2 className="h-4.5 w-4.5" />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="flex-1 min-h-[46px] rounded-xl bg-[var(--surface-muted)] text-[var(--ink)] text-sm font-medium hover:opacity-90 transition-opacity cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="flex-1 min-h-[46px] rounded-xl bg-[var(--accent)] text-[var(--accent-ink)] text-sm font-semibold hover:bg-[var(--accent-hover)] transition-colors cursor-pointer"
          >
            {existingBookmark ? 'Update' : 'Save Bookmark'}
          </button>
        </div>
      </form>
    </div>
  );
}

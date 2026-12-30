import { Copy, Plus, X } from 'lucide-react';
import { extractDomainPath, isArticleUrl, type ReaderTab } from '../types';
import { AppLogo } from './AppLogo';

interface TabSwitcherViewProps {
  tabs: ReaderTab[];
  activeTabId: string;
  onSelectTab: (tabId: string) => void;
  onCloseTab: (tabId: string) => void;
  onNewTab: () => void;
  onDuplicateTab: (tabId: string) => void;
  onCloseOthers: (tabId: string) => void;
}

export function TabSwitcherView({
  tabs,
  activeTabId,
  onSelectTab,
  onCloseTab,
  onNewTab,
  onDuplicateTab,
  onCloseOthers,
}: TabSwitcherViewProps) {
  return (
    <div className="mx-auto max-w-5xl px-4 py-5 pb-24 lg:pb-10">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div>
          <h1 className="text-xl font-bold text-[var(--ink)]">
            Open Tabs <span className="text-[var(--ink-muted)] font-normal tabular-nums">({tabs.length})</span>
          </h1>
          <p className="text-xs text-[var(--ink-muted)] mt-0.5">
            Each tab keeps its own reading progress, history, and view mode.
          </p>
        </div>
        <button
          type="button"
          onClick={onNewTab}
          className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-[var(--accent)] px-4 text-sm font-medium text-[var(--accent-ink)] hover:bg-[var(--accent-hover)] transition-colors cursor-pointer whitespace-nowrap"
        >
          <Plus className="h-4 w-4" />
          <span>New Tab</span>
        </button>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-3 gap-3 sm:gap-4">
        {tabs.map((tab) => {
          const isActive = tab.id === activeTabId;
          const article = isArticleUrl(tab.url);
          return (
            <div
              key={tab.id}
              onClick={() => onSelectTab(tab.id)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onSelectTab(tab.id);
                }
              }}
              className={`group relative flex flex-col justify-between rounded-2xl border p-3.5 sm:p-4 min-h-[148px] transition-colors cursor-pointer ${
                isActive
                  ? 'border-[var(--accent)] bg-[var(--surface)] ring-1 ring-[var(--accent)]'
                  : 'border-[var(--hairline)] bg-[var(--surface)] hover:border-[var(--ink-muted)]/40'
              }`}
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <AppLogo size={20} className="shrink-0 rounded-md" />
                    <span className="text-[11px] font-medium text-[var(--ink-muted)] truncate">
                      {tab.viewMode === 'web' ? 'Web View' : article ? 'Reading Mode' : 'Al-Kawsar'}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onCloseTab(tab.id);
                    }}
                    className="min-h-[32px] min-w-[32px] -mt-1 -mr-1 flex items-center justify-center rounded-lg text-[var(--ink-muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--ink)] cursor-pointer"
                    aria-label={`Close tab ${tab.title}`}
                    title="Close tab"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <h3 className="mt-2.5 text-sm font-semibold leading-snug text-[var(--ink)] line-clamp-3 font-serif">
                  {tab.title || 'মাসিক আলকাউসার'}
                </h3>
              </div>

              <div className="mt-3 pt-2.5 border-t border-[var(--hairline)]">
                <div className="flex items-center justify-between gap-2 text-[11px] text-[var(--ink-muted)]">
                  <span className="truncate">{extractDomainPath(tab.url)}</span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onDuplicateTab(tab.id);
                    }}
                    className="p-1 rounded hover:bg-[var(--surface-muted)] text-[var(--ink-muted)] hover:text-[var(--ink)] shrink-0 cursor-pointer"
                    title="Duplicate tab"
                    aria-label="Duplicate tab"
                  >
                    <Copy className="h-3.5 w-3.5" />
                  </button>
                </div>

                {article && (
                  <div className="mt-2 h-1 w-full rounded-full bg-[var(--surface-muted)] overflow-hidden">
                    <div
                      className="h-full bg-[var(--accent)] transition-all"
                      style={{ width: `${Math.max(4, Math.min(100, tab.scrollProgress))}%` }}
                    />
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {tabs.length > 1 && (
        <div className="mt-6 flex justify-center">
          <button
            type="button"
            onClick={() => onCloseOthers(activeTabId)}
            className="min-h-[40px] px-4 rounded-xl border border-[var(--hairline)] text-xs font-medium text-[var(--ink-muted)] hover:text-[var(--ink)] hover:bg-[var(--surface)] transition-colors cursor-pointer"
          >
            Close other tabs
          </button>
        </div>
      )}
    </div>
  );
}

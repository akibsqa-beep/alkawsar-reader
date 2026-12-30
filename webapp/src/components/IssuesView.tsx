import { useEffect, useMemo, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import type { IssuesPayload, IssueSummary } from '../types';
import { AppLogo } from './AppLogo';

interface IssuesViewProps {
  onOpenIssue: (issue: IssueSummary, inNewTab?: boolean) => void;
}

function IssueCover({ issue }: { issue: IssueSummary }) {
  const [broken, setBroken] = useState(false);

  if (!issue.coverUrl || broken) {
    return (
      <div className="aspect-[3/4] w-full rounded-xl bg-[var(--accent)] text-[#FAF7F0] flex flex-col items-center justify-between p-4 text-center">
        <span className="text-[11px] opacity-80">মাসিক আলকাউসার</span>
        <AppLogo size={40} />
        <span className="text-xs font-semibold leading-snug line-clamp-2">{issue.title}</span>
      </div>
    );
  }

  return (
    <img
      src={issue.coverUrl}
      alt={issue.title}
      referrerPolicy="no-referrer"
      onError={() => setBroken(true)}
      className="aspect-[3/4] w-full rounded-xl object-cover bg-[var(--surface-muted)]"
      loading="lazy"
    />
  );
}

export function IssuesView({ onOpenIssue }: IssuesViewProps) {
  const [data, setData] = useState<IssuesPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedYear, setSelectedYear] = useState('All');

  const loadIssues = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/issues');
      if (!res.ok) throw new Error('Could not load issues archive.');
      const json = (await res.json()) as IssuesPayload;
      setData(json);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load archive.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadIssues();
  }, []);

  const years = useMemo(() => {
    const s = new Set<string>(['All']);
    (data?.issues || []).forEach((i) => {
      if (i.year) s.add(i.year);
    });
    return Array.from(s).slice(0, 12);
  }, [data]);

  const filtered = useMemo(() => {
    if (!data) return [];
    if (selectedYear === 'All') return data.issues;
    return data.issues.filter((i) => i.year === selectedYear);
  }, [data, selectedYear]);

  return (
    <div className="mx-auto max-w-5xl px-4 py-5 pb-24 lg:pb-10">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[var(--ink)]">সকল সংখ্যা (All Issues)</h1>
          <p className="text-xs text-[var(--ink-muted)] mt-0.5">
            Browse Monthly Al-Kawsar archive issues from alkawsar.com/bn.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadIssues()}
          className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl border border-[var(--hairline)] bg-[var(--surface)] text-[var(--ink-muted)] hover:text-[var(--ink)] cursor-pointer"
          aria-label="Refresh issues"
          title="Refresh issues"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
        </button>
      </div>

      {years.length > 1 && (
        <div className="mt-4 flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
          {years.map((y) => (
            <button
              key={y}
              type="button"
              onClick={() => setSelectedYear(y)}
              className={`min-h-[36px] px-3.5 rounded-xl text-xs font-medium tabular-nums whitespace-nowrap shrink-0 cursor-pointer ${
                selectedYear === y
                  ? 'bg-[var(--accent)] text-[var(--accent-ink)]'
                  : 'bg-[var(--surface-muted)] text-[var(--ink-muted)] hover:text-[var(--ink)]'
              }`}
            >
              {y}
            </button>
          ))}
        </div>
      )}

      {loading && !data && (
        <div className="mt-6 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
          {Array.from({ length: 8 }).map((_, idx) => (
            <div key={idx} className="space-y-2 animate-pulse">
              <div className="aspect-[3/4] rounded-xl bg-[var(--surface-muted)]" />
              <div className="h-3.5 w-3/4 rounded bg-[var(--surface-muted)]" />
            </div>
          ))}
        </div>
      )}

      {error && (
        <div className="mt-8 rounded-2xl border border-[var(--hairline)] bg-[var(--surface)] p-6 text-center">
          <p className="text-sm text-[var(--ink)]">{error}</p>
          <button
            type="button"
            onClick={() => void loadIssues()}
            className="mt-4 min-h-[44px] rounded-xl bg-[var(--accent)] px-5 text-sm font-medium text-[var(--accent-ink)] cursor-pointer"
          >
            Try again
          </button>
        </div>
      )}

      {!loading && filtered.length === 0 && !error && (
        <p className="mt-8 text-center text-sm text-[var(--ink-muted)]">No issues found.</p>
      )}

      <div className="mt-5 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
        {filtered.map((issue) => (
          <div
            key={issue.url}
            className="group rounded-2xl border border-[var(--hairline)] bg-[var(--surface)] p-2.5 transition-colors hover:border-[var(--accent)]/60"
          >
            <button
              type="button"
              onClick={() => onOpenIssue(issue, false)}
              className="w-full text-left cursor-pointer"
            >
              <IssueCover issue={issue} />
              <h3 className="mt-2.5 text-sm font-semibold leading-snug text-[var(--ink)] line-clamp-2 font-serif">
                {issue.title}
              </h3>
            </button>
            <div className="mt-2 flex items-center justify-between text-[11px] text-[var(--ink-muted)]">
              <span className="tabular-nums">{issue.year || 'Archive'}</span>
              <button
                type="button"
                onClick={() => onOpenIssue(issue, true)}
                className="text-[var(--accent)] font-medium hover:underline cursor-pointer"
              >
                New tab
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

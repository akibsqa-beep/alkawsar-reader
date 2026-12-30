export const HOME_URL = 'https://www.alkawsar.com/bn/';
export const ISSUES_URL = 'https://www.alkawsar.com/bn/issues/';

export type ReadingTheme = 'paper' | 'sepia' | 'dark';
export type ReaderFont = 'serif' | 'sans';
export type ReaderAlign = 'left' | 'justify';
export type TabViewMode = 'native' | 'web';
export type AppScreen = 'browser' | 'issues' | 'bookmarks' | 'tabs';

export interface ArticleSummary {
  title: string;
  url: string;
  excerpt?: string;
  section?: string;
  imageUrl?: string;
  dateText?: string;
  kind?: 'article' | 'qa';
}

export interface IssueSummary {
  title: string;
  url: string;
  coverUrl?: string;
  year?: string;
}

export interface QuickSection {
  label: string;
  url: string;
}

export interface HomePayload {
  sourceUrl: string;
  pageTitle: string;
  issueVolume: string;
  issueDate: string;
  leadArticle: ArticleSummary | null;
  featuredArticles: ArticleSummary[];
  moreArticles: ArticleSummary[];
  recentIssues: IssueSummary[];
  quickSections: QuickSection[];
  fetchedAt: string;
}

export interface IssuesPayload {
  sourceUrl: string;
  title: string;
  issues: IssueSummary[];
  fetchedAt: string;
}

export interface IssueDetailPayload {
  sourceUrl: string;
  title: string;
  coverUrl?: string;
  items: ArticleSummary[];
  fetchedAt: string;
}

export interface ListPayload {
  sourceUrl: string;
  title: string;
  items: ArticleSummary[];
  directoryLinks: QuickSection[];
  pagination: {
    prevUrl: string | null;
    nextUrl: string | null;
  };
  fetchedAt: string;
}

export interface SearchPayload {
  sourceUrl: string;
  query: string;
  items: ArticleSummary[];
  nextUrl: string | null;
  fetchedAt: string;
}

export interface ArticlePayload {
  sourceUrl: string;
  title: string;
  subtitle?: string;
  section?: string;
  sectionUrl?: string;
  author?: string;
  issueLabel?: string;
  issueUrl?: string;
  readingMinutes: number;
  excerpt: string;
  contentHtml: string;
  related: ArticleSummary[];
  kind: 'article' | 'qa';
  fetchedAt: string;
}

export interface ReaderTab {
  id: string;
  url: string;
  title: string;
  history: Array<{ url: string; title: string }>;
  historyIndex: number;
  viewMode: TabViewMode;
  scrollProgress: number; // 0 to 100
  sectionLabel?: string;
  createdAt: number;
  updatedAt: number;
}

export interface BookmarkItem {
  id: string;
  url: string;
  customName: string;
  originalTitle: string;
  folder: string;
  note?: string;
  section?: string;
  readingMinutes?: number;
  savedAt: number;
  offlineArticle?: ArticlePayload;
}

export interface ReaderPreferences {
  theme: ReadingTheme;
  fontFamily: ReaderFont;
  fontSize: number; // 15 - 26
  lineHeight: number; // 1.55 - 2.2
  textAlign: ReaderAlign;
  defaultReadingMode: boolean;
}

export function isArticleUrl(url: string): boolean {
  return (
    url.includes('/bn/article/') ||
    url.includes('/bn/qa/answers/detail/') ||
    url.includes('/bn/qa/student-advices/detail/')
  );
}

export function isHomeUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return (
      parsed.hostname.endsWith('alkawsar.com') &&
      (parsed.pathname === '/bn' || parsed.pathname === '/bn/' || parsed.pathname === '/')
    );
  } catch {
    return false;
  }
}

export function isIssueDetailUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.pathname.startsWith('/bn/issues/') && parsed.pathname !== '/bn/issues/';
  } catch {
    return false;
  }
}

export function isIssuesIndexUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.pathname === '/bn/issues' || parsed.pathname === '/bn/issues/';
  } catch {
    return false;
  }
}

export function isSearchUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.pathname.startsWith('/bn/search');
  } catch {
    return false;
  }
}

export function extractDomainPath(url: string): string {
  try {
    const parsed = new URL(url);
    const p = parsed.pathname.replace(/^\/bn\/?/, '');
    if (!p) return 'alkawsar.com/bn';
    return `alkawsar.com/bn/${p.length > 26 ? p.slice(0, 26) + '…' : p}`;
  } catch {
    return 'alkawsar.com/bn';
  }
}

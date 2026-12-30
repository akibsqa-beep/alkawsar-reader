import express, { type Request, type Response } from 'express';
import * as cheerio from 'cheerio';
import sanitizeHtml from 'sanitize-html';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const BASE_ORIGIN = 'https://www.alkawsar.com';
const ALLOWED_HOSTS = new Set(['www.alkawsar.com', 'alkawsar.com']);
const USER_AGENT =
  'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36';

interface CacheEntry<T> {
  expiresAt: number;
  data: T;
}

const memoryCache = new Map<string, CacheEntry<unknown>>();
const CACHE_TTL_MS = 5 * 60 * 1000;

function getCached<T>(key: string): T | null {
  const entry = memoryCache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    memoryCache.delete(key);
    return null;
  }
  return entry.data as T;
}

function setCached<T>(key: string, data: T, ttlMs = CACHE_TTL_MS): void {
  if (memoryCache.size > 150) {
    const firstKey = memoryCache.keys().next().value;
    if (firstKey) memoryCache.delete(firstKey);
  }
  memoryCache.set(key, { expiresAt: Date.now() + ttlMs, data });
}

function normalizeAlkawsarUrl(raw: string | undefined | null): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.startsWith('javascript:') || trimmed.startsWith('#') || trimmed.startsWith('mailto:')) {
    return null;
  }
  try {
    const parsed = new URL(trimmed, BASE_ORIGIN);
    if (!ALLOWED_HOSTS.has(parsed.hostname.toLowerCase())) {
      return null;
    }
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return null;
    }
    parsed.protocol = 'https:';
    parsed.hostname = 'www.alkawsar.com';
    parsed.hash = '';
    return parsed.toString();
  } catch {
    return null;
  }
}

function cleanText(input: string): string {
  return input.replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').trim();
}

function proxyImageUrl(raw: string | undefined | null): string | undefined {
  const normalized = normalizeAlkawsarUrl(raw);
  if (!normalized) return undefined;
  return `/api/image?url=${encodeURIComponent(normalized)}`;
}

async function fetchUpstreamHtml(url: string): Promise<string> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 14000);
  try {
    const res = await fetch(url, {
      headers: {
        'User-Agent': USER_AGENT,
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'bn-BD,bn;q=0.9,en;q=0.8',
      },
      signal: controller.signal,
    });
    if (!res.ok) {
      throw new Error(`Upstream returned HTTP ${res.status}`);
    }
    return await res.text();
  } finally {
    clearTimeout(timeout);
  }
}

function estimateReadingMinutes(plainText: string): number {
  const words = plainText.split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / 165));
}

function extractArticleCards($: cheerio.CheerioAPI, rootSelector = '.lx-main') {
  const seen = new Set<string>();
  const items: Array<{
    title: string;
    url: string;
    excerpt?: string;
    section?: string;
    imageUrl?: string;
    dateText?: string;
    kind: 'article' | 'qa';
  }> = [];

  const root = $(rootSelector);
  root
    .find(
      'a[href*="/bn/article/"], a[href*="/bn/qa/answers/detail/"], a[href*="/bn/qa/student-advices/detail/"]'
    )
    .each((_, el) => {
      const a = $(el);
      // Skip date/category links inside .tags header rows so we capture the real article/question title
      if (a.closest('.tags').length > 0) return;

      const url = normalizeAlkawsarUrl(a.attr('href'));
      if (!url || seen.has(url)) return;

      const container = a.closest(
        '.lx-hero-item, .lx-more-news-item, .lx-news-item, .lx-latest-news-item, .post-item-sm-list, article, li'
      );
      const titleRaw = cleanText(a.text());
      const headingText = container.length
        ? cleanText(container.find('h2, h3, h4').first().text())
        : '';
      const title = titleRaw.length > 4 ? titleRaw : headingText;
      if (!title || title.length < 3) return;

      seen.add(url);
      const excerptEl = container.find('p').first();
      const excerpt = excerptEl.length ? cleanText(excerptEl.text()).slice(0, 220) : undefined;
      const imgSrc = container.find('img').first().attr('src');

      // Capture section & Hijri/Gregorian date from sibling .post-type .tags (used on search & list pages)
      const prevMeta = container.prev('.post-type').find('.tags li');
      let section = cleanText(container.find('.tags a, .category, .lx-news-item-text span').first().text());
      let dateText: string | undefined;
      if (prevMeta.length > 0) {
        const metaTexts = prevMeta
          .map((_idx, li) => cleanText($(li).text()))
          .get()
          .filter(Boolean);
        if (metaTexts[0] && !section) section = metaTexts[0];
        if (metaTexts[1]) dateText = metaTexts[1];
      }

      const kind: 'article' | 'qa' = url.includes('/qa/') ? 'qa' : 'article';

      items.push({
        title,
        url,
        excerpt: excerpt && excerpt !== title ? excerpt : undefined,
        section: section || undefined,
        dateText,
        imageUrl: proxyImageUrl(imgSrc),
        kind,
      });
    });

  return items;
}

const DEFAULT_SECTIONS = [
  { label: 'সম্পাদকীয়', url: 'https://www.alkawsar.com/bn/sections/1/editorial/' },
  { label: 'আনওয়ারুল কুরআন', url: 'https://www.alkawsar.com/bn/sections/28/anwarul-quran/' },
  { label: 'প্রচলিত ভুল', url: 'https://www.alkawsar.com/bn/sections/13/wrong-practice/' },
  { label: 'শিক্ষার্থীদের পাতা', url: 'https://www.alkawsar.com/bn/sections/9/student-corner/' },
  { label: 'আপনার জিজ্ঞাসা', url: 'https://www.alkawsar.com/bn/qa/answers/' },
  { label: 'শিক্ষা পরামর্শ', url: 'https://www.alkawsar.com/bn/qa/student-advices/' },
  { label: 'খবর ... অতঃপর', url: 'https://www.alkawsar.com/bn/sections/29/khabar-otopar/' },
  { label: 'লেখকবৃন্দ', url: 'https://www.alkawsar.com/bn/authors/' },
];

const app = express();
app.use(express.json({ limit: '1mb' }));

app.get('/api/home', async (_req: Request, res: Response) => {
  const cacheKey = 'home';
  const cached = getCached<unknown>(cacheKey);
  if (cached) {
    res.json(cached);
    return;
  }
  try {
    const html = await fetchUpstreamHtml(`${BASE_ORIGIN}/bn/`);
    const $ = cheerio.load(html);

    const issueVolume = cleanText($('.home-banner-content h1').first().text());
    const issueDate = cleanText($('.home-banner-content h3').first().text()).replace(/\|\|/g, '·');
    const pageTitle = cleanText($('title').text());

    // Hero / featured articles
    const heroSeen = new Set<string>();
    const heroArticles: Array<{
      title: string;
      url: string;
      excerpt?: string;
      imageUrl?: string;
      section?: string;
    }> = [];

    $('.lx-hero-item').each((_, el) => {
      const card = $(el);
      const a = card.find('a[href*="/bn/article/"]').first();
      const url = normalizeAlkawsarUrl(a.attr('href'));
      if (!url || heroSeen.has(url)) return;
      const title = cleanText(a.text() || card.find('h2, h3, h4').first().text());
      if (!title) return;
      heroSeen.add(url);
      const excerpt = cleanText(card.find('p').first().text()).slice(0, 240);
      const imgSrc = card.find('img').first().attr('src');
      const sec = cleanText(card.find('.tags a, .category').first().text());
      heroArticles.push({
        title,
        url,
        excerpt: excerpt || undefined,
        imageUrl: proxyImageUrl(imgSrc),
        section: sec || undefined,
      });
    });

    // Latest / Other articles from homepage body
    const allArticles = extractArticleCards($, '.lx-main').filter(
      (item) => !heroSeen.has(item.url)
    );

    // Recent issue covers from footer/sidebar
    const issueSeen = new Set<string>();
    const recentIssues: Array<{
      title: string;
      url: string;
      coverUrl?: string;
    }> = [];
    $('a[href*="/bn/issues/"]').each((_, el) => {
      const a = $(el);
      const url = normalizeAlkawsarUrl(a.attr('href'));
      if (!url || url === `${BASE_ORIGIN}/bn/issues/` || issueSeen.has(url)) return;
      const img = a.find('img').first().length
        ? a.find('img').first()
        : a.closest('.issue, .issue-item, .lx-issue-item, article, li, div').find('img').first();
      const imgSrc = img.attr('src') || img.attr('data-src') || img.attr('data-original');
      const title = cleanText(a.attr('title') || img.attr('alt') || a.text());
      if (!title) return;
      if (!imgSrc && recentIssues.length > 0) return;
      issueSeen.add(url);
      recentIssues.push({
        title,
        url,
        coverUrl: proxyImageUrl(imgSrc),
      });
    });

    // Extract section links from header navigation if present
    const navSecSeen = new Set<string>();
    const quickSections: Array<{ label: string; url: string }> = [];
    $('.lx-header-nav a[href*="/bn/sections/"], .lx-header-nav a[href*="/bn/qa/"]').each((_, el) => {
      const a = $(el);
      const url = normalizeAlkawsarUrl(a.attr('href'));
      const label = cleanText(a.text());
      if (!url || !label || label === 'বিভাগ' || label === 'আরও' || label === 'আপনার জিজ্ঞাসা' && url.includes('/ask/')) return;
      if (url.includes('/ask/') || url === `${BASE_ORIGIN}/bn/sections/`) return;
      if (navSecSeen.has(url)) return;
      navSecSeen.add(url);
      quickSections.push({ label, url });
    });

    const payload = {
      sourceUrl: `${BASE_ORIGIN}/bn/`,
      pageTitle: pageTitle || 'মাসিক আলকাউসার',
      issueVolume: issueVolume || 'মাসিক আলকাউসার',
      issueDate: issueDate || '',
      leadArticle: heroArticles[0] || allArticles[0] || null,
      featuredArticles: heroArticles.slice(1),
      moreArticles: allArticles.slice(0, 24),
      recentIssues: recentIssues.slice(0, 12),
      quickSections: quickSections.length >= 4 ? quickSections.slice(0, 12) : DEFAULT_SECTIONS,
      fetchedAt: new Date().toISOString(),
    };

    setCached(cacheKey, payload, 5 * 60 * 1000);
    res.json(payload);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to load Al-Kawsar home';
    res.status(502).json({ error: message });
  }
});

app.get('/api/issues', async (_req: Request, res: Response) => {
  const cacheKey = 'issues';
  const cached = getCached<unknown>(cacheKey);
  if (cached) {
    res.json(cached);
    return;
  }
  try {
    const html = await fetchUpstreamHtml(`${BASE_ORIGIN}/bn/issues/`);
    const $ = cheerio.load(html);
    const seen = new Set<string>();
    const issues: Array<{
      title: string;
      url: string;
      coverUrl?: string;
      year?: string;
    }> = [];

    $('.lx-main a[href*="/bn/issues/"]').each((_, el) => {
      const a = $(el);
      const url = normalizeAlkawsarUrl(a.attr('href'));
      if (!url || url === `${BASE_ORIGIN}/bn/issues/` || seen.has(url)) return;
      const img = a.find('img').first().length
        ? a.find('img').first()
        : a.closest('.issue, .issue-item, .lx-issue-item, article, li, div').find('img').first();
      const imgSrc = img.attr('src') || img.attr('data-src') || img.attr('data-original');
      const rawTitle = cleanText(a.attr('title') || img.attr('alt') || a.text());
      if (!rawTitle || rawTitle === 'আরও') return;
      seen.add(url);
      const yearMatch = url.match(/(\d{4})/);
      issues.push({
        title: rawTitle,
        url,
        coverUrl: proxyImageUrl(imgSrc),
        year: yearMatch ? yearMatch[1] : undefined,
      });
    });

    const payload = {
      sourceUrl: `${BASE_ORIGIN}/bn/issues/`,
      title: 'সকল সংখ্যা',
      issues,
      fetchedAt: new Date().toISOString(),
    };
    setCached(cacheKey, payload, 15 * 60 * 1000);
    res.json(payload);
  } catch (err) {
    res.status(502).json({ error: err instanceof Error ? err.message : 'Failed to load issues' });
  }
});

app.get('/api/issue', async (req: Request, res: Response) => {
  const url = normalizeAlkawsarUrl(typeof req.query.url === 'string' ? req.query.url : '');
  if (!url) {
    res.status(400).json({ error: 'Valid alkawsar.com URL is required.' });
    return;
  }
  const cacheKey = `issue:${url}`;
  const cached = getCached<unknown>(cacheKey);
  if (cached) {
    res.json(cached);
    return;
  }
  try {
    const html = await fetchUpstreamHtml(url);
    const $ = cheerio.load(html);
    const title =
      cleanText($('.lx-main h1, .lx-main h2, title').first().text()).replace(/^মাসিক আলকাউসার\s*[-–]\s*/, '') ||
      'সংখ্যা';
    const coverImg = $('.lx-main img[src*="cover"], .lx-main img[src*="alkawsar_"]').first().attr('src');
    const items = extractArticleCards($, '.lx-main');

    const payload = {
      sourceUrl: url,
      title,
      coverUrl: proxyImageUrl(coverImg),
      items,
      fetchedAt: new Date().toISOString(),
    };
    setCached(cacheKey, payload, 10 * 60 * 1000);
    res.json(payload);
  } catch (err) {
    res.status(502).json({ error: err instanceof Error ? err.message : 'Failed to load issue' });
  }
});

app.get('/api/list', async (req: Request, res: Response) => {
  const url = normalizeAlkawsarUrl(typeof req.query.url === 'string' ? req.query.url : '');
  if (!url) {
    res.status(400).json({ error: 'Valid alkawsar.com URL is required.' });
    return;
  }
  const cacheKey = `list:${url}`;
  const cached = getCached<unknown>(cacheKey);
  if (cached) {
    res.json(cached);
    return;
  }
  try {
    const html = await fetchUpstreamHtml(url);
    const $ = cheerio.load(html);
    const pageTitle = cleanText(
      $('.section-title, .page-title, .lx-main h1, .lx-main h2, title').first().text()
    )
      .replace(/»/g, '')
      .replace(/^মাসিক আলকাউসার\s*[-–]\s*/, '')
      .trim();

    const items = extractArticleCards($, '.lx-main');

    // If this is an index of authors/sections/topics, collect directory links too
    const directoryLinks: Array<{ label: string; url: string }> = [];
    if (items.length === 0) {
      const seenDir = new Set<string>();
      $('.lx-main a[href*="/bn/authors/"], .lx-main a[href*="/bn/sections/"], .lx-main a[href*="/bn/topics/"]').each(
        (_, el) => {
          const a = $(el);
          const link = normalizeAlkawsarUrl(a.attr('href'));
          const label = cleanText(a.text());
          if (!link || !label || seenDir.has(link) || link === url) return;
          seenDir.add(link);
          directoryLinks.push({ label, url: link });
        }
      );
    }

    // Pagination
    const nextHref = normalizeAlkawsarUrl(
      $('.pagination a[rel="next"], .lx-pagination a:contains("পরবর্তী"), .lx-pagination a:contains("»"), a[href*="page="]:contains("Next")')
        .first()
        .attr('href')
    );
    const prevHref = normalizeAlkawsarUrl(
      $('.pagination a[rel="prev"], .lx-pagination a:contains("পূর্ববর্তী"), .lx-pagination a:contains("«"), a[href*="page="]:contains("Prev")')
        .first()
        .attr('href')
    );

    const payload = {
      sourceUrl: url,
      title: pageTitle || 'তালিকা',
      items,
      directoryLinks,
      pagination: {
        prevUrl: prevHref && prevHref !== url ? prevHref : null,
        nextUrl: nextHref && nextHref !== url ? nextHref : null,
      },
      fetchedAt: new Date().toISOString(),
    };
    setCached(cacheKey, payload, 5 * 60 * 1000);
    res.json(payload);
  } catch (err) {
    res.status(502).json({ error: err instanceof Error ? err.message : 'Failed to load list' });
  }
});

app.get('/api/search', async (req: Request, res: Response) => {
  const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
  if (!q) {
    res.status(400).json({ error: 'Search query is required.' });
    return;
  }
  const pageNum = typeof req.query.page === 'string' ? req.query.page : '';
  const searchUrl = `${BASE_ORIGIN}/bn/search/?q=${encodeURIComponent(q)}${pageNum ? `&page=${encodeURIComponent(pageNum)}` : ''}`;
  const cacheKey = `search:${searchUrl}`;
  const cached = getCached<unknown>(cacheKey);
  if (cached) {
    res.json(cached);
    return;
  }
  try {
    const html = await fetchUpstreamHtml(searchUrl);
    const $ = cheerio.load(html);
    const items = extractArticleCards($, '.lx-main');
    const nextHref = normalizeAlkawsarUrl(
      $('.pagination a:contains("»"), .pagination a:contains("পরবর্তী"), a[href*="page="]')
        .last()
        .attr('href')
    );

    const payload = {
      sourceUrl: searchUrl,
      query: q,
      items,
      nextUrl: nextHref && nextHref !== searchUrl ? nextHref : null,
      fetchedAt: new Date().toISOString(),
    };
    setCached(cacheKey, payload, 3 * 60 * 1000);
    res.json(payload);
  } catch (err) {
    res.status(502).json({ error: err instanceof Error ? err.message : 'Search failed' });
  }
});

app.get('/api/article', async (req: Request, res: Response) => {
  const url = normalizeAlkawsarUrl(typeof req.query.url === 'string' ? req.query.url : '');
  if (!url) {
    res.status(400).json({ error: 'Valid alkawsar.com article URL is required.' });
    return;
  }
  const cacheKey = `article:${url}`;
  const cached = getCached<unknown>(cacheKey);
  if (cached) {
    res.json(cached);
    return;
  }
  try {
    const html = await fetchUpstreamHtml(url);
    const $ = cheerio.load(html);
    const isQa = url.includes('/qa/');

    const contentRoot = $('.lx-single-post-content').first();
    const fallbackRoot = $('.lx-main .lx-g3-f, .lx-main').first();
    const activeRoot = contentRoot.length ? contentRoot : fallbackRoot;

    // Extract section badge
    const sectionLink = activeRoot.find('.post-title .tags a').first();
    const section = cleanText(sectionLink.text()) || (isQa ? 'আপনার জিজ্ঞাসা' : undefined);
    const sectionUrl = normalizeAlkawsarUrl(sectionLink.attr('href')) || undefined;

    // Extract title
    const rawTitleEl = activeRoot.find('.post-title h4, .post-title h1, .post-title h2, h1').first();
    const titleHtml = rawTitleEl.html() || '';
    const titleParts = titleHtml
      .split(/<br\s*\/?>/i)
      .map((s) => cleanText(cheerio.load(s).text()))
      .filter(Boolean);
    const title =
      titleParts[0] ||
      cleanText($('title').text()).replace(/^মাসিক আলকাউসার\s*[-–]\s*/, '') ||
      'নিবন্ধ';
    const subtitle = titleParts.length > 1 ? titleParts.slice(1).join(' — ') : undefined;

    // Clone body & remove chrome so we keep clean reading prose
    const bodyClone = activeRoot.clone();
    bodyClone.find('.post-title, .tags, script, style, .share, .lx-share, .social-share, iframe, .addtoany_share_save_container, .post-meta-social').remove();

    // Remove embedded duplicate html/head/body tags while preserving inner content
    let innerHtml = bodyClone.html() || '';
    innerHtml = innerHtml
      .replace(/<\/?(?:html|head|body)[^>]*>/gi, '')
      .replace(/style\s*=\s*"[^"]*"/gi, '')
      .replace(/style\s*=\s*'[^']*'/gi, '')
      .replace(/lang\s*=\s*"[^"]*"/gi, '')
      .replace(/face\s*=\s*"[^"]*"/gi, '')
      .replace(/font-size\s*:\s*[^;"]+;?/gi, '')
      .replace(/<span[^>]*>\s*<\/span>/gi, '');

    const cleanBody = sanitizeHtml(innerHtml, {
      allowedTags: [
        'p',
        'h2',
        'h3',
        'h4',
        'strong',
        'b',
        'em',
        'i',
        'u',
        'blockquote',
        'ul',
        'ol',
        'li',
        'br',
        'hr',
        'a',
        'img',
        'table',
        'thead',
        'tbody',
        'tr',
        'th',
        'td',
        'sup',
        'sub',
      ],
      allowedAttributes: {
        a: ['href', 'title', 'target', 'rel', 'data-alkawsar-href'],
        img: ['src', 'alt', 'title'],
        td: ['colspan', 'rowspan'],
        th: ['colspan', 'rowspan'],
      },
      transformTags: {
        a: (tagName: string, attribs: sanitizeHtml.Attributes): sanitizeHtml.Tag => {
          const normalized = normalizeAlkawsarUrl(attribs.href);
          if (normalized) {
            return {
              tagName,
              attribs: {
                href: normalized,
                'data-alkawsar-href': normalized,
              } as sanitizeHtml.Attributes,
            };
          }
          return {
            tagName,
            attribs: {
              href: attribs.href || '#',
              target: '_blank',
              rel: 'noopener noreferrer',
            } as sanitizeHtml.Attributes,
          };
        },
        img: (tagName: string, attribs: sanitizeHtml.Attributes): sanitizeHtml.Tag => {
          const proxied = proxyImageUrl(attribs.src);
          if (!proxied) {
            return { tagName: 'span', attribs: {} as sanitizeHtml.Attributes };
          }
          return {
            tagName,
            attribs: {
              src: proxied,
              alt: attribs.alt || title,
            } as sanitizeHtml.Attributes,
          };
        },
      },
    });

    // Collapse empty paragraphs
    const finalHtml = cleanBody
      .replace(/<p>\s*(?:&nbsp;|\s)*<\/p>/gi, '')
      .replace(/(<br\s*\/?>\s*){3,}/gi, '<br/><br/>')
      .trim();

    const plainText = cleanText(cheerio.load(finalHtml).text());
    const readingMinutes = estimateReadingMinutes(plainText);

    // Extract author if explicitly mentioned inside article meta/byline (avoiding sidebar list)
    let author: string | undefined;
    const authorEl = activeRoot.find('.post-author a, .author a, a[href*="/bn/authors/"]').first();
    if (authorEl.length) {
      author = cleanText(authorEl.text());
    }

    // Extract issue label from breadcrumb/sidebar/meta if available
    let issueLabel: string | undefined;
    let issueUrl: string | undefined;
    const issueAnchor = activeRoot.find('a[href*="/bn/issues/"]').first();
    if (issueAnchor.length) {
      const candidate = normalizeAlkawsarUrl(issueAnchor.attr('href'));
      if (candidate && candidate !== `${BASE_ORIGIN}/bn/issues/`) {
        issueUrl = candidate;
        issueLabel = cleanText(issueAnchor.text());
      }
    }

    // Related articles from the sidebar or footer
    const related = extractArticleCards($, '.lx-main')
      .filter((item) => item.url !== url)
      .slice(0, 6);

    const payload = {
      sourceUrl: url,
      title,
      subtitle,
      section,
      sectionUrl,
      author,
      issueLabel,
      issueUrl,
      readingMinutes,
      excerpt: plainText.slice(0, 220),
      contentHtml: finalHtml,
      related,
      kind: isQa ? 'qa' : 'article',
      fetchedAt: new Date().toISOString(),
    };

    setCached(cacheKey, payload, 15 * 60 * 1000);
    res.json(payload);
  } catch (err) {
    res.status(502).json({ error: err instanceof Error ? err.message : 'Failed to parse article' });
  }
});

// Safe image proxy strictly for alkawsar.com assets
app.get('/api/image', async (req: Request, res: Response) => {
  const url = normalizeAlkawsarUrl(typeof req.query.url === 'string' ? req.query.url : '');
  if (!url) {
    res.status(400).send('Invalid URL');
    return;
  }
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000);
    const upstream = await fetch(url, {
      headers: { 'User-Agent': USER_AGENT },
      signal: controller.signal,
    });
    clearTimeout(timeout);
    if (!upstream.ok) {
      res.status(upstream.status).end();
      return;
    }
    const contentType = upstream.headers.get('content-type') || 'image/jpeg';
    if (!contentType.startsWith('image/')) {
      res.status(403).end();
      return;
    }
    res.setHeader('Content-Type', contentType);
    res.setHeader('Cache-Control', 'public, max-age=86400');
    const buf = Buffer.from(await upstream.arrayBuffer());
    res.send(buf);
  } catch {
    res.status(502).end();
  }
});

// Safe live web-view proxy with link interception bridge for alkawsar.com
app.get('/api/proxy', async (req: Request, res: Response) => {
  const url = normalizeAlkawsarUrl(typeof req.query.url === 'string' ? req.query.url : `${BASE_ORIGIN}/bn/`);
  if (!url) {
    res.status(400).send('Only alkawsar.com URLs are allowed.');
    return;
  }
  try {
    const rawHtml = await fetchUpstreamHtml(url);
    const $ = cheerio.load(rawHtml);

    // Strip external trackers/analytics
    $('script[src*="googletagmanager"], script[src*="google-analytics"], script:contains("gtag")').remove();

    // Rewrite relative stylesheets & images to origin
    $('link[href], img[src], script[src]').each((_, el) => {
      const node = $(el);
      if (node.attr('href')) {
        const abs = normalizeAlkawsarUrl(node.attr('href'));
        if (abs) node.attr('href', abs);
      }
      if (node.attr('src')) {
        const abs = normalizeAlkawsarUrl(node.attr('src'));
        if (abs) node.attr('src', el.tagName === 'img' ? `/api/image?url=${encodeURIComponent(abs)}` : abs);
      }
    });

    // Inject lightweight bridge so link taps stay inside our Android reader tabs
    const bridgeScript = `
      <script>
        (function() {
          document.addEventListener('click', function(e) {
            var a = e.target && e.target.closest ? e.target.closest('a[href]') : null;
            if (!a) return;
            var href = a.getAttribute('href');
            if (!href || href.startsWith('#') || href.startsWith('javascript:')) return;
            try {
              var resolved = new URL(href, '${url}').toString();
              if (resolved.indexOf('alkawsar.com') !== -1) {
                e.preventDefault();
                window.parent.postMessage({ type: 'ALK_NAVIGATE', url: resolved, title: (a.textContent || '').trim(), newTab: !!(e.metaKey || e.ctrlKey || e.shiftKey) }, '*');
              }
            } catch (err) {}
          }, true);
          var form = document.querySelector('form[action*="/search/"]');
          if (form) {
            form.addEventListener('submit', function(e) {
              var input = form.querySelector('input[name="q"]');
              if (input && input.value.trim()) {
                e.preventDefault();
                window.parent.postMessage({ type: 'ALK_SEARCH', query: input.value.trim() }, '*');
              }
            });
          }
        })();
      </script>
    `;

    // Inject small style polish so mobile viewport scrolls smoothly
    const polishStyle = `<style>body{margin:0!important;-webkit-text-size-adjust:100%}.lx-wrapper{overflow-x:hidden}</style>`;
    $('head').append(polishStyle);
    $('body').append(bridgeScript);

    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('X-Frame-Options', 'SAMEORIGIN');
    res.send($.html());
  } catch (err) {
    res
      .status(502)
      .send(
        `<!doctype html><html lang="bn"><body style="font-family:sans-serif;padding:2rem;text-align:center;color:#333;"><h3>পৃষ্ঠাটি লোড করা যায়নি</h3><p>${
          err instanceof Error ? err.message : 'Network error'
        }</p></body></html>`
      );
  }
});

async function start() {
  const distDir = path.resolve(__dirname, 'dist');
  const isProd = process.env.NODE_ENV === 'production' && fs.existsSync(path.join(distDir, 'index.html'));

  if (!isProd) {
    // Provide a lightweight /@vite/client shim without opening an HMR WebSocket
    // (Vite 8 middleware mode still injects /@vite/client which attempts port 24678).
    app.get('/@vite/client', (_req, res) => {
      res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
      res.setHeader('Cache-Control', 'no-store');
      res.send(`
const styleSheets = new Map();
export function updateStyle(id, content) {
  let style = styleSheets.get(id);
  if (!style) {
    style = document.createElement('style');
    style.setAttribute('type', 'text/css');
    style.setAttribute('data-vite-dev-id', id);
    document.head.appendChild(style);
    styleSheets.set(id, style);
  }
  style.textContent = content;
}
export function removeStyle(id) {
  const style = styleSheets.get(id);
  if (style) {
    style.remove();
    styleSheets.delete(id);
  }
}
export function createHotContext() {
  return {
    data: {},
    accept() {},
    acceptExports() {},
    dispose() {},
    prune() {},
    decline() {},
    invalidate() {},
    on() {},
    off() {},
    send() {},
  };
}
export function injectQuery(url, queryToInject) {
  if (!url) return url;
  const sep = url.includes('?') ? '&' : '?';
  return url + sep + queryToInject;
}
export class ErrorOverlay extends HTMLElement {}
`);
    });

    const { createServer } = await import('vite');
    const vite = await createServer({
      server: { middlewareMode: true, hmr: false, ws: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Al-Kawsar Reader server listening on http://localhost:${PORT}`);
  });
}

start().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});

package com.alkawsar.reader

import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.jsoup.Jsoup
import org.jsoup.nodes.Document
import org.jsoup.nodes.Element
import java.net.URI

object AlkawsarApi {

    const val BASE_ORIGIN = "https://www.alkawsar.com"
    const val HOME_URL = "$BASE_ORIGIN/bn/"
    const val ISSUES_URL = "$BASE_ORIGIN/bn/issues/"

    private const val USER_AGENT =
        "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36"

    private val articleCache = HashMap<String, ArticleData>(24)
    private val issueArticlesCache = HashMap<String, List<ArticleItem>>(16)

    private fun fetchDoc(url: String): Document {
        return Jsoup.connect(url)
            .userAgent(USER_AGENT)
            .header("Accept-Language", "bn-BD,bn;q=0.9,en;q=0.8")
            .timeout(15_000)
            .get()
    }

    private fun normalizeUrl(raw: String?): String? {
        if (raw.isNullOrBlank()) return null
        val trimmed = raw.trim()
        if (trimmed.startsWith("javascript:") || trimmed.startsWith("#") || trimmed.startsWith("mailto:")) {
            return null
        }
        return try {
            val base = URI(BASE_ORIGIN)
            val resolved = base.resolve(trimmed).toString()
            if (resolved.contains("alkawsar.com")) {
                resolved.replace("http://", "https://").substringBefore("#")
            } else null
        } catch (_: Exception) {
            null
        }
    }

    private fun findImageUrl(el: Element): String? {
        val direct = el.selectFirst("img")
        val img = direct ?: el.closest(".issue, .issue-item, .lx-issue-item, article, li, div")?.selectFirst("img")
        val raw = img?.attr("src")?.takeIf { it.isNotBlank() }
            ?: img?.attr("data-src")?.takeIf { it.isNotBlank() }
            ?: img?.attr("data-original")?.takeIf { it.isNotBlank() }
        return normalizeUrl(raw)
    }

    private fun clean(text: String): String =
        text.replace('\u00A0', ' ').replace(Regex("\\s+"), " ").trim()

    suspend fun fetchHome(): HomeData = withContext(Dispatchers.IO) {
        val doc = fetchDoc(HOME_URL)

        val issueVolume = clean(doc.selectFirst(".home-banner-content h1")?.text() ?: "মাসিক আলকাউসার")
        val issueDate = clean(doc.selectFirst(".home-banner-content h3")?.text() ?: "").replace("||", "·")

        val seenArticles = mutableSetOf<String>()
        val articles = mutableListOf<ArticleItem>()

        // Hero + main articles
        doc.select("a[href*='/bn/article/'], a[href*='/bn/qa/answers/detail/']").forEach { a ->
            if (a.closest(".tags") != null) return@forEach
            val url = normalizeUrl(a.attr("href")) ?: return@forEach
            if (!seenArticles.add(url)) return@forEach

            val container = a.closest(".lx-hero-item, .lx-more-news-item, .lx-news-item, .lx-latest-news-item, article, li")
            val titleRaw = clean(a.text())
            val title = if (titleRaw.length > 4) titleRaw else clean(container?.selectFirst("h2, h3, h4")?.text() ?: "")
            if (title.length < 3) return@forEach

            val excerpt = clean(container?.selectFirst("p")?.text() ?: "").take(200).takeIf { it.isNotBlank() && it != title }
            val section = clean(container?.selectFirst(".tags a, .category")?.text() ?: "").takeIf { it.isNotBlank() }

            articles.add(ArticleItem(title = title, url = url, excerpt = excerpt, section = section))
        }

        // Recent Issues: pull dynamically from /bn/issues/ and sort newest-first (year, month)
        val recentIssues = try {
            fetchAllIssues().take(8)
        } catch (_: Exception) {
            emptyList()
        }

        HomeData(
            issueVolume = issueVolume,
            issueDate = issueDate,
            articles = articles.take(30),
            recentIssues = recentIssues
        )
    }

    private fun issueSortKey(issue: IssueItem): Int {
        val urlMatch = Regex("(\\d{4})/(\\d{1,2})").find(issue.url)
        if (urlMatch != null) {
            val y = urlMatch.groupValues[1].toIntOrNull() ?: 0
            val m = urlMatch.groupValues[2].toIntOrNull() ?: 0
            return y * 100 + m
        }
        val yearMatch = Regex("(\\d{4})").find(issue.url)?.groupValues?.getOrNull(1)?.toIntOrNull() ?: 0
        val bnMonth = when {
            issue.title.contains("ডিসেম্বর") -> 12
            issue.title.contains("নভেম্বর") -> 11
            issue.title.contains("অক্টোবর") -> 10
            issue.title.contains("সেপ্টেম্বর") -> 9
            issue.title.contains("আগস্ট") -> 8
            issue.title.contains("জুলাই") -> 7
            issue.title.contains("জুন") -> 6
            issue.title.contains("মে") -> 5
            issue.title.contains("এপ্রিল") -> 4
            issue.title.contains("মার্চ") -> 3
            issue.title.contains("ফেব্রুয়ারি") || issue.title.contains("ফেব্রুয়ারি") -> 2
            issue.title.contains("জানুয়ারি") || issue.title.contains("জানুয়ারি") -> 1
            else -> 0
        }
        return yearMatch * 100 + bnMonth
    }

    suspend fun fetchAllIssues(): List<IssueItem> = withContext(Dispatchers.IO) {
        val doc = fetchDoc(ISSUES_URL)
        val seen = mutableSetOf<String>()
        val list = mutableListOf<IssueItem>()

        doc.select("a[href*='/bn/issues/']").forEach { a ->
            val url = normalizeUrl(a.attr("href")) ?: return@forEach
            if (url == ISSUES_URL || !seen.add(url)) return@forEach
            val coverUrl = findImageUrl(a)
            val title = clean(
                a.attr("title").ifBlank { a.selectFirst("img")?.attr("alt") ?: a.text() }
            )
            if (title.isBlank() || title == "আরও") return@forEach
            val year = Regex("(\\d{4})").find(url)?.groupValues?.getOrNull(1)
            list.add(IssueItem(title = title, url = url, coverUrl = coverUrl, year = year))
        }
        list.sortedByDescending { issueSortKey(it) }
    }

    suspend fun fetchIssueArticles(issueUrl: String): List<ArticleItem> = withContext(Dispatchers.IO) {
        issueArticlesCache[issueUrl]?.let { return@withContext it }
        val doc = fetchDoc(issueUrl)
        val seen = mutableSetOf<String>()
        val list = mutableListOf<ArticleItem>()
        doc.select("a[href*='/bn/article/'], a[href*='/bn/qa/answers/detail/']").forEach { a ->
            if (a.closest(".tags") != null) return@forEach
            val url = normalizeUrl(a.attr("href")) ?: return@forEach
            if (!seen.add(url)) return@forEach
            val title = clean(a.text())
            if (title.length < 3) return@forEach
            val container = a.closest(".lx-news-item, .lx-more-news-item, article, li")
            val excerpt = clean(container?.selectFirst("p")?.text() ?: "").take(180).takeIf { it.isNotBlank() && it != title }
            list.add(ArticleItem(title = title, url = url, excerpt = excerpt))
        }
        issueArticlesCache[issueUrl] = list
        list
    }

    suspend fun fetchArticle(url: String): ArticleData = withContext(Dispatchers.IO) {
        articleCache[url]?.let { return@withContext it }
        val doc = fetchDoc(url)
        val title = clean(
            doc.selectFirst(".lx-main h1, .post-title, article h1, h1")?.text()
                ?: doc.title().substringBefore("-").trim()
        )
        val section = clean(doc.selectFirst(".tags a, .category, .breadcrumb a:last-child")?.text() ?: "")
            .takeIf { it.isNotBlank() }

        val contentRoot = doc.selectFirst(".lx-article-body, .article-body, .post-content, article, .lx-main")
            ?: doc.body()
        contentRoot.select("script, style, nav, header, footer, aside, form, .share, .social, .comments, .related, .ad, .ads, iframe")
            .remove()

        // Make relative image URLs absolute
        contentRoot.select("img").forEach { img ->
            val src = normalizeUrl(img.attr("src").ifBlank { img.attr("data-src") })
            if (src != null) img.attr("src", src)
        }

        val data = ArticleData(
            url = url,
            title = title.ifBlank { "Alkawsar" },
            section = section,
            bodyHtml = contentRoot.html()
        )
        if (articleCache.size >= 30) articleCache.clear()
        articleCache[url] = data
        data
    }
}

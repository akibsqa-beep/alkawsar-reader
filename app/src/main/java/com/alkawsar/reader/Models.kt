package com.alkawsar.reader

data class ArticleItem(
    val title: String,
    val url: String,
    val excerpt: String? = null,
    val section: String? = null
)

data class IssueItem(
    val title: String,
    val url: String,
    val coverUrl: String? = null,
    val year: String? = null
)

data class HomeData(
    val issueVolume: String,
    val issueDate: String,
    val articles: List<ArticleItem>,
    val recentIssues: List<IssueItem>
)

data class ArticleData(
    val url: String,
    val title: String,
    val section: String?,
    val bodyHtml: String
)

data class ReaderTab(
    val id: String,
    val url: String,
    var title: String,
    var articleData: ArticleData? = null
)

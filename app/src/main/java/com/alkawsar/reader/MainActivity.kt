package com.alkawsar.reader

import android.annotation.SuppressLint
import android.graphics.Color
import android.graphics.Typeface
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.view.Gravity
import android.view.LayoutInflater
import android.view.View
import android.view.ViewGroup
import android.view.WindowManager
import android.webkit.WebSettings
import android.webkit.WebView
import android.widget.EditText
import android.widget.FrameLayout
import android.widget.ImageButton
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import android.widget.Toast
import androidx.activity.OnBackPressedCallback
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.res.ResourcesCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import androidx.lifecycle.lifecycleScope
import androidx.recyclerview.widget.DividerItemDecoration
import androidx.recyclerview.widget.GridLayoutManager
import androidx.recyclerview.widget.LinearLayoutManager
import androidx.recyclerview.widget.RecyclerView
import coil.load
import com.alkawsar.reader.databinding.ActivityMainBinding
import com.google.android.material.bottomsheet.BottomSheetDialog
import com.google.android.material.dialog.MaterialAlertDialogBuilder
import kotlinx.coroutines.launch
import java.util.UUID

class MainActivity : AppCompatActivity() {

    private lateinit var binding: ActivityMainBinding
    private lateinit var bookmarkStore: BookmarkStore

    private var currentTheme = ArticleHtmlBuilder.THEME_SEPIA
    private var sansFontEnabled = true
    private var isFullscreen = false

    private var cachedHome: HomeData? = null
    private var cachedIssues: List<IssueItem>? = null
    private var articleWebView: WebView? = null

    private val tabs = mutableListOf<ReaderTab>()
    private var activeTabIndex = -1
    private var currentScreen = Screen.HOME
    private val backStack = ArrayDeque<NavEntry>()
    private var hindRegular: Typeface? = null
    private var hindBold: Typeface? = null
    private val screenAwakeHandler = Handler(Looper.getMainLooper())
    private val clearKeepAwakeRunnable = Runnable {
        window.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
    }

    enum class Screen { HOME, ISSUES, READER }

    private sealed class NavEntry {
        data object Home : NavEntry()
        data object Issues : NavEntry()
        data class IssueDetail(val issue: IssueItem) : NavEntry()
        data class Article(val url: String, val title: String) : NavEntry()
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        binding = ActivityMainBinding.inflate(layoutInflater)
        setContentView(binding.root)

        bookmarkStore = BookmarkStore(this)
        hindRegular = ResourcesCompat.getFont(this, R.font.hind_siliguri_regular)
        hindBold = ResourcesCompat.getFont(this, R.font.hind_siliguri_bold)
        val prefs = getSharedPreferences(PREFS_NAME, MODE_PRIVATE)
        currentTheme = prefs.getString(KEY_THEME, ArticleHtmlBuilder.THEME_SEPIA)
            ?: ArticleHtmlBuilder.THEME_SEPIA
        sansFontEnabled = prefs.getBoolean(KEY_SANS, true)

        // Start with Home tab
        tabs.add(ReaderTab(id = UUID.randomUUID().toString(), url = AlkawsarApi.HOME_URL, title = "Home"))
        activeTabIndex = 0
        updateTabBadge()

        applyThemeChrome()
        setupListeners()
        setupBackNavigation()
        showHome()
    }

    private fun setupListeners() {
        binding.btnStyle.setOnClickListener { showStyleDialog() }
        binding.btnFullscreen.setOnClickListener { setFullscreen(true) }

        binding.navHome.setOnClickListener { showHome() }
        binding.navIssues.setOnClickListener { showAllIssues() }
        binding.navBookmarks.setOnClickListener { showBookmarksSheet() }
        binding.navTabs.setOnClickListener { showTabsSheet() }
    }

    private fun setupBackNavigation() {
        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                if (isFullscreen) {
                    setFullscreen(false)
                    return
                }
                if (backStack.size > 1) {
                    backStack.removeLast()
                    when (val prev = backStack.last()) {
                        is NavEntry.Home -> showHome(pushBack = false)
                        is NavEntry.Issues -> showAllIssues(pushBack = false)
                        is NavEntry.IssueDetail -> openIssue(prev.issue, pushBack = false)
                        is NavEntry.Article -> openArticle(prev.url, prev.title, pushBack = false)
                    }
                    return
                }
                if (currentScreen != Screen.HOME) {
                    backStack.clear()
                    showHome(pushBack = true)
                    return
                }
                finish()
            }
        })
    }

    private fun themeColors(): ThemeColors {
        return if (currentTheme == ArticleHtmlBuilder.THEME_SEPIA) {
            ThemeColors(
                canvas = Color.parseColor("#F2E8D5"),
                surface = Color.parseColor("#F7EFE0"),
                bar = Color.parseColor("#E7DBC3"),
                divider = Color.parseColor("#DACBB0"),
                accent = Color.parseColor("#0E5846"),
                text = Color.parseColor("#2C2216"),
                muted = Color.parseColor("#665540")
            )
        } else {
            ThemeColors(
                canvas = Color.parseColor("#F7F5F0"),
                surface = Color.parseColor("#FFFFFF"),
                bar = Color.parseColor("#F0EDE6"),
                divider = Color.parseColor("#E2DDD3"),
                accent = Color.parseColor("#0B4D3E"),
                text = Color.parseColor("#1B1F1E"),
                muted = Color.parseColor("#58615D")
            )
        }
    }

    private data class ThemeColors(
        val canvas: Int,
        val surface: Int,
        val bar: Int,
        val divider: Int,
        val accent: Int,
        val text: Int,
        val muted: Int
    )

    private fun applyThemeChrome() {
        val c = themeColors()
        binding.rootContainer.setBackgroundColor(c.canvas)
        binding.topBar.setBackgroundColor(c.bar)
        binding.bottomBar.setBackgroundColor(c.bar)
        binding.topDivider.setBackgroundColor(c.divider)
        binding.bottomDivider.setBackgroundColor(c.divider)
        binding.tvHeaderTitle.setTextColor(c.accent)
        updateNavTint()
    }

    private fun updateNavTint() {
        val c = themeColors()
        binding.navHome.setTextColor(if (currentScreen == Screen.HOME) c.accent else c.muted)
        binding.navIssues.setTextColor(if (currentScreen == Screen.ISSUES) c.accent else c.muted)
        binding.navBookmarks.setColorFilter(c.muted)
    }

    private fun updateTabBadge() {
        binding.tvTabCount.text = tabs.size.toString()
    }

    private fun setFullscreen(enable: Boolean) {
        isFullscreen = enable
        val controller = WindowCompat.getInsetsController(window, window.decorView)
        if (enable) {
            binding.topBar.visibility = View.GONE
            binding.topDivider.visibility = View.GONE
            binding.bottomBar.visibility = View.GONE
            binding.bottomDivider.visibility = View.GONE
            controller.systemBarsBehavior =
                WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
            controller.hide(WindowInsetsCompat.Type.systemBars())
        } else {
            binding.topBar.visibility = View.VISIBLE
            binding.topDivider.visibility = View.VISIBLE
            binding.bottomBar.visibility = View.VISIBLE
            binding.bottomDivider.visibility = View.VISIBLE
            controller.show(WindowInsetsCompat.Type.systemBars())
        }
    }

    private fun keepScreenAwakeForReading() {
        screenAwakeHandler.removeCallbacks(clearKeepAwakeRunnable)
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        screenAwakeHandler.postDelayed(clearKeepAwakeRunnable, TEN_MINUTES_MS)
    }

    private fun releaseKeepScreenAwake() {
        screenAwakeHandler.removeCallbacks(clearKeepAwakeRunnable)
        window.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
    }

    private fun showHome(pushBack: Boolean = true) {
        releaseKeepScreenAwake()
        if (pushBack && (backStack.isEmpty() || backStack.last() !is NavEntry.Home)) {
            backStack.clear()
            backStack.addLast(NavEntry.Home)
        }
        currentScreen = Screen.HOME
        binding.tvHeaderTitle.text = getString(R.string.app_name)
        updateNavTint()

        val data = cachedHome
        if (data != null) {
            renderHome(data)
            return
        }

        binding.progressBar.visibility = View.VISIBLE
        lifecycleScope.launch {
            try {
                val loaded = AlkawsarApi.fetchHome()
                cachedHome = loaded
                if (currentScreen == Screen.HOME) renderHome(loaded)
            } catch (e: Exception) {
                Toast.makeText(this@MainActivity, "Failed to load home feed", Toast.LENGTH_SHORT).show()
            } finally {
                binding.progressBar.visibility = View.GONE
            }
        }
    }

    private fun renderHome(data: HomeData) {
        val c = themeColors()
        val scroll = ScrollView(this).apply {
            setBackgroundColor(c.canvas)
        }
        val container = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(0, dp(10), 0, dp(20))
        }

        // Current issue banner
        val banner = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setBackgroundColor(c.accent)
            setPadding(dp(18), dp(18), dp(18), dp(18))
            val lp = LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.WRAP_CONTENT
            ).apply {
                setMargins(dp(14), dp(4), dp(14), dp(12))
            }
            layoutParams = lp
        }
        if (data.issueDate.isNotBlank()) {
            banner.addView(TextView(this).apply {
                text = data.issueDate
                textSize = 12f
                typeface = hindRegular
                setTextColor(Color.parseColor("#D8BC83"))
            })
        }
        banner.addView(TextView(this).apply {
            text = data.issueVolume
            textSize = 22f
            typeface = hindBold ?: Typeface.DEFAULT_BOLD
            setTextColor(Color.parseColor("#FAF7F0"))
            setPadding(0, dp(4), 0, 0)
        })
        container.addView(banner)

        // Articles list with prominent accent-green titles & Hind Siliguri font
        for (item in data.articles) {
            val card = LayoutInflater.from(this).inflate(R.layout.item_article, container, false)
            card.setBackgroundColor(c.surface)
            val tvSection = card.findViewById<TextView>(R.id.tvArticleSection)
            val tvTitle = card.findViewById<TextView>(R.id.tvArticleTitle)
            val tvExcerpt = card.findViewById<TextView>(R.id.tvArticleExcerpt)

            if (!item.section.isNullOrBlank()) {
                tvSection.visibility = View.VISIBLE
                tvSection.text = item.section
                tvSection.typeface = hindRegular
                tvSection.setTextColor(c.muted)
            }
            tvTitle.text = item.title
            tvTitle.typeface = hindBold ?: Typeface.DEFAULT_BOLD
            tvTitle.setTextColor(c.accent)
            if (!item.excerpt.isNullOrBlank()) {
                tvExcerpt.visibility = View.VISIBLE
                tvExcerpt.text = item.excerpt
                tvExcerpt.typeface = hindRegular
                tvExcerpt.setTextColor(c.muted)
            }
            card.findViewById<ImageButton>(R.id.btnCardBookmark).setOnClickListener {
                showAddBookmarkDialog(item.title, item.url)
            }
            card.findViewById<TextView>(R.id.btnCardNewTab).setOnClickListener {
                openArticle(item.url, item.title, newTab = true)
            }
            card.setOnClickListener { openArticle(item.url, item.title) }
            container.addView(card)
        }

        // Recent Issues at the bottom (scrolls naturally, with thumbnails!)
        if (data.recentIssues.isNotEmpty()) {
            val header = LinearLayout(this).apply {
                orientation = LinearLayout.HORIZONTAL
                gravity = Gravity.CENTER_VERTICAL
                setPadding(dp(16), dp(22), dp(16), dp(8))
            }
            header.addView(TextView(this).apply {
                text = "সাম্প্রতিক সংখ্যা"
                textSize = 16f
                typeface = Typeface.DEFAULT_BOLD
                setTextColor(c.text)
                layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f)
            })
            header.addView(TextView(this).apply {
                text = "All issues"
                textSize = 13f
                typeface = Typeface.DEFAULT_BOLD
                setTextColor(c.accent)
                setPadding(dp(8), dp(6), dp(4), dp(6))
                setOnClickListener { showAllIssues() }
            })
            container.addView(header)

            val recentRecycler = RecyclerView(this).apply {
                layoutManager = LinearLayoutManager(this@MainActivity, LinearLayoutManager.HORIZONTAL, false)
                setPadding(dp(10), 0, dp(10), 0)
                clipToPadding = false
                adapter = IssueAdapter(data.recentIssues, horizontal = true, accentColor = c.accent, titleFont = hindBold) { issue ->
                    openIssue(issue)
                }
            }
            container.addView(recentRecycler)
        }

        scroll.addView(container)
        binding.contentContainer.removeAllViews()
        binding.contentContainer.addView(scroll)
    }

    private fun showAllIssues(pushBack: Boolean = true) {
        releaseKeepScreenAwake()
        if (pushBack && (backStack.isEmpty() || backStack.last() !is NavEntry.Issues)) {
            backStack.addLast(NavEntry.Issues)
        }
        currentScreen = Screen.ISSUES
        binding.tvHeaderTitle.text = "সকল সংখ্যা"
        updateNavTint()

        val cached = cachedIssues
        if (cached != null) {
            renderAllIssues(cached)
            return
        }

        binding.progressBar.visibility = View.VISIBLE
        lifecycleScope.launch {
            try {
                val loaded = AlkawsarApi.fetchAllIssues()
                cachedIssues = loaded
                if (currentScreen == Screen.ISSUES) renderAllIssues(loaded)
            } catch (_: Exception) {
                Toast.makeText(this@MainActivity, "Failed to load issues", Toast.LENGTH_SHORT).show()
            } finally {
                binding.progressBar.visibility = View.GONE
            }
        }
    }

    private fun renderAllIssues(issues: List<IssueItem>) {
        val c = themeColors()
        val recycler = RecyclerView(this).apply {
            layoutManager = GridLayoutManager(this@MainActivity, 2)
            setBackgroundColor(c.canvas)
            setPadding(dp(8), dp(8), dp(8), dp(16))
            clipToPadding = false
            adapter = IssueAdapter(issues, horizontal = false, accentColor = c.accent, titleFont = hindBold) { issue ->
                openIssue(issue)
            }
        }
        binding.contentContainer.removeAllViews()
        binding.contentContainer.addView(recycler)
    }

    private fun openIssue(issue: IssueItem, pushBack: Boolean = true) {
        releaseKeepScreenAwake()
        if (pushBack) {
            val last = backStack.lastOrNull()
            if (last !is NavEntry.IssueDetail || last.issue.url != issue.url) {
                backStack.addLast(NavEntry.IssueDetail(issue))
            }
        }
        currentScreen = Screen.READER
        binding.tvHeaderTitle.text = issue.title
        updateNavTint()
        binding.progressBar.visibility = View.VISIBLE

        lifecycleScope.launch {
            try {
                val articles = AlkawsarApi.fetchIssueArticles(issue.url)
                val c = themeColors()
                val recycler = RecyclerView(this@MainActivity).apply {
                    layoutManager = LinearLayoutManager(this@MainActivity)
                    setBackgroundColor(c.canvas)
                    setPadding(0, dp(8), 0, dp(16))
                    clipToPadding = false
                    adapter = object : RecyclerView.Adapter<RecyclerView.ViewHolder>() {
                        override fun onCreateViewHolder(parent: ViewGroup, viewType: Int): RecyclerView.ViewHolder {
                            val v = LayoutInflater.from(parent.context).inflate(R.layout.item_article, parent, false)
                            return object : RecyclerView.ViewHolder(v) {}
                        }
                        override fun onBindViewHolder(holder: RecyclerView.ViewHolder, position: Int) {
                            val art = articles[position]
                            holder.itemView.setBackgroundColor(c.surface)
                            val tvTitle = holder.itemView.findViewById<TextView>(R.id.tvArticleTitle)
                            val tvExcerpt = holder.itemView.findViewById<TextView>(R.id.tvArticleExcerpt)
                            tvTitle.text = art.title
                            tvTitle.typeface = hindBold ?: Typeface.DEFAULT_BOLD
                            tvTitle.setTextColor(c.accent)
                            if (!art.excerpt.isNullOrBlank()) {
                                tvExcerpt.visibility = View.VISIBLE
                                tvExcerpt.text = art.excerpt
                                tvExcerpt.typeface = hindRegular
                                tvExcerpt.setTextColor(c.muted)
                            }
                            holder.itemView.setOnClickListener { openArticle(art.url, art.title) }
                        }
                        override fun getItemCount() = articles.size
                    }
                }
                binding.contentContainer.removeAllViews()
                binding.contentContainer.addView(recycler)
            } catch (_: Exception) {
                Toast.makeText(this@MainActivity, "Failed to load issue", Toast.LENGTH_SHORT).show()
            } finally {
                binding.progressBar.visibility = View.GONE
            }
        }
    }

    @SuppressLint("SetJavaScriptEnabled")
    private fun openArticle(url: String, title: String, newTab: Boolean = false, pushBack: Boolean = true) {
        if (pushBack) {
            val last = backStack.lastOrNull()
            if (last !is NavEntry.Article || last.url != url) {
                backStack.addLast(NavEntry.Article(url, title))
            }
        }
        currentScreen = Screen.READER
        binding.tvHeaderTitle.text = title
        updateNavTint()

        val tab = if (newTab || tabs.isEmpty()) {
            val t = ReaderTab(id = UUID.randomUUID().toString(), url = url, title = title)
            tabs.add(t)
            activeTabIndex = tabs.lastIndex
            updateTabBadge()
            t
        } else {
            val existing = tabs[activeTabIndex]
            val t = ReaderTab(id = existing.id, url = url, title = title)
            tabs[activeTabIndex] = t
            t
        }

        val cached = tab.articleData
        if (cached != null) {
            renderArticle(cached)
            return
        }

        binding.progressBar.visibility = View.VISIBLE
        lifecycleScope.launch {
            try {
                val article = AlkawsarApi.fetchArticle(url)
                tab.title = article.title
                tab.articleData = article
                if (tabs.getOrNull(activeTabIndex)?.id == tab.id && currentScreen == Screen.READER) {
                    binding.tvHeaderTitle.text = article.title
                    renderArticle(article)
                }
            } catch (_: Exception) {
                Toast.makeText(this@MainActivity, "Failed to load article", Toast.LENGTH_SHORT).show()
            } finally {
                binding.progressBar.visibility = View.GONE
            }
        }
    }

    @SuppressLint("SetJavaScriptEnabled")
    private fun renderArticle(article: ArticleData) {
        val html = ArticleHtmlBuilder.build(article, currentTheme, sansFontEnabled)
        val webView = articleWebView ?: WebView(this).apply {
            settings.javaScriptEnabled = false
            settings.cacheMode = WebSettings.LOAD_DEFAULT
            articleWebView = this
        }
        (webView.parent as? ViewGroup)?.removeView(webView)
        webView.scrollTo(0, 0)
        webView.loadDataWithBaseURL(AlkawsarApi.BASE_ORIGIN, html, "text/html", "UTF-8", null)
        binding.contentContainer.removeAllViews()
        binding.contentContainer.addView(webView)
        keepScreenAwakeForReading()
    }

    override fun onDestroy() {
        releaseKeepScreenAwake()
        articleWebView?.destroy()
        articleWebView = null
        super.onDestroy()
    }

    private fun showStyleDialog() {
        val labels = arrayOf("Paper", "Sepia", "Hind Siliguri (Sans)")
        val checked = booleanArrayOf(
            currentTheme == ArticleHtmlBuilder.THEME_PAPER,
            currentTheme == ArticleHtmlBuilder.THEME_SEPIA,
            sansFontEnabled
        )
        var selectedTheme = currentTheme
        var selectedSans = sansFontEnabled

        MaterialAlertDialogBuilder(this)
            .setTitle(R.string.reader_style)
            .setMultiChoiceItems(labels, checked) { dialog, which, isChecked ->
                val listView = (dialog as? androidx.appcompat.app.AlertDialog)?.listView
                when (which) {
                    0 -> if (isChecked) {
                        selectedTheme = ArticleHtmlBuilder.THEME_PAPER
                        listView?.setItemChecked(1, false)
                    }
                    1 -> if (isChecked) {
                        selectedTheme = ArticleHtmlBuilder.THEME_SEPIA
                        listView?.setItemChecked(0, false)
                    }
                    2 -> selectedSans = isChecked
                }
            }
            .setPositiveButton(R.string.save) { _, _ ->
                currentTheme = selectedTheme
                sansFontEnabled = selectedSans
                getSharedPreferences(PREFS_NAME, MODE_PRIVATE).edit()
                    .putString(KEY_THEME, currentTheme)
                    .putBoolean(KEY_SANS, sansFontEnabled)
                    .apply()
                applyThemeChrome()
                when (currentScreen) {
                    Screen.HOME -> cachedHome?.let { renderHome(it) }
                    Screen.ISSUES -> cachedIssues?.let { renderAllIssues(it) }
                    Screen.READER -> tabs.getOrNull(activeTabIndex)?.articleData?.let { renderArticle(it) }
                }
            }
            .setNegativeButton(R.string.cancel, null)
            .show()
    }

    private fun showAddBookmarkDialog(defaultTitle: String? = null, targetUrl: String? = null) {
        val tab = tabs.getOrNull(activeTabIndex)
        val url = targetUrl ?: tab?.url ?: return
        val title = defaultTitle ?: tab?.title ?: "Alkawsar"
        val input = EditText(this).apply {
            hint = getString(R.string.bookmark_name_hint)
            setText(title.take(60))
            selectAll()
            setSingleLine()
            val pad = dp(16)
            setPadding(pad, pad, pad, pad)
        }
        val box = FrameLayout(this).apply {
            setPadding(dp(20), dp(8), dp(20), 0)
            addView(input)
        }
        MaterialAlertDialogBuilder(this)
            .setTitle(R.string.add_bookmark)
            .setView(box)
            .setPositiveButton(R.string.save) { _, _ ->
                val name = input.text.toString().trim().ifEmpty { title }
                bookmarkStore.add(name, url)
                Toast.makeText(this, R.string.bookmark_saved, Toast.LENGTH_SHORT).show()
            }
            .setNegativeButton(R.string.cancel, null)
            .show()
    }

    private fun showBookmarksSheet() {
        val dialog = BottomSheetDialog(this)
        val root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(0, dp(16), 0, dp(16))
        }
        root.addView(TextView(this).apply {
            text = getString(R.string.bookmarks)
            textSize = 17f
            typeface = Typeface.DEFAULT_BOLD
            setPadding(dp(16), 0, dp(16), dp(8))
        })
        val list = bookmarkStore.getAll().toMutableList()
        if (list.isEmpty()) {
            root.addView(TextView(this).apply {
                text = getString(R.string.no_bookmarks)
                setPadding(dp(20), dp(20), dp(20), dp(20))
            })
        } else {
            val rv = RecyclerView(this).apply {
                layoutManager = LinearLayoutManager(this@MainActivity)
                addItemDecoration(DividerItemDecoration(this@MainActivity, DividerItemDecoration.VERTICAL))
            }
            lateinit var adapter: RecyclerView.Adapter<RecyclerView.ViewHolder>
            adapter = object : RecyclerView.Adapter<RecyclerView.ViewHolder>() {
                override fun onCreateViewHolder(parent: ViewGroup, viewType: Int): RecyclerView.ViewHolder {
                    val v = LayoutInflater.from(parent.context).inflate(R.layout.item_bookmark, parent, false)
                    return object : RecyclerView.ViewHolder(v) {}
                }
                override fun onBindViewHolder(holder: RecyclerView.ViewHolder, position: Int) {
                    val b = list[position]
                    holder.itemView.findViewById<TextView>(R.id.tvBookmarkName).text = b.name
                    holder.itemView.findViewById<TextView>(R.id.tvBookmarkUrl).text = b.url
                    holder.itemView.setOnClickListener {
                        openArticle(b.url, b.name, newTab = true)
                        dialog.dismiss()
                    }
                    holder.itemView.findViewById<ImageButton>(R.id.btnDeleteBookmark).setOnClickListener {
                        bookmarkStore.remove(b.id)
                        val idx = list.indexOfFirst { it.id == b.id }
                        if (idx >= 0) {
                            list.removeAt(idx)
                            adapter.notifyItemRemoved(idx)
                        }
                        if (list.isEmpty()) dialog.dismiss()
                    }
                }
                override fun getItemCount() = list.size
            }
            rv.adapter = adapter
            root.addView(rv)
        }
        dialog.setContentView(root)
        dialog.show()
    }

    private fun showTabsSheet() {
        val dialog = BottomSheetDialog(this)
        val root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(0, dp(16), 0, dp(16))
        }
        val header = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setPadding(dp(16), 0, dp(16), dp(8))
        }
        header.addView(TextView(this).apply {
            text = getString(R.string.tabs)
            textSize = 17f
            typeface = Typeface.DEFAULT_BOLD
            layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f)
        })
        header.addView(ImageButton(this).apply {
            setImageResource(R.drawable.ic_add)
            background = null
            setOnClickListener {
                tabs.add(ReaderTab(UUID.randomUUID().toString(), AlkawsarApi.HOME_URL, "Home"))
                activeTabIndex = tabs.lastIndex
                updateTabBadge()
                showHome()
                dialog.dismiss()
            }
        })
        root.addView(header)

        val rv = RecyclerView(this).apply {
            layoutManager = LinearLayoutManager(this@MainActivity)
            addItemDecoration(DividerItemDecoration(this@MainActivity, DividerItemDecoration.VERTICAL))
        }
        lateinit var adapter: RecyclerView.Adapter<RecyclerView.ViewHolder>
        adapter = object : RecyclerView.Adapter<RecyclerView.ViewHolder>() {
            override fun onCreateViewHolder(parent: ViewGroup, viewType: Int): RecyclerView.ViewHolder {
                val v = LayoutInflater.from(parent.context).inflate(R.layout.item_tab, parent, false)
                return object : RecyclerView.ViewHolder(v) {}
            }
            override fun onBindViewHolder(holder: RecyclerView.ViewHolder, position: Int) {
                val tab = tabs[position]
                val tvTitle = holder.itemView.findViewById<TextView>(R.id.tvTabTitle)
                val tvUrl = holder.itemView.findViewById<TextView>(R.id.tvTabUrl)
                tvTitle.text = if (position == activeTabIndex) "• ${tab.title}" else tab.title
                tvUrl.text = tab.url
                holder.itemView.setOnClickListener {
                    activeTabIndex = position
                    if (tab.url == AlkawsarApi.HOME_URL) showHome() else openArticle(tab.url, tab.title)
                    dialog.dismiss()
                }
                holder.itemView.findViewById<ImageButton>(R.id.btnCloseTab).setOnClickListener {
                    tabs.removeAt(position)
                    if (tabs.isEmpty()) {
                        tabs.add(ReaderTab(UUID.randomUUID().toString(), AlkawsarApi.HOME_URL, "Home"))
                        activeTabIndex = 0
                        showHome()
                    } else {
                        activeTabIndex = activeTabIndex.coerceAtMost(tabs.lastIndex)
                    }
                    updateTabBadge()
                    adapter.notifyDataSetChanged()
                }
            }
            override fun getItemCount() = tabs.size
        }
        rv.adapter = adapter
        root.addView(rv)
        dialog.setContentView(root)
        dialog.show()
    }

    private fun dp(value: Int): Int = (value * resources.displayMetrics.density).toInt()

    private class IssueAdapter(
        private val items: List<IssueItem>,
        private val horizontal: Boolean,
        private val accentColor: Int,
        private val titleFont: Typeface?,
        private val onClick: (IssueItem) -> Unit
    ) : RecyclerView.Adapter<IssueAdapter.VH>() {

        class VH(v: View) : RecyclerView.ViewHolder(v) {
            val container: View = v.findViewById(R.id.cardIssueContainer)
            val cover: ImageView = v.findViewById(R.id.ivIssueCover)
            val fallback: View = v.findViewById(R.id.layoutIssueFallback)
            val title: TextView = v.findViewById(R.id.tvIssueTitle)
        }

        override fun onCreateViewHolder(parent: ViewGroup, viewType: Int): VH {
            val v = LayoutInflater.from(parent.context).inflate(R.layout.item_issue_card, parent, false)
            if (horizontal) {
                val w = (132 * parent.context.resources.displayMetrics.density).toInt()
                v.layoutParams = ViewGroup.LayoutParams(w, ViewGroup.LayoutParams.WRAP_CONTENT)
            }
            return VH(v)
        }

        override fun onBindViewHolder(holder: VH, position: Int) {
            val item = items[position]
            holder.container.setBackgroundColor(accentColor)
            holder.title.text = item.title
            if (titleFont != null) holder.title.typeface = titleFont
            holder.title.setTextColor(Color.parseColor("#FAF7F0"))

            if (!item.coverUrl.isNullOrBlank()) {
                holder.cover.visibility = View.VISIBLE
                holder.fallback.visibility = View.GONE
                holder.cover.load(item.coverUrl) {
                    crossfade(true)
                    listener(
                        onError = { _, _ ->
                            holder.cover.visibility = View.GONE
                            holder.fallback.visibility = View.VISIBLE
                        }
                    )
                }
            } else {
                holder.cover.visibility = View.GONE
                holder.fallback.visibility = View.VISIBLE
            }
            holder.itemView.setOnClickListener { onClick(item) }
        }

        override fun getItemCount() = items.size
    }

    companion object {
        private const val PREFS_NAME = "alkawsar_reader_prefs"
        private const val KEY_THEME = "reader_theme"
        private const val KEY_SANS = "sans_font_enabled"
        private const val TEN_MINUTES_MS = 10 * 60 * 1000L
    }
}

package com.alkawsar.reader

import android.annotation.SuppressLint
import android.graphics.Bitmap
import android.os.Bundle
import android.view.LayoutInflater
import android.view.View
import android.view.ViewGroup
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.EditText
import android.widget.FrameLayout
import android.widget.ImageButton
import android.widget.LinearLayout
import android.widget.TextView
import android.widget.Toast
import androidx.activity.OnBackPressedCallback
import androidx.appcompat.app.AppCompatActivity
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import androidx.recyclerview.widget.DividerItemDecoration
import androidx.recyclerview.widget.LinearLayoutManager
import androidx.recyclerview.widget.RecyclerView
import com.alkawsar.reader.databinding.ActivityMainBinding
import com.google.android.material.bottomsheet.BottomSheetDialog
import com.google.android.material.dialog.MaterialAlertDialogBuilder

class MainActivity : AppCompatActivity() {

    private lateinit var binding: ActivityMainBinding
    private lateinit var bookmarkStore: BookmarkStore

    private val tabs = mutableListOf<BrowserTab>()
    private var currentTabIndex = -1
    private var isFullscreen = false
    private var readerTheme = ReadingModeJs.THEME_LIGHT
    private var sansFontEnabled = true

    data class BrowserTab(
        val webView: WebView,
        var title: String = "Alkawsar",
        var url: String = HOME_URL,
        var readingMode: Boolean = true
    )

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        binding = ActivityMainBinding.inflate(layoutInflater)
        setContentView(binding.root)

        bookmarkStore = BookmarkStore(this)

        val prefs = getSharedPreferences(PREFS_READER, MODE_PRIVATE)
        readerTheme = prefs.getString(KEY_THEME, ReadingModeJs.THEME_LIGHT) ?: ReadingModeJs.THEME_LIGHT
        sansFontEnabled = prefs.getBoolean(KEY_SANS, true)

        setupToolbar()
        setupBackNavigation()

        createTab(HOME_URL, switchTo = true)
    }

    private fun setupToolbar() {
        binding.btnBack.setOnClickListener {
            val webView = currentTab()?.webView
            if (webView != null && webView.canGoBack()) {
                webView.goBack()
            }
        }

        binding.btnReadingMode.setOnClickListener {
            val tab = currentTab() ?: return@setOnClickListener
            tab.readingMode = !tab.readingMode
            applyReadingMode(tab)
            updateReadingModeTint()
        }

        binding.btnStyle.setOnClickListener {
            showStyleDialog()
        }

        binding.btnAddBookmark.setOnClickListener {
            showAddBookmarkDialog()
        }

        binding.btnBookmarks.setOnClickListener {
            showBookmarksSheet()
        }

        binding.btnTabs.setOnClickListener {
            showTabsSheet()
        }

        binding.btnFullscreen.setOnClickListener {
            setFullscreen(true)
        }

        binding.btnRecentIssues.setOnClickListener {
            currentTab()?.webView?.loadUrl(HOME_URL)
        }

        binding.btnAllIssues.setOnClickListener {
            currentTab()?.webView?.loadUrl(ISSUES_URL)
        }
    }

    private fun setupBackNavigation() {
        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                if (isFullscreen) {
                    setFullscreen(false)
                    return
                }
                val webView = currentTab()?.webView
                if (webView != null && webView.canGoBack()) {
                    webView.goBack()
                } else {
                    isEnabled = false
                    onBackPressedDispatcher.onBackPressed()
                }
            }
        })
    }

    @SuppressLint("SetJavaScriptEnabled")
    private fun createTab(url: String, switchTo: Boolean) {
        val webView = WebView(this).apply {
            layoutParams = FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT,
                FrameLayout.LayoutParams.MATCH_PARENT
            )
            settings.apply {
                javaScriptEnabled = true
                domStorageEnabled = true
                databaseEnabled = true
                loadWithOverviewMode = true
                useWideViewPort = true
                builtInZoomControls = true
                displayZoomControls = false
                cacheMode = WebSettings.LOAD_DEFAULT
                mixedContentMode = WebSettings.MIXED_CONTENT_COMPATIBILITY_MODE
            }
        }

        val tab = BrowserTab(webView = webView, url = url)

        webView.webViewClient = object : WebViewClient() {
            override fun shouldOverrideUrlLoading(
                view: WebView,
                request: WebResourceRequest
            ): Boolean {
                return false
            }

            override fun onPageStarted(view: WebView, url: String, favicon: Bitmap?) {
                tab.url = url
                if (currentTab() == tab) {
                    binding.progressBar.visibility = View.VISIBLE
                }
            }

            override fun onPageFinished(view: WebView, url: String) {
                tab.url = url
                tab.title = view.title?.takeIf { it.isNotBlank() } ?: "Alkawsar"
                if (tab.readingMode) {
                    applyReadingMode(tab)
                }
                if (currentTab() == tab) {
                    binding.progressBar.visibility = View.GONE
                    updateIssuesBarVisibility(url)
                }
            }
        }

        webView.webChromeClient = object : WebChromeClient() {
            override fun onProgressChanged(view: WebView, newProgress: Int) {
                if (currentTab() == tab) {
                    binding.progressBar.progress = newProgress
                    binding.progressBar.visibility = if (newProgress in 1..99) View.VISIBLE else View.GONE
                }
            }

            override fun onReceivedTitle(view: WebView, title: String?) {
                if (!title.isNullOrBlank()) {
                    tab.title = title
                }
            }
        }

        tabs.add(tab)
        webView.loadUrl(url)

        if (switchTo) {
            switchToTab(tabs.lastIndex)
        } else {
            updateTabCount()
        }
    }

    private fun switchToTab(index: Int) {
        if (index !in tabs.indices) return
        currentTabIndex = index
        binding.webViewContainer.removeAllViews()
        binding.webViewContainer.addView(tabs[index].webView)
        updateTabCount()
        updateReadingModeTint()
        updateIssuesBarVisibility(tabs[index].url)
    }

    private fun closeTab(index: Int) {
        if (index !in tabs.indices) return
        val removed = tabs.removeAt(index)
        removed.webView.stopLoading()
        removed.webView.destroy()

        if (tabs.isEmpty()) {
            createTab(HOME_URL, switchTo = true)
            return
        }

        val nextIndex = when {
            index < currentTabIndex -> currentTabIndex - 1
            index == currentTabIndex -> index.coerceAtMost(tabs.lastIndex)
            else -> currentTabIndex
        }
        switchToTab(nextIndex)
    }

    private fun currentTab(): BrowserTab? = tabs.getOrNull(currentTabIndex)

    private fun updateTabCount() {
        binding.tvTabCount.text = tabs.size.toString()
    }

    private fun updateIssuesBarVisibility(url: String) {
        if (isFullscreen) {
            binding.issuesBar.visibility = View.GONE
            return
        }
        val clean = url.trimEnd('/')
        val isHome = clean == HOME_URL.trimEnd('/') || clean == "https://alkawsar.com/bn"
        binding.issuesBar.visibility = if (isHome) View.VISIBLE else View.GONE
    }

    private fun applyReadingMode(tab: BrowserTab) {
        val script = if (tab.readingMode) {
            ReadingModeJs.enableScript(theme = readerTheme, sansFont = sansFontEnabled)
        } else {
            ReadingModeJs.DISABLE_SCRIPT
        }
        tab.webView.evaluateJavascript(script, null)
    }

    private fun showStyleDialog() {
        val labels = arrayOf(
            getString(R.string.theme_light),
            getString(R.string.sepia_mode),
            getString(R.string.theme_dark),
            getString(R.string.sans_font)
        )
        val checked = booleanArrayOf(
            readerTheme == ReadingModeJs.THEME_LIGHT,
            readerTheme == ReadingModeJs.THEME_SEPIA,
            readerTheme == ReadingModeJs.THEME_DARK,
            sansFontEnabled
        )

        var selectedTheme = readerTheme
        var selectedSans = sansFontEnabled

        MaterialAlertDialogBuilder(this)
            .setTitle(R.string.reader_style)
            .setMultiChoiceItems(labels, checked) { dialog, which, isChecked ->
                val listView = (dialog as? androidx.appcompat.app.AlertDialog)?.listView
                when (which) {
                    0 -> if (isChecked) {
                        selectedTheme = ReadingModeJs.THEME_LIGHT
                        listView?.setItemChecked(1, false)
                        listView?.setItemChecked(2, false)
                    }
                    1 -> if (isChecked) {
                        selectedTheme = ReadingModeJs.THEME_SEPIA
                        listView?.setItemChecked(0, false)
                        listView?.setItemChecked(2, false)
                    }
                    2 -> if (isChecked) {
                        selectedTheme = ReadingModeJs.THEME_DARK
                        listView?.setItemChecked(0, false)
                        listView?.setItemChecked(1, false)
                    }
                    3 -> selectedSans = isChecked
                }
            }
            .setPositiveButton(R.string.save) { _, _ ->
                readerTheme = selectedTheme
                sansFontEnabled = selectedSans
                getSharedPreferences(PREFS_READER, MODE_PRIVATE).edit()
                    .putString(KEY_THEME, readerTheme)
                    .putBoolean(KEY_SANS, sansFontEnabled)
                    .apply()
                currentTab()?.let { tab ->
                    tab.readingMode = true
                    applyReadingMode(tab)
                    updateReadingModeTint()
                }
            }
            .setNegativeButton(R.string.cancel, null)
            .show()
    }

    private fun updateReadingModeTint() {
        val active = currentTab()?.readingMode == true
        val colorRes = if (active) R.color.brand_primary else R.color.icon_tint
        binding.btnReadingMode.setColorFilter(getColor(colorRes))
    }

    private fun setFullscreen(enable: Boolean) {
        isFullscreen = enable
        val controller = WindowCompat.getInsetsController(window, window.decorView)
        if (enable) {
            binding.issuesBar.visibility = View.GONE
            binding.bottomBar.visibility = View.GONE
            binding.bottomDivider.visibility = View.GONE
            controller.systemBarsBehavior =
                WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
            controller.hide(WindowInsetsCompat.Type.systemBars())
        } else {
            binding.bottomBar.visibility = View.VISIBLE
            binding.bottomDivider.visibility = View.VISIBLE
            currentTab()?.let { updateIssuesBarVisibility(it.url) }
            controller.show(WindowInsetsCompat.Type.systemBars())
        }
    }

    private fun showAddBookmarkDialog() {
        val tab = currentTab() ?: return
        val input = EditText(this).apply {
            hint = getString(R.string.bookmark_name_hint)
            setText(tab.title.take(60))
            selectAll()
            setSingleLine()
            val pad = (16 * resources.displayMetrics.density).toInt()
            setPadding(pad, pad, pad, pad)
        }

        val container = FrameLayout(this).apply {
            val padH = (20 * resources.displayMetrics.density).toInt()
            setPadding(padH, 8, padH, 0)
            addView(input)
        }

        MaterialAlertDialogBuilder(this)
            .setTitle(R.string.add_bookmark)
            .setView(container)
            .setPositiveButton(R.string.save) { _, _ ->
                val name = input.text.toString().trim().ifEmpty { tab.title }
                bookmarkStore.add(name, tab.url)
                Toast.makeText(this, R.string.bookmark_saved, Toast.LENGTH_SHORT).show()
            }
            .setNegativeButton(R.string.cancel, null)
            .show()
    }

    private fun showBookmarksSheet() {
        val dialog = BottomSheetDialog(this)
        val root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            val pad = (16 * resources.displayMetrics.density).toInt()
            setPadding(0, pad, 0, pad)
        }

        val title = TextView(this).apply {
            text = getString(R.string.bookmarks)
            textSize = 17f
            setTextColor(getColor(R.color.text_primary))
            typeface = android.graphics.Typeface.DEFAULT_BOLD
            val padH = (16 * resources.displayMetrics.density).toInt()
            setPadding(padH, 0, padH, (8 * resources.displayMetrics.density).toInt())
        }
        root.addView(title)

        val bookmarks = bookmarkStore.getAll().toMutableList()
        if (bookmarks.isEmpty()) {
            val empty = TextView(this).apply {
                text = getString(R.string.no_bookmarks)
                textSize = 14f
                setTextColor(getColor(R.color.text_secondary))
                val pad = (24 * resources.displayMetrics.density).toInt()
                setPadding(pad, pad, pad, pad)
            }
            root.addView(empty)
        } else {
            val recycler = RecyclerView(this).apply {
                layoutManager = LinearLayoutManager(this@MainActivity)
                addItemDecoration(DividerItemDecoration(this@MainActivity, DividerItemDecoration.VERTICAL))
            }
            lateinit var adapter: BookmarkAdapter
            adapter = BookmarkAdapter(
                items = bookmarks,
                onClick = { item ->
                    currentTab()?.webView?.loadUrl(item.url)
                    dialog.dismiss()
                },
                onDelete = { item ->
                    bookmarkStore.remove(item.id)
                    val pos = bookmarks.indexOfFirst { it.id == item.id }
                    if (pos >= 0) {
                        bookmarks.removeAt(pos)
                        adapter.notifyItemRemoved(pos)
                    }
                    if (bookmarks.isEmpty()) dialog.dismiss()
                }
            )
            recycler.adapter = adapter
            root.addView(recycler)
        }

        dialog.setContentView(root)
        dialog.show()
    }

    private fun showTabsSheet() {
        val dialog = BottomSheetDialog(this)
        val root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            val pad = (16 * resources.displayMetrics.density).toInt()
            setPadding(0, pad, 0, pad)
        }

        val header = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = android.view.Gravity.CENTER_VERTICAL
            val padH = (16 * resources.displayMetrics.density).toInt()
            setPadding(padH, 0, padH, (8 * resources.displayMetrics.density).toInt())
        }

        val title = TextView(this).apply {
            text = getString(R.string.tabs)
            textSize = 17f
            setTextColor(getColor(R.color.text_primary))
            typeface = android.graphics.Typeface.DEFAULT_BOLD
            layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f)
        }
        val btnNew = ImageButton(this).apply {
            setImageResource(R.drawable.ic_add)
            background = null
            contentDescription = getString(R.string.new_tab)
            setOnClickListener {
                createTab(HOME_URL, switchTo = true)
                dialog.dismiss()
            }
        }
        header.addView(title)
        header.addView(btnNew)
        root.addView(header)

        val recycler = RecyclerView(this).apply {
            layoutManager = LinearLayoutManager(this@MainActivity)
            addItemDecoration(DividerItemDecoration(this@MainActivity, DividerItemDecoration.VERTICAL))
        }

        lateinit var adapter: TabAdapter
        adapter = TabAdapter(
            items = tabs,
            activeIndex = { currentTabIndex },
            onSelect = { index ->
                switchToTab(index)
                dialog.dismiss()
            },
            onClose = { index ->
                closeTab(index)
                adapter.notifyDataSetChanged()
            }
        )
        recycler.adapter = adapter
        root.addView(recycler)

        dialog.setContentView(root)
        dialog.show()
    }

    override fun onDestroy() {
        tabs.forEach { it.webView.destroy() }
        tabs.clear()
        super.onDestroy()
    }

    private class BookmarkAdapter(
        private val items: List<Bookmark>,
        private val onClick: (Bookmark) -> Unit,
        private val onDelete: (Bookmark) -> Unit
    ) : RecyclerView.Adapter<BookmarkAdapter.VH>() {

        class VH(view: View) : RecyclerView.ViewHolder(view) {
            val tvName: TextView = view.findViewById(R.id.tvBookmarkName)
            val tvUrl: TextView = view.findViewById(R.id.tvBookmarkUrl)
            val btnDelete: ImageButton = view.findViewById(R.id.btnDeleteBookmark)
        }

        override fun onCreateViewHolder(parent: ViewGroup, viewType: Int): VH {
            val v = LayoutInflater.from(parent.context)
                .inflate(R.layout.item_bookmark, parent, false)
            return VH(v)
        }

        override fun onBindViewHolder(holder: VH, position: Int) {
            val item = items[position]
            holder.tvName.text = item.name
            holder.tvUrl.text = item.url
            holder.itemView.setOnClickListener { onClick(item) }
            holder.btnDelete.setOnClickListener { onDelete(item) }
        }

        override fun getItemCount(): Int = items.size
    }

    private class TabAdapter(
        private val items: List<BrowserTab>,
        private val activeIndex: () -> Int,
        private val onSelect: (Int) -> Unit,
        private val onClose: (Int) -> Unit
    ) : RecyclerView.Adapter<TabAdapter.VH>() {

        class VH(view: View) : RecyclerView.ViewHolder(view) {
            val tvTitle: TextView = view.findViewById(R.id.tvTabTitle)
            val tvUrl: TextView = view.findViewById(R.id.tvTabUrl)
            val btnClose: ImageButton = view.findViewById(R.id.btnCloseTab)
        }

        override fun onCreateViewHolder(parent: ViewGroup, viewType: Int): VH {
            val v = LayoutInflater.from(parent.context)
                .inflate(R.layout.item_tab, parent, false)
            return VH(v)
        }

        override fun onBindViewHolder(holder: VH, position: Int) {
            val tab = items[position]
            val isActive = position == activeIndex()
            holder.tvTitle.text = if (isActive) "• ${tab.title}" else tab.title
            holder.tvTitle.setTextColor(
                holder.itemView.context.getColor(
                    if (isActive) R.color.brand_primary else R.color.text_primary
                )
            )
            holder.tvUrl.text = tab.url
            holder.itemView.setOnClickListener { onSelect(position) }
            holder.btnClose.setOnClickListener { onClose(position) }
        }

        override fun getItemCount(): Int = items.size
    }

    companion object {
        const val HOME_URL = "https://www.alkawsar.com/bn/"
        const val ISSUES_URL = "https://www.alkawsar.com/bn/issues/"
        private const val PREFS_READER = "alkawsar_reader_prefs"
        private const val KEY_THEME = "reader_theme"
        private const val KEY_SANS = "sans_font_enabled"
    }
}

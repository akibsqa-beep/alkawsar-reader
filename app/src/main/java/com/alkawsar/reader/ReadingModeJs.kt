package com.alkawsar.reader

object ReadingModeJs {

    const val THEME_LIGHT = "light"
    const val THEME_SEPIA = "sepia"
    const val THEME_DARK = "dark"

    fun enableScript(theme: String, sansFont: Boolean): String {
        val (bg, surface, hairline, text, muted, accent) = when (theme) {
            THEME_SEPIA -> Palette(
                bg = "#F2E8D5",
                surface = "#F7EFE0",
                hairline = "#DACBB0",
                text = "#2C2216",
                muted = "#665540",
                accent = "#0E5846"
            )
            THEME_DARK -> Palette(
                bg = "#101413",
                surface = "#171C1B",
                hairline = "#28322F",
                text = "#E8ECEA",
                muted = "#9AA7A2",
                accent = "#42AD8F"
            )
            else -> Palette(
                bg = "#F7F5F0",
                surface = "#FFFFFF",
                hairline = "#E2DDD3",
                text = "#1B1F1E",
                muted = "#58615D",
                accent = "#0B4D3E"
            )
        }

        val fontFamily = if (sansFont) {
            "'Hind Siliguri', system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif"
        } else {
            "'Noto Serif Bengali', Georgia, Cambria, 'Times New Roman', serif"
        }

        return """
            (function() {
                if (!document.getElementById('alkawsar-google-fonts')) {
                    var link = document.createElement('link');
                    link.id = 'alkawsar-google-fonts';
                    link.rel = 'stylesheet';
                    link.href = 'https://fonts.googleapis.com/css2?family=Hind+Siliguri:wght@400;500;600;700&family=Noto+Serif+Bengali:wght@400;500;600;700&display=swap';
                    document.head.appendChild(link);
                }

                var existing = document.getElementById('alkawsar-reading-style');
                if (existing) existing.remove();

                var style = document.createElement('style');
                style.id = 'alkawsar-reading-style';
                style.textContent = `
                    html, body.alkawsar-reading {
                        background: $bg !important;
                        color: $text !important;
                    }
                    body.alkawsar-reading {
                        max-width: 720px !important;
                        margin: 0 auto !important;
                        padding: 18px 16px 64px 16px !important;
                        line-height: 1.85 !important;
                        font-size: 18px !important;
                        font-family: $fontFamily !important;
                    }
                    body.alkawsar-reading header,
                    body.alkawsar-reading nav,
                    body.alkawsar-reading footer,
                    body.alkawsar-reading aside,
                    body.alkawsar-reading .navbar,
                    body.alkawsar-reading .sidebar,
                    body.alkawsar-reading .ad,
                    body.alkawsar-reading .ads,
                    body.alkawsar-reading .share,
                    body.alkawsar-reading .social,
                    body.alkawsar-reading .breadcrumb,
                    body.alkawsar-reading .related,
                    body.alkawsar-reading .comments,
                    body.alkawsar-reading form,
                    body.alkawsar-reading iframe {
                        display: none !important;
                    }
                    body.alkawsar-reading main,
                    body.alkawsar-reading article,
                    body.alkawsar-reading .content,
                    body.alkawsar-reading .container,
                    body.alkawsar-reading .post-content {
                        width: 100% !important;
                        max-width: 100% !important;
                        margin: 0 !important;
                        padding: 0 !important;
                        box-shadow: none !important;
                        border: none !important;
                        background: transparent !important;
                    }
                    body.alkawsar-reading p,
                    body.alkawsar-reading li,
                    body.alkawsar-reading div,
                    body.alkawsar-reading span {
                        font-family: $fontFamily !important;
                        color: $text !important;
                    }
                    body.alkawsar-reading small,
                    body.alkawsar-reading .meta,
                    body.alkawsar-reading .date,
                    body.alkawsar-reading .author {
                        color: $muted !important;
                    }
                    body.alkawsar-reading p,
                    body.alkawsar-reading li {
                        font-size: 18px !important;
                        line-height: 1.9 !important;
                        margin-bottom: 1em !important;
                    }
                    body.alkawsar-reading h1,
                    body.alkawsar-reading h2,
                    body.alkawsar-reading h3,
                    body.alkawsar-reading h4,
                    body.alkawsar-reading h1 a,
                    body.alkawsar-reading h2 a,
                    body.alkawsar-reading h3 a,
                    body.alkawsar-reading h4 a,
                    body.alkawsar-reading .title,
                    body.alkawsar-reading .title a,
                    body.alkawsar-reading .post-title,
                    body.alkawsar-reading .post-title a,
                    body.alkawsar-reading .entry-title,
                    body.alkawsar-reading .entry-title a,
                    body.alkawsar-reading .article-title,
                    body.alkawsar-reading .article-title a {
                        font-family: $fontFamily !important;
                        color: $accent !important;
                        font-weight: 700 !important;
                        line-height: 1.4 !important;
                    }
                    body.alkawsar-reading img {
                        max-width: 100% !important;
                        height: auto !important;
                        border-radius: 8px !important;
                        border: 1px solid $hairline !important;
                        display: block !important;
                        background: $surface !important;
                    }
                    body.alkawsar-reading a {
                        color: $accent !important;
                        text-decoration: none !important;
                    }
                `;
                document.head.appendChild(style);
                document.body.classList.add('alkawsar-reading');
                return 'enabled';
            })();
        """.trimIndent()
    }

    const val DISABLE_SCRIPT = """
        (function() {
            var style = document.getElementById('alkawsar-reading-style');
            if (style) style.remove();
            document.body.classList.remove('alkawsar-reading');
            return 'disabled';
        })();
    """

    private data class Palette(
        val bg: String,
        val surface: String,
        val hairline: String,
        val text: String,
        val muted: String,
        val accent: String
    )
}

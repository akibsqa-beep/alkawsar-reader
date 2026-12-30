package com.alkawsar.reader

object ReadingModeJs {

    const val THEME_LIGHT = "light"
    const val THEME_SEPIA = "sepia"
    const val THEME_DARK = "dark"

    fun enableScript(theme: String, sansFont: Boolean): String {
        val (bg, text, heading, link) = when (theme) {
            THEME_SEPIA -> Quad("#F4ECD8", "#3B2F2F", "#7C3A16", "#8B4513")
            THEME_DARK -> Quad("#121716", "#D8E2E0", "#5EEAD4", "#5EEAD4")
            else -> Quad("#FAF9F6", "#2A3331", "#0B5D56", "#0B5D56")
        }

        val fontFamily = if (sansFont) {
            "'Hind Siliguri', system-ui, -apple-system, Roboto, sans-serif"
        } else {
            "Georgia, 'Noto Serif Bengali', serif"
        }

        val fontLinkTag = if (sansFont) {
            """
            if (!document.getElementById('alkawsar-hind-siliguri')) {
                var link = document.createElement('link');
                link.id = 'alkawsar-hind-siliguri';
                link.rel = 'stylesheet';
                link.href = 'https://fonts.googleapis.com/css2?family=Hind+Siliguri:wght@400;500;600;700&display=swap';
                document.head.appendChild(link);
            }
            """.trimIndent()
        } else {
            ""
        }

        return """
            (function() {
                $fontLinkTag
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
                        padding: 20px 18px 64px 18px !important;
                        line-height: 1.9 !important;
                        font-size: 19px !important;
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
                    body.alkawsar-reading p,
                    body.alkawsar-reading li {
                        font-size: 19px !important;
                        line-height: 1.95 !important;
                        margin-bottom: 1.05em !important;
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
                        color: $heading !important;
                        font-weight: 700 !important;
                        line-height: 1.4 !important;
                    }
                    body.alkawsar-reading img {
                        max-width: 100% !important;
                        height: auto !important;
                        border-radius: 8px !important;
                        display: block !important;
                    }
                    body.alkawsar-reading a {
                        color: $link !important;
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

    private data class Quad(val bg: String, val text: String, val heading: String, val link: String)
}

package com.alkawsar.reader

object ArticleHtmlBuilder {

    const val THEME_PAPER = "paper"
    const val THEME_SEPIA = "sepia"

    fun build(article: ArticleData, theme: String, sansFont: Boolean): String {
        val isSepia = theme == THEME_SEPIA
        val bg = if (isSepia) "#F2E8D5" else "#F7F5F0"
        val text = if (isSepia) "#2C2216" else "#1B1F1E"
        val muted = if (isSepia) "#665540" else "#58615D"
        val accent = if (isSepia) "#0E5846" else "#0B4D3E"
        val hairline = if (isSepia) "#DACBB0" else "#E2DDD3"

        val fontFamily = if (sansFont) {
            "'HindSiliguriLocal', system-ui, -apple-system, sans-serif"
        } else {
            "'Noto Serif Bengali', Georgia, serif"
        }

        val sectionHtml = if (!article.section.isNullOrBlank()) {
            "<p class=\"section\">${article.section}</p>"
        } else ""

        return """
            <!DOCTYPE html>
            <html lang="bn">
            <head>
                <meta charset="utf-8" />
                <meta name="viewport" content="width=device-width, initial-scale=1.0" />
                <style>
                    @font-face {
                        font-family: 'HindSiliguriLocal';
                        src: url('file:///android_asset/fonts/hind_siliguri_regular.ttf') format('truetype');
                        font-weight: 400;
                        font-style: normal;
                    }
                    @font-face {
                        font-family: 'HindSiliguriLocal';
                        src: url('file:///android_asset/fonts/hind_siliguri_bold.ttf') format('truetype');
                        font-weight: 700;
                        font-style: normal;
                    }
                    * { box-sizing: border-box; }
                    html, body {
                        margin: 0;
                        padding: 0;
                        background: $bg;
                        color: $text;
                        font-family: $fontFamily !important;
                        -webkit-font-smoothing: antialiased;
                    }
                    .content, .content * {
                        font-family: $fontFamily !important;
                    }
                    body {
                        padding: 20px 18px 64px 18px;
                        max-width: 720px;
                        margin: 0 auto;
                        font-size: 18px;
                        line-height: 1.9;
                    }
                    .section {
                        font-size: 12px;
                        font-weight: 700;
                        color: $accent;
                        margin: 0 0 6px 0;
                        letter-spacing: 0.2px;
                    }
                    h1.title {
                        font-size: 24px;
                        font-weight: 700;
                        line-height: 1.4;
                        color: $accent;
                        margin: 0 0 18px 0;
                        padding-bottom: 14px;
                        border-bottom: 1px solid $hairline;
                    }
                    h2, h3, h4 {
                        color: $accent;
                        font-weight: 700;
                        line-height: 1.45;
                        margin: 1.4em 0 0.6em 0;
                    }
                    p { margin: 0 0 1.05em 0; }
                    a { color: $accent; text-decoration: none; }
                    img {
                        max-width: 100%;
                        height: auto;
                        border-radius: 10px;
                        display: block;
                        margin: 14px auto;
                    }
                    blockquote {
                        margin: 16px 0;
                        padding: 12px 14px;
                        border-left: 3px solid $accent;
                        background: rgba(11, 77, 62, 0.05);
                        color: $muted;
                        border-radius: 6px;
                    }
                </style>
            </head>
            <body>
                $sectionHtml
                <h1 class="title">${article.title}</h1>
                <div class="content">${article.bodyHtml}</div>
            </body>
            </html>
        """.trimIndent()
    }
}

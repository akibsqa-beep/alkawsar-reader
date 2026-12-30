package com.alkawsar.reader

object ReadingModeJs {

    const val ENABLE_SCRIPT = """
        (function() {
            if (document.getElementById('alkawsar-reading-style')) {
                document.body.classList.add('alkawsar-reading');
                return 'already';
            }

            var style = document.createElement('style');
            style.id = 'alkawsar-reading-style';
            style.textContent = `
                body.alkawsar-reading {
                    background: #FAF9F6 !important;
                    color: #1A1F1E !important;
                    max-width: 720px !important;
                    margin: 0 auto !important;
                    padding: 20px 18px 64px 18px !important;
                    line-height: 1.9 !important;
                    font-size: 19px !important;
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
                body.alkawsar-reading li {
                    font-size: 19px !important;
                    line-height: 1.95 !important;
                    color: #1A1F1E !important;
                    margin-bottom: 1.05em !important;
                }
                body.alkawsar-reading h1,
                body.alkawsar-reading h2,
                body.alkawsar-reading h3 {
                    color: #0F4C46 !important;
                    line-height: 1.4 !important;
                }
                body.alkawsar-reading img {
                    max-width: 100% !important;
                    height: auto !important;
                    border-radius: 6px !important;
                }
                body.alkawsar-reading a {
                    color: #0F766E !important;
                }
            `;
            document.head.appendChild(style);
            document.body.classList.add('alkawsar-reading');
            return 'enabled';
        })();
    """

    const val DISABLE_SCRIPT = """
        (function() {
            var style = document.getElementById('alkawsar-reading-style');
            if (style) style.remove();
            document.body.classList.remove('alkawsar-reading');
            return 'disabled';
        })();
    """
}

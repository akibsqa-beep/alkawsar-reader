package com.alkawsar.reader

object ReadingModeJs {

    /**
     * Hides unwanted clutter from the reference app (Original Web toggle, globe button, Install App CTA)
     * while preserving Home, Recent Issues thumbnails, All Issues, Tabs, Bookmarks, Themes, and Fonts.
     */
    const val CLEANUP_SCRIPT = """
        (function() {
            if (!document.getElementById('alkawsar-cleanup-style')) {
                var style = document.createElement('style');
                style.id = 'alkawsar-cleanup-style';
                style.textContent = `
                    button[aria-label*="reading mode" i],
                    button[title*="reading mode" i],
                    button[aria-label*="Original Web" i],
                    button[title*="Original Web" i],
                    button[aria-label*="Install" i],
                    a[aria-label*="Install" i] {
                        display: none !important;
                    }
                `;
                document.head.appendChild(style);
            }

            document.querySelectorAll('button, a').forEach(function(el) {
                var txt = (el.textContent || '').trim().toLowerCase();
                if (txt === 'original web' || txt === 'original site' || txt === 'install app' || txt === 'install') {
                    el.style.display = 'none';
                }
            });
            return 'cleaned';
        })();
    """
}

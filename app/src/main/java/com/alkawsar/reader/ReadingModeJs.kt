package com.alkawsar.reader

object ReadingModeJs {

    /**
     * Enhances the wrapped reference app (https://al-kawsar-reader.ai.studio/):
     * - Hides Original Web / Original Site / globe toggle / Install App / Night theme
     * - Keeps Paper & Sepia themes only (removes .dark if present)
     * - Makes homepage & article titles stand out in theme accent green
     * - Replaces the top-left app icon with our minimal bluish-green (#0F766E) open-book icon
     * - Persists changes across SPA route transitions via MutationObserver
     */
    const val CLEANUP_SCRIPT = """
        (function() {
            var BOOK_ICON_SVG = "data:image/svg+xml;utf8," + encodeURIComponent(
                '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 108 108">' +
                '<rect width="108" height="108" rx="22" fill="#0F766E"/>' +
                '<g transform="translate(5.4,5.4) scale(0.9)">' +
                '<path fill="#FFFFFF" d="M54,32 C46,27 34,27 26,31 C24.3,31.8 23,33.5 23,35.4 L23,72.5 C23,75.2 25.6,77 28.2,76.1 C36,73.3 45.8,73.4 54,78 Z"/>' +
                '<path fill="#E6FFFA" d="M54,32 C62,27 74,27 82,31 C83.7,31.8 85,33.5 85,35.4 L85,72.5 C85,75.2 82.4,77 79.8,76.1 C72,73.3 62.2,73.4 54,78 Z"/>' +
                '<path fill="#0D9488" d="M52.8,31.5 L55.2,31.5 L55.2,78 L52.8,78 Z"/>' +
                '<path fill="#0F766E" fill-opacity="0.35" d="M31,42 L47,42 L47,44.5 L31,44.5 Z M31,49.5 L47,49.5 L47,52 L31,52 Z M31,57 L43,57 L43,59.5 L31,59.5 Z"/>' +
                '<path fill="#14B8A6" d="M67,29.5 L75,29.5 L75,54 L71,50 L67,54 Z"/>' +
                '</g></svg>'
            );

            if (!document.getElementById('alkawsar-enhance-style')) {
                var style = document.createElement('style');
                style.id = 'alkawsar-enhance-style';
                style.textContent = `
                    /* Hide unwanted clutter */
                    button[aria-label*="reading mode" i],
                    button[title*="reading mode" i],
                    button[aria-label*="Original Web" i],
                    button[title*="Original Web" i],
                    button[aria-label*="Install" i],
                    a[aria-label*="Install" i],
                    button[aria-label*="Night" i],
                    button[title*="Night" i] {
                        display: none !important;
                    }

                    /* Prominent homepage & article titles (Paper theme) */
                    html:not(.sepia) h1,
                    html:not(.sepia) h2,
                    html:not(.sepia) h3,
                    html:not(.sepia) article h2,
                    html:not(.sepia) article h3,
                    html:not(.sepia) .font-serif h1,
                    html:not(.sepia) main a h2,
                    html:not(.sepia) main a h3 {
                        color: #0B4D3E !important;
                    }

                    /* Prominent homepage & article titles (Sepia theme) */
                    html.sepia h1,
                    html.sepia h2,
                    html.sepia h3,
                    html.sepia article h2,
                    html.sepia article h3,
                    html.sepia main a h2,
                    html.sepia main a h3 {
                        color: #0E5846 !important;
                    }
                `;
                document.head.appendChild(style);
            }

            function applyEnhancements() {
                // Force off Night theme if ever enabled
                if (document.documentElement.classList.contains('dark')) {
                    document.documentElement.classList.remove('dark');
                }

                // Hide unwanted text buttons
                document.querySelectorAll('button, a').forEach(function(el) {
                    var txt = (el.textContent || '').trim().toLowerCase();
                    if (
                        txt === 'original web' ||
                        txt === 'original site' ||
                        txt === 'install app' ||
                        txt === 'install' ||
                        txt === 'night'
                    ) {
                        el.style.display = 'none';
                    }
                });

                // Replace top-left header icon with our Alkawsar vector book icon
                var headerImgs = document.querySelectorAll('header img, [role="banner"] img, nav img');
                headerImgs.forEach(function(img) {
                    if (img.getAttribute('data-alkawsar-icon') !== '1') {
                        img.src = BOOK_ICON_SVG;
                        img.style.borderRadius = '8px';
                        img.setAttribute('data-alkawsar-icon', '1');
                    }
                });
            }

            applyEnhancements();

            if (!window.__alkawsarObserver) {
                window.__alkawsarObserver = new MutationObserver(function() {
                    applyEnhancements();
                });
                window.__alkawsarObserver.observe(document.body, {
                    childList: true,
                    subtree: true
                });
            }

            return 'enhanced';
        })();
    """
}

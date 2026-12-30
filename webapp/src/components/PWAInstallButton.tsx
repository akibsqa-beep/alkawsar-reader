import { useState } from 'react';
import { Download, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  compact?: boolean;
  className?: string;
}

export function PWAInstallButton({ compact = false, className = '' }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      await install();
      return;
    }
    setShowGuide(true);
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className={`inline-flex items-center justify-center gap-2 rounded-xl font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
          compact
            ? 'min-h-[40px] px-3 py-1.5 text-xs bg-[var(--accent-soft)] text-[var(--accent)] hover:opacity-90'
            : 'min-h-[44px] w-full px-4 py-2.5 text-sm bg-[var(--accent)] text-[var(--accent-ink)] hover:bg-[var(--accent-hover)]'
        } ${className}`}
        title={isInstallable ? 'Install Android App' : 'How to install on Android / iOS'}
      >
        {isInstallable ? <Download className="h-4 w-4 shrink-0" /> : <Smartphone className="h-4 w-4 shrink-0" />}
        <span>{compact ? 'Install' : 'Install App'}</span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 backdrop-blur-xs sm:items-center p-0 sm:p-4"
          onClick={() => setShowGuide(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Install Al-Kawsar Reader"
        >
          <div
            className="w-full max-w-md rounded-t-3xl sm:rounded-2xl bg-[var(--surface)] text-[var(--ink)] border border-[var(--hairline)] p-6 pb-safe shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mx-auto mb-4 h-1.5 w-10 rounded-full bg-[var(--hairline)] sm:hidden" />
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 className="text-lg font-semibold leading-snug">Install on your phone</h3>
                <p className="mt-1 text-sm text-[var(--ink-muted)]">
                  Keep Al-Kawsar Reader on your home screen for fullscreen offline reading.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-[var(--ink-muted)] hover:bg-[var(--surface-muted)] cursor-pointer"
                aria-label="Close"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {isIOS ? (
              <ol className="mt-4 space-y-2.5 text-sm leading-relaxed text-[var(--ink)] list-decimal list-inside">
                <li>Tap the Share button in Safari&apos;s toolbar.</li>
                <li>Scroll down and select &ldquo;Add to Home Screen&rdquo;.</li>
                <li>Tap &ldquo;Add&rdquo; to launch Al-Kawsar Reader like an app.</li>
              </ol>
            ) : (
              <ol className="mt-4 space-y-2.5 text-sm leading-relaxed text-[var(--ink)] list-decimal list-inside">
                <li>Open this page in Chrome on Android.</li>
                <li>Tap the menu icon (three dots) in the top-right corner.</li>
                <li>Tap &ldquo;Install app&rdquo; or &ldquo;Add to Home screen&rdquo;.</li>
              </ol>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="mt-6 w-full min-h-[44px] rounded-xl bg-[var(--surface-muted)] text-[var(--ink)] text-sm font-medium hover:opacity-90 transition-opacity cursor-pointer"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </>
  );
}

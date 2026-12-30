import { AlignJustify, AlignLeft, Minus, Plus, X } from 'lucide-react';
import type { ReaderPreferences, ReadingTheme } from '../types';

interface ReaderSettingsSheetProps {
  isOpen: boolean;
  onClose: () => void;
  prefs: ReaderPreferences;
  onChange: (next: Partial<ReaderPreferences>) => void;
}

const THEMES: Array<{ id: ReadingTheme; label: string; swatch: string }> = [
  { id: 'paper', label: 'Paper', swatch: '#F7F5F0' },
  { id: 'sepia', label: 'Sepia', swatch: '#F2E8D5' },
];

export function ReaderSettingsSheet({ isOpen, onClose, prefs, onChange }: ReaderSettingsSheetProps) {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 backdrop-blur-xs sm:items-center p-0 sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Reading Mode Settings"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-t-3xl sm:rounded-2xl bg-[var(--surface)] text-[var(--ink)] border border-[var(--hairline)] p-5 sm:p-6 pb-safe shadow-xl"
      >
        <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-[var(--hairline)] sm:hidden" />

        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold">Reading Settings</h2>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[var(--ink-muted)] hover:bg-[var(--surface-muted)] cursor-pointer"
            aria-label="Close"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-4 space-y-5">
          {/* Theme */}
          <div>
            <p className="text-xs font-medium text-[var(--ink-muted)] mb-2">Surface Theme</p>
            <div className="grid grid-cols-2 gap-2">
              {THEMES.map((t) => {
                const active = prefs.theme === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => onChange({ theme: t.id })}
                    className={`min-h-[48px] flex items-center justify-center gap-2 rounded-xl border text-sm font-medium transition-colors cursor-pointer ${
                      active
                        ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                        : 'border-[var(--hairline)] bg-[var(--canvas)] text-[var(--ink)]'
                    }`}
                  >
                    <span
                      className="h-4 w-4 rounded-full border border-black/15 shrink-0"
                      style={{ backgroundColor: t.swatch }}
                    />
                    <span>{t.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Font Family */}
          <div>
            <p className="text-xs font-medium text-[var(--ink-muted)] mb-2">Typeface</p>
            <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-[var(--surface-muted)]">
              <button
                type="button"
                onClick={() => onChange({ fontFamily: 'serif' })}
                className={`min-h-[44px] rounded-lg text-sm font-medium font-serif transition-colors cursor-pointer ${
                  prefs.fontFamily === 'serif'
                    ? 'bg-[var(--surface)] text-[var(--ink)] shadow-xs'
                    : 'text-[var(--ink-muted)]'
                }`}
              >
                Serif (বাংলা সাহিত্য)
              </button>
              <button
                type="button"
                onClick={() => onChange({ fontFamily: 'sans' })}
                className={`min-h-[44px] rounded-lg text-sm font-medium font-sans transition-colors cursor-pointer ${
                  prefs.fontFamily === 'sans'
                    ? 'bg-[var(--surface)] text-[var(--ink)] shadow-xs'
                    : 'text-[var(--ink-muted)]'
                }`}
              >
                Sans (পরিষ্কার)
              </button>
            </div>
          </div>

          {/* Font Size */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <p className="text-xs font-medium text-[var(--ink-muted)]">Text Size</p>
              <span className="text-xs font-medium tabular-nums text-[var(--ink)]">
                {prefs.fontSize}px
              </span>
            </div>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => onChange({ fontSize: Math.max(15, prefs.fontSize - 1) })}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-[var(--surface-muted)] text-[var(--ink)] hover:opacity-90 cursor-pointer"
                aria-label="Decrease text size"
              >
                <Minus className="h-4 w-4" />
              </button>
              <input
                type="range"
                min={15}
                max={26}
                step={1}
                value={prefs.fontSize}
                onChange={(e) => onChange({ fontSize: Number(e.target.value) })}
                className="flex-1 accent-[var(--accent)] cursor-pointer"
                aria-label="Font size"
              />
              <button
                type="button"
                onClick={() => onChange({ fontSize: Math.min(26, prefs.fontSize + 1) })}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-[var(--surface-muted)] text-[var(--ink)] hover:opacity-90 cursor-pointer"
                aria-label="Increase text size"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Line Spacing & Alignment */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <p className="text-xs font-medium text-[var(--ink-muted)] mb-2">Line Spacing</p>
              <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[var(--surface-muted)]">
                {[
                  { val: 1.65, label: 'Tight' },
                  { val: 1.9, label: 'Normal' },
                  { val: 2.15, label: 'Airy' },
                ].map((opt) => (
                  <button
                    key={opt.val}
                    type="button"
                    onClick={() => onChange({ lineHeight: opt.val })}
                    className={`min-h-[40px] rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                      Math.abs(prefs.lineHeight - opt.val) < 0.1
                        ? 'bg-[var(--surface)] text-[var(--ink)] shadow-xs'
                        : 'text-[var(--ink-muted)]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <p className="text-xs font-medium text-[var(--ink-muted)] mb-2">Alignment</p>
              <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[var(--surface-muted)]">
                <button
                  type="button"
                  onClick={() => onChange({ textAlign: 'left' })}
                  className={`min-h-[40px] flex items-center justify-center gap-1.5 rounded-lg text-xs font-medium cursor-pointer ${
                    prefs.textAlign === 'left'
                      ? 'bg-[var(--surface)] text-[var(--ink)] shadow-xs'
                      : 'text-[var(--ink-muted)]'
                  }`}
                >
                  <AlignLeft className="h-3.5 w-3.5" />
                  <span>Left</span>
                </button>
                <button
                  type="button"
                  onClick={() => onChange({ textAlign: 'justify' })}
                  className={`min-h-[40px] flex items-center justify-center gap-1.5 rounded-lg text-xs font-medium cursor-pointer ${
                    prefs.textAlign === 'justify'
                      ? 'bg-[var(--surface)] text-[var(--ink)] shadow-xs'
                      : 'text-[var(--ink-muted)]'
                  }`}
                >
                  <AlignJustify className="h-3.5 w-3.5" />
                  <span>Justify</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

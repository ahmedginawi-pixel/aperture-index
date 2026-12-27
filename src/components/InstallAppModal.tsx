import { Calendar, Download, PlusSquare, Share, Smartphone, X } from 'lucide-react';

interface InstallAppModalProps {
  open: boolean;
  onClose: () => void;
  canPromptNativeInstall: boolean;
  onTriggerNativeInstall: () => void;
}

export function InstallAppModal({
  open,
  onClose,
  canPromptNativeInstall,
  onTriggerNativeInstall,
}: InstallAppModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[1px] overflow-y-auto p-4 flex items-start justify-center"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-md my-10 bg-[var(--surface)] border border-[var(--hairline)] rounded-xl p-5 shadow-xl space-y-4">
        <div className="flex items-start justify-between gap-3 pb-3 border-b border-[var(--hairline)]">
          <div className="flex items-center gap-3">
            <img
              src="/icons/apple-touch-icon-180.png"
              alt="Aperture Index app icon"
              className="w-11 h-11 rounded-xl border border-[var(--hairline)] shrink-0"
            />
            <div>
              <h2 className="text-sm font-semibold text-[var(--ink)]">Install Aperture Index</h2>
              <p className="text-xs text-[var(--ink-muted)]">
                Full-screen mobile app with offline access — never expires
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close install instructions"
            className="p-1 rounded-md text-[var(--ink-muted)] hover:text-[var(--ink)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {canPromptNativeInstall && (
          <div className="p-3.5 rounded-xl border border-[var(--cobalt-border)] bg-[var(--cobalt-bg)] space-y-2.5">
            <div className="text-xs font-semibold text-[var(--ink)]">
              One-tap install available on this device
            </div>
            <button
              type="button"
              onClick={onTriggerNativeInstall}
              className="w-full inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold cursor-pointer"
              style={{
                backgroundColor: 'var(--cobalt)',
                color: 'var(--cobalt-fg)',
              }}
            >
              <Download className="w-4 h-4" />
              Install app now
            </button>
          </div>
        )}

        {/* iPhone Safari Steps */}
        <div className="space-y-2.5">
          <div className="flex items-center gap-2 text-xs font-semibold text-[var(--ink)]">
            <Smartphone className="w-4 h-4 text-[var(--cobalt)]" />
            On iPhone (Safari)
          </div>
          <ol className="space-y-2 text-xs text-[var(--ink-muted)]">
            <li className="flex items-start gap-2.5 p-2.5 rounded-lg bg-[var(--surface-subtle)] border border-[var(--hairline)]">
              <Share className="w-4 h-4 text-[var(--cobalt)] shrink-0 mt-0.5" />
              <span>
                Open this hosted URL in <strong className="text-[var(--ink)]">Safari</strong> and tap the{' '}
                <strong className="text-[var(--ink)]">Share</strong> button at the bottom of the screen.
              </span>
            </li>
            <li className="flex items-start gap-2.5 p-2.5 rounded-lg bg-[var(--surface-subtle)] border border-[var(--hairline)]">
              <PlusSquare className="w-4 h-4 text-[var(--cobalt)] shrink-0 mt-0.5" />
              <span>
                Scroll down and tap <strong className="text-[var(--ink)]">Add to Home Screen</strong>, then tap{' '}
                <strong className="text-[var(--ink)]">Add</strong>.
              </span>
            </li>
            <li className="flex items-start gap-2.5 p-2.5 rounded-lg bg-[var(--surface-subtle)] border border-[var(--hairline)]">
              <Calendar className="w-4 h-4 text-[var(--emerald)] shrink-0 mt-0.5" />
              <span>
                For lock-screen alerts 3 days before closing, mark your competitions and tap{' '}
                <strong className="text-[var(--ink)]">Export all (.ics)</strong> — iPhone opens it directly into{' '}
                <strong className="text-[var(--ink)]">Apple Calendar</strong> with the 3-day alarm preset.
              </span>
            </li>
          </ol>
        </div>

        <div className="pt-2 border-t border-[var(--hairline)] flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-1.5 rounded-lg text-xs font-medium bg-[var(--surface-subtle)] border border-[var(--hairline)] text-[var(--ink)] cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}

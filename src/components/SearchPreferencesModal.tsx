import { Aperture, CalendarRange, Globe2, MapPin, SlidersHorizontal, X } from 'lucide-react';
import { FormEvent, useEffect, useRef, useState } from 'react';
import { Competition } from '../types';
import {
  getPeriodRange,
  isWithinPeriod,
  PERIOD_OPTIONS,
  PeriodOption,
} from '../utils/calendar';
import { matchesRegionQuery, SUGGESTED_REGIONS } from '../utils/regionMatch';

export type RegionScope = 'global' | 'regional';

interface SearchPreferencesModalProps {
  open: boolean;
  isFirstVisit: boolean;
  initialPeriod: PeriodOption;
  initialScope: RegionScope;
  initialRegionInput: string;
  competitions: Competition[];
  onApply: (period: PeriodOption, scope: RegionScope, regionInput: string) => void;
  onClose: () => void;
}

export function SearchPreferencesModal({
  open,
  isFirstVisit,
  initialPeriod,
  initialScope,
  initialRegionInput,
  competitions,
  onApply,
  onClose,
}: SearchPreferencesModalProps) {
  const [period, setPeriod] = useState<PeriodOption>(initialPeriod);
  const [scope, setScope] = useState<RegionScope>(initialScope);
  const [regionInput, setRegionInput] = useState<string>(initialRegionInput);
  const regionInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setPeriod(initialPeriod);
      setScope(initialScope);
      setRegionInput(initialRegionInput);
    }
  }, [open, initialPeriod, initialScope, initialRegionInput]);

  useEffect(() => {
    if (open && scope === 'regional') {
      setTimeout(() => regionInputRef.current?.focus(), 40);
    }
  }, [open, scope]);

  if (!open) return null;

  const range = getPeriodRange(period);
  const matchingComps = competitions.filter((c) => {
    if (!isWithinPeriod(c.closingDate, period)) return false;
    if (scope === 'regional' && regionInput.trim()) {
      return matchesRegionQuery(c, regionInput);
    }
    return true;
  });
  const freeMatchCount = matchingComps.filter((c) => c.tier === 'free').length;

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (scope === 'regional' && !regionInput.trim()) {
      regionInputRef.current?.focus();
      return;
    }
    onApply(period, scope, scope === 'regional' ? regionInput.trim() : '');
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="prefModalTitle"
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-[2px] overflow-y-auto p-4 flex items-start sm:items-center justify-center"
      onClick={(e) => {
        if (!isFirstVisit && e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-lg my-6 bg-[var(--surface)] border border-[var(--hairline)] rounded-2xl p-5 sm:p-6 shadow-2xl space-y-5">
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div
              className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
              style={{ backgroundColor: 'var(--ink)', color: 'var(--surface)' }}
            >
              <Aperture className="w-5 h-5" />
            </div>
            <div>
              <h2 id="prefModalTitle" className="text-base font-semibold text-[var(--ink)]">
                Find photography competitions
              </h2>
              <p className="text-xs text-[var(--ink-muted)]">
                Choose your closing window and region — free contests stay pinned on top.
              </p>
            </div>
          </div>
          {!isFirstVisit && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="p-1.5 rounded-lg text-[var(--ink-muted)] hover:text-[var(--ink)] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Question 1: Period */}
          <div className="p-4 rounded-xl bg-[var(--surface-subtle)] border border-[var(--hairline)] space-y-2.5">
            <label htmlFor="modalPeriodSelect" className="flex items-center gap-2 text-xs font-semibold text-[var(--ink)]">
              <CalendarRange className="w-4 h-4 text-[var(--cobalt)]" />
              <span>1. What period would you like to check from today?</span>
            </label>
            <select
              id="modalPeriodSelect"
              value={period}
              onChange={(e) => setPeriod(e.target.value as PeriodOption)}
              className="w-full px-3 py-2.5 rounded-lg text-sm font-medium bg-[var(--surface)] border border-[var(--hairline)] text-[var(--ink)] cursor-pointer"
            >
              {PERIOD_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label} {opt.value === '3m' ? '(Default)' : ''}
                </option>
              ))}
            </select>
            <div className="text-xs text-[var(--ink-muted)] tabular-nums">
              Window from today: <strong className="text-[var(--ink)]">{range.label}</strong>
            </div>
          </div>

          {/* Question 2: Region */}
          <div className="p-4 rounded-xl bg-[var(--surface-subtle)] border border-[var(--hairline)] space-y-3">
            <label htmlFor="modalScopeSelect" className="flex items-center gap-2 text-xs font-semibold text-[var(--ink)]">
              <Globe2 className="w-4 h-4 text-[var(--cobalt)]" />
              <span>2. Which competition region do you want to explore?</span>
            </label>

            <select
              id="modalScopeSelect"
              value={scope}
              onChange={(e) => setScope(e.target.value as RegionScope)}
              className="w-full px-3 py-2.5 rounded-lg text-sm font-medium bg-[var(--surface)] border border-[var(--hairline)] text-[var(--ink)] cursor-pointer"
            >
              <option value="global">Globally (Default)</option>
              <option value="regional">Regional (Specify a region)</option>
            </select>

            {scope === 'regional' && (
              <div className="space-y-2 pt-1">
                <label htmlFor="modalRegionInput" className="flex items-center gap-1.5 text-xs font-medium text-[var(--ink)]">
                  <MapPin className="w-3.5 h-3.5 text-[var(--cobalt)]" />
                  Enter region, country, or city
                </label>
                <input
                  ref={regionInputRef}
                  id="modalRegionInput"
                  type="text"
                  list="regionSuggestionsList"
                  required
                  value={regionInput}
                  onChange={(e) => setRegionInput(e.target.value)}
                  placeholder="e.g., Europe, Middle East, UK, Italy, USA, Asia, Australia..."
                  className="w-full px-3 py-2.5 rounded-lg text-sm bg-[var(--surface)] border border-[var(--cobalt)] text-[var(--ink)] placeholder:text-[var(--ink-muted)]"
                />
                <datalist id="regionSuggestionsList">
                  {SUGGESTED_REGIONS.map((r) => (
                    <option key={r} value={r} />
                  ))}
                </datalist>

                <div className="flex flex-wrap gap-1.5 pt-0.5">
                  {['Europe', 'Middle East', 'Americas', 'Asia', 'Africa', 'Oceania'].map((chip) => (
                    <button
                      key={chip}
                      type="button"
                      onClick={() => setRegionInput(chip)}
                      className="text-xs px-2.5 py-1 rounded-full bg-[var(--surface)] border border-[var(--hairline)] text-[var(--ink-muted)] hover:text-[var(--ink)] cursor-pointer"
                    >
                      {chip}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Live Match Preview */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="flex items-center gap-2 text-xs text-[var(--ink-muted)] tabular-nums">
              <SlidersHorizontal className="w-3.5 h-3.5 text-[var(--emerald)]" />
              <span>
                <strong className="text-[var(--ink)]">{matchingComps.length}</strong>{' '}
                {matchingComps.length === 1 ? 'competition' : 'competitions'} found
                {freeMatchCount > 0 ? ` (${freeMatchCount} free)` : ''}
              </span>
            </div>

            <div className="flex items-center gap-2">
              {!isFirstVisit && (
                <button
                  type="button"
                  onClick={onClose}
                  className="px-3.5 py-2 rounded-lg text-xs font-medium bg-[var(--surface-subtle)] border border-[var(--hairline)] text-[var(--ink)] cursor-pointer"
                >
                  Cancel
                </button>
              )}
              <button
                type="submit"
                className="px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer"
                style={{
                  backgroundColor: 'var(--cobalt)',
                  color: 'var(--cobalt-fg)',
                }}
              >
                Show competitions
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}

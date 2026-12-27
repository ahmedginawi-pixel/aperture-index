import { X } from 'lucide-react';
import { FormEvent } from 'react';
import { Competition, EntryTier, Region } from '../types';

interface AddCompetitionModalProps {
  open: boolean;
  onClose: () => void;
  onAdd: (comp: Competition, autoRemind: boolean) => void;
}

export function AddCompetitionModal({ open, onClose, onAdd }: AddCompetitionModalProps) {
  if (!open) return null;

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const categories = String(fd.get('categories'))
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    const newComp: Competition = {
      id: `custom-${Date.now()}`,
      custom: true,
      title: String(fd.get('title')).trim(),
      organizer: String(fd.get('organizer')).trim() || 'Independent / Custom',
      location: String(fd.get('location')).trim() || 'Worldwide',
      region: (String(fd.get('region')) as Region) || 'Global',
      tier: (String(fd.get('tier')) as EntryTier) || 'free',
      cost: String(fd.get('cost')).trim(),
      costNotes: 'Added manually in Aperture Index.',
      closingDate: String(fd.get('closingDate')),
      closingTime: 'Check official portal',
      dateStatus: 'Custom entry',
      url: String(fd.get('url')).trim(),
      prizes: String(fd.get('prizes')).trim() || 'See official portal',
      eligibility: 'See official portal',
      genres: ['Fine Art'],
      categories: categories.length ? categories : ['Open Theme'],
      specs: {
        format: String(fd.get('specFormat')).trim() || 'JPEG, sRGB',
        dimensions: String(fd.get('specDimensions')).trim() || 'See official portal',
        limit: String(fd.get('specLimit')).trim() || 'See official portal',
        rules: String(fd.get('specRules')).trim() || 'Verify RAW and AI rules on portal.',
      },
      strictNoAI: Boolean(fd.get('strictNoAI')),
    };

    const autoRemind = Boolean(fd.get('autoRemind'));
    onAdd(newComp, autoRemind);
    onClose();
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[1px] overflow-y-auto p-4 flex items-start justify-center"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-xl my-8 bg-[var(--surface)] border border-[var(--hairline)] rounded-xl p-5 shadow-xl space-y-4">
        <div className="flex items-center justify-between pb-2 border-b border-[var(--hairline)]">
          <h2 className="text-base font-semibold text-[var(--ink)]">Add photography competition</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1 rounded-md text-[var(--ink-muted)] hover:text-[var(--ink)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="space-y-1 block">
              <span className="text-[var(--ink-muted)]">Competition title *</span>
              <input
                name="title"
                required
                placeholder="e.g., Tokyo International Foto Awards"
                className="w-full px-3 py-2 rounded-lg bg-[var(--surface-subtle)] border border-[var(--hairline)] text-[var(--ink)]"
              />
            </label>
            <label className="space-y-1 block">
              <span className="text-[var(--ink-muted)]">Closing date *</span>
              <input
                name="closingDate"
                type="date"
                required
                defaultValue="2027-06-15"
                className="w-full px-3 py-2 rounded-lg bg-[var(--surface-subtle)] border border-[var(--hairline)] text-[var(--ink)]"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <label className="space-y-1 block">
              <span className="text-[var(--ink-muted)]">Entry tier *</span>
              <select
                name="tier"
                className="w-full px-2.5 py-2 rounded-lg bg-[var(--surface-subtle)] border border-[var(--hairline)] text-[var(--ink)]"
              >
                <option value="free">Free to participate</option>
                <option value="freemium">Free 1st image</option>
                <option value="paid">Paid entry</option>
              </select>
            </label>
            <label className="space-y-1 block">
              <span className="text-[var(--ink-muted)]">Cost details *</span>
              <input
                name="cost"
                required
                placeholder="Free or $25 single"
                className="w-full px-3 py-2 rounded-lg bg-[var(--surface-subtle)] border border-[var(--hairline)] text-[var(--ink)]"
              />
            </label>
            <label className="space-y-1 block">
              <span className="text-[var(--ink-muted)]">Region</span>
              <select
                name="region"
                className="w-full px-2.5 py-2 rounded-lg bg-[var(--surface-subtle)] border border-[var(--hairline)] text-[var(--ink)]"
              >
                <option value="Global">Global</option>
                <option value="Europe">Europe</option>
                <option value="Americas">Americas</option>
                <option value="Asia">Asia</option>
                <option value="Middle East">Middle East</option>
                <option value="Oceania">Oceania</option>
              </select>
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="space-y-1 block">
              <span className="text-[var(--ink-muted)]">Organizer / Location</span>
              <input
                name="location"
                placeholder="e.g., Tokyo, Japan"
                className="w-full px-3 py-2 rounded-lg bg-[var(--surface-subtle)] border border-[var(--hairline)] text-[var(--ink)]"
              />
            </label>
            <label className="space-y-1 block">
              <span className="text-[var(--ink-muted)]">Official URL *</span>
              <input
                name="url"
                type="url"
                required
                placeholder="https://..."
                className="w-full px-3 py-2 rounded-lg bg-[var(--surface-subtle)] border border-[var(--hairline)] text-[var(--ink)]"
              />
            </label>
          </div>

          <label className="space-y-1 block">
            <span className="text-[var(--ink-muted)]">Categories (comma separated) *</span>
            <input
              name="categories"
              required
              placeholder="Landscape, Portraiture, Street, Documentary"
              className="w-full px-3 py-2 rounded-lg bg-[var(--surface-subtle)] border border-[var(--hairline)] text-[var(--ink)]"
            />
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="space-y-1 block">
              <span className="text-[var(--ink-muted)]">File format &amp; color space *</span>
              <input
                name="specFormat"
                required
                placeholder="JPEG, sRGB color space"
                className="w-full px-3 py-2 rounded-lg bg-[var(--surface-subtle)] border border-[var(--hairline)] text-[var(--ink)]"
              />
            </label>
            <label className="space-y-1 block">
              <span className="text-[var(--ink-muted)]">Dimensions &amp; size limit *</span>
              <input
                name="specDimensions"
                required
                placeholder="Min 2,000 px long edge, max 5 MB"
                className="w-full px-3 py-2 rounded-lg bg-[var(--surface-subtle)] border border-[var(--hairline)] text-[var(--ink)]"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="space-y-1 block">
              <span className="text-[var(--ink-muted)]">Entry limit</span>
              <input
                name="specLimit"
                placeholder="Up to 5 single images"
                className="w-full px-3 py-2 rounded-lg bg-[var(--surface-subtle)] border border-[var(--hairline)] text-[var(--ink)]"
              />
            </label>
            <label className="space-y-1 block">
              <span className="text-[var(--ink-muted)]">Editing / RAW rules</span>
              <input
                name="specRules"
                placeholder="No watermarks, RAW verified for finalists"
                className="w-full px-3 py-2 rounded-lg bg-[var(--surface-subtle)] border border-[var(--hairline)] text-[var(--ink)]"
              />
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-4 pt-1">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input name="autoRemind" type="checkbox" defaultChecked className="accent-[var(--cobalt)]" />
              <span className="text-[var(--ink)]">Set 3-day-before reminder automatically</span>
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input name="strictNoAI" type="checkbox" defaultChecked className="accent-[var(--cobalt)]" />
              <span className="text-[var(--ink)]">Strict no-AI policy</span>
            </label>
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-[var(--hairline)]">
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 rounded-lg bg-[var(--surface-subtle)] border border-[var(--hairline)] text-[var(--ink)] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-1.5 rounded-lg font-medium cursor-pointer"
              style={{
                backgroundColor: 'var(--cobalt)',
                color: 'var(--cobalt-fg)',
              }}
            >
              Save competition
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

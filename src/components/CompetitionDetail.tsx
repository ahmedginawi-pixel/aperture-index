import {
  Bell,
  BellOff,
  CalendarPlus,
  Check,
  Copy,
  Download,
  ExternalLink,
  Trash2,
} from 'lucide-react';
import { useState } from 'react';
import { ChecklistState, Competition } from '../types';
import {
  buildGoogleCalendarURL,
  daysFromToday,
  downloadICS,
  formatCountdown,
  formatDateNice,
  formatReminderCountdown,
  getReminderYMD,
} from '../utils/calendar';

interface CompetitionDetailProps {
  competition: Competition | null;
  isReminded: boolean;
  onToggleReminder: (id: string) => void;
  checklist: ChecklistState[string] | undefined;
  onToggleChecklistItem: (
    compId: string,
    key: keyof NonNullable<ChecklistState[string]>
  ) => void;
  onDeleteCustom?: (id: string) => void;
  onNotify: (msg: string) => void;
}

const CHECKLIST_ITEMS: {
  key: keyof NonNullable<ChecklistState[string]>;
  label: string;
}[] = [
  { key: 'selectedPhotos', label: 'Select & sequence final photographs' },
  { key: 'exportedToSpec', label: 'Export sRGB files matching pixel & MB limits' },
  { key: 'metadataCaptions', label: 'Verify EXIF / IPTC metadata & captions' },
  { key: 'rawBackedUp', label: 'Archive original RAW files for jury verification' },
  { key: 'submitted', label: 'Uploaded & confirmed on official portal' },
];

export function CompetitionDetail({
  competition,
  isReminded,
  onToggleReminder,
  checklist,
  onToggleChecklistItem,
  onDeleteCustom,
  onNotify,
}: CompetitionDetailProps) {
  const [copiedUrl, setCopiedUrl] = useState(false);

  if (!competition) {
    return (
      <div className="p-6 text-xs text-[var(--ink-muted)]">
        Select a competition to view full categories, photo submission specs, official URL, cost details, and 3-day-before reminder controls.
      </div>
    );
  }

  const remYMD = getReminderYMD(competition.closingDate);
  const closeDays = daysFromToday(competition.closingDate);
  const remDays = daysFromToday(remYMD);
  const gcalUrl = buildGoogleCalendarURL(competition);

  const tierStyle =
    competition.tier === 'free'
      ? {
          bg: 'var(--emerald-bg)',
          color: 'var(--emerald)',
          border: 'var(--emerald-border)',
          label: 'Free to participate',
        }
      : competition.tier === 'freemium'
        ? {
            bg: 'var(--amber-bg)',
            color: 'var(--amber)',
            border: 'var(--amber-border)',
            label: 'Free first image',
          }
        : {
            bg: 'var(--surface-subtle)',
            color: 'var(--ink-muted)',
            border: 'var(--hairline)',
            label: 'Paid entry',
          };

  const completedCount = CHECKLIST_ITEMS.filter((item) => checklist?.[item.key]).length;

  async function handleCopyUrl() {
    if (!competition) return;
    try {
      await navigator.clipboard.writeText(competition.url);
      setCopiedUrl(true);
      onNotify('Copied official competition URL.');
      setTimeout(() => setCopiedUrl(false), 1800);
    } catch {
      onNotify('Unable to copy URL in this browser.');
    }
  }

  return (
    <div className="p-5 space-y-5">
      {/* Header */}
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span
            className="text-xs font-medium px-2.5 py-0.5 rounded-full border"
            style={{
              backgroundColor: tierStyle.bg,
              color: tierStyle.color,
              borderColor: tierStyle.border,
            }}
          >
            {tierStyle.label}
          </span>
          <span className="text-xs text-[var(--ink-muted)] tabular-nums">
            {competition.dateStatus}
          </span>
        </div>
        <h2 className="text-lg font-semibold text-[var(--ink)] leading-snug">
          {competition.title}
        </h2>
        <p className="text-xs text-[var(--ink-muted)]">
          {competition.organizer} — {competition.location}
        </p>
      </div>

      {/* 3-Day-Before Reminder Card */}
      <div
        className="rounded-xl p-4 space-y-3 border"
        style={{
          backgroundColor: isReminded ? 'var(--cobalt-bg)' : 'var(--surface-subtle)',
          borderColor: isReminded ? 'var(--cobalt-border)' : 'var(--hairline)',
        }}
      >
        <div className="flex flex-wrap items-start justify-between gap-2.5">
          <div className="space-y-1">
            <div className="text-xs font-semibold text-[var(--ink)]">
              {isReminded ? '3-day-before reminder active' : 'Remind me 3 days before closing'}
            </div>
            <div className="text-xs text-[var(--ink-muted)] tabular-nums">
              Closes {formatDateNice(competition.closingDate)} ({competition.closingTime}) —{' '}
              <span className="font-medium text-[var(--ink)]">{formatCountdown(closeDays)}</span>
            </div>
            <div className="text-xs font-semibold text-[var(--cobalt)] tabular-nums">
              Alert date: {formatDateNice(remYMD)} ({formatReminderCountdown(remDays)})
            </div>
          </div>

          <button
            type="button"
            onClick={() => onToggleReminder(competition.id)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer transition-colors"
            style={
              isReminded
                ? {
                    backgroundColor: 'var(--surface)',
                    color: 'var(--cobalt)',
                    border: '1px solid var(--cobalt-border)',
                  }
                : {
                    backgroundColor: 'var(--cobalt)',
                    color: 'var(--cobalt-fg)',
                  }
            }
          >
            {isReminded ? <BellOff className="w-3.5 h-3.5" /> : <Bell className="w-3.5 h-3.5" />}
            {isReminded ? 'Remove reminder' : 'Set reminder'}
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-2.5 border-t border-[var(--hairline)]">
          <button
            type="button"
            onClick={() => {
              downloadICS([competition], `${competition.id}-reminder-3d.ics`);
              onNotify(`Downloaded .ics reminder for ${formatDateNice(remYMD)}.`);
            }}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-[var(--surface)] border border-[var(--hairline)] text-[var(--ink)] hover:border-[var(--hairline-strong)] cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Download .ics alert
          </button>
          <a
            href={gcalUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-[var(--surface)] border border-[var(--hairline)] text-[var(--ink)] hover:border-[var(--hairline-strong)] no-underline"
          >
            <CalendarPlus className="w-3.5 h-3.5" />
            Add to Google Calendar
          </a>
        </div>
      </div>

      {/* Cost & Official URL */}
      <div className="space-y-2.5 text-xs">
        <div className="p-3.5 rounded-lg bg-[var(--surface-subtle)] border border-[var(--hairline)] space-y-1">
          <div className="font-medium text-[var(--ink-muted)]">Entry cost</div>
          <div className="text-sm font-semibold text-[var(--ink)]">{competition.cost}</div>
          <p className="text-[var(--ink-muted)]">{competition.costNotes}</p>
        </div>

        <div className="p-3.5 rounded-lg bg-[var(--surface-subtle)] border border-[var(--hairline)] space-y-2">
          <div className="font-medium text-[var(--ink-muted)]">Official URL</div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <a
              href={competition.url}
              target="_blank"
              rel="noopener noreferrer"
              className="text-[var(--cobalt)] font-medium hover:underline break-all"
            >
              {competition.url}
            </a>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={handleCopyUrl}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-[var(--surface)] border border-[var(--hairline)] text-[var(--ink)] cursor-pointer"
              >
                {copiedUrl ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                {copiedUrl ? 'Copied' : 'Copy'}
              </button>
              <a
                href={competition.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[var(--surface)] border border-[var(--hairline)] text-[var(--ink)] font-medium no-underline"
              >
                Open
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          </div>
        </div>
      </div>

      {/* Categories */}
      <div className="space-y-2">
        <h3 className="text-xs font-semibold text-[var(--ink)]">
          Categories ({competition.categories.length})
        </h3>
        <div className="flex flex-wrap gap-1.5">
          {competition.categories.map((cat) => (
            <span
              key={cat}
              className="text-xs px-2.5 py-1 rounded-md bg-[var(--surface-subtle)] border border-[var(--hairline)] text-[var(--ink)]"
            >
              {cat}
            </span>
          ))}
        </div>
      </div>

      {/* Photo Submission Specifications */}
      <div className="space-y-2">
        <h3 className="text-xs font-semibold text-[var(--ink)]">Photo submission specifications</h3>
        <dl className="rounded-lg bg-[var(--surface-subtle)] border border-[var(--hairline)] divide-y divide-[var(--hairline)] text-xs">
          <div className="p-3 space-y-0.5">
            <dt className="text-[var(--ink-muted)]">File format &amp; color space</dt>
            <dd className="font-medium text-[var(--ink)]">{competition.specs.format}</dd>
          </div>
          <div className="p-3 space-y-0.5">
            <dt className="text-[var(--ink-muted)]">Dimensions &amp; file size</dt>
            <dd className="font-medium text-[var(--ink)]">{competition.specs.dimensions}</dd>
          </div>
          <div className="p-3 space-y-0.5">
            <dt className="text-[var(--ink-muted)]">Entry limit</dt>
            <dd className="font-medium text-[var(--ink)]">{competition.specs.limit}</dd>
          </div>
          <div className="p-3 space-y-0.5">
            <dt className="text-[var(--ink-muted)]">Editing, AI &amp; RAW verification</dt>
            <dd className="text-[var(--ink)]">{competition.specs.rules}</dd>
          </div>
        </dl>
      </div>

      {/* Submission Prep Checklist */}
      <div className="space-y-2">
        <div className="flex items-center justify-between text-xs">
          <h3 className="font-semibold text-[var(--ink)]">Submission prep checklist</h3>
          <span className="text-[var(--ink-muted)] tabular-nums">
            {completedCount}/{CHECKLIST_ITEMS.length} done
          </span>
        </div>
        <div className="rounded-lg bg-[var(--surface-subtle)] border border-[var(--hairline)] p-3 space-y-2">
          {CHECKLIST_ITEMS.map((item) => {
            const checked = Boolean(checklist?.[item.key]);
            return (
              <label
                key={item.key}
                className="flex items-start gap-2.5 text-xs cursor-pointer select-none"
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => onToggleChecklistItem(competition.id, item.key)}
                  className="mt-0.5 accent-[var(--cobalt)] cursor-pointer"
                />
                <span className={checked ? 'line-through text-[var(--ink-muted)]' : 'text-[var(--ink)]'}>
                  {item.label}
                </span>
              </label>
            );
          })}
        </div>
      </div>

      {/* Eligibility & Prizes */}
      <div className="space-y-1.5 text-xs pt-3 border-t border-[var(--hairline)] text-[var(--ink-muted)]">
        <div>
          <span className="font-medium text-[var(--ink)]">Eligibility: </span>
          {competition.eligibility}
        </div>
        <div>
          <span className="font-medium text-[var(--ink)]">Prizes: </span>
          {competition.prizes}
        </div>
        {competition.custom && onDeleteCustom && (
          <div className="pt-2">
            <button
              type="button"
              onClick={() => onDeleteCustom(competition.id)}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--crimson)] hover:underline cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Delete custom competition
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

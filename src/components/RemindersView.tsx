import { Bell, BellRing, CalendarPlus, Copy, Download, ExternalLink, Trash2 } from 'lucide-react';
import { Competition } from '../types';
import {
  buildGoogleCalendarURL,
  daysFromToday,
  downloadICS,
  formatCountdown,
  formatDateNice,
  formatReminderCountdown,
  getReminderYMD,
} from '../utils/calendar';
import { getPlatformLabel, isNativePlatform } from '../utils/nativeNotifications';

interface RemindersViewProps {
  competitions: Competition[];
  remindedIds: Set<string>;
  notificationStatus: 'granted' | 'denied' | 'default' | 'unsupported';
  onRequestNotifications: () => void;
  onSendTestNotification: () => void;
  onRemoveReminder: (id: string) => void;
  onSelectCompetition: (id: string) => void;
  onNotify: (msg: string) => void;
}

export function RemindersView({
  competitions,
  remindedIds,
  notificationStatus,
  onRequestNotifications,
  onSendTestNotification,
  onRemoveReminder,
  onSelectCompetition,
  onNotify,
}: RemindersViewProps) {
  const marked = competitions
    .filter((c) => remindedIds.has(c.id))
    .sort((a, b) => getReminderYMD(a.closingDate).localeCompare(getReminderYMD(b.closingDate)));

  async function handleCopySummary() {
    if (!marked.length) return;
    const lines = marked.map(
      (c) =>
        `- ${c.title} | Remind: ${getReminderYMD(c.closingDate)} (3 days before ${c.closingDate}) | Cost: ${c.cost} | ${c.url}`
    );
    try {
      await navigator.clipboard.writeText(
        `Photography Competition Reminders (3 days before closing):\n${lines.join('\n')}`
      );
      onNotify('Copied reminder summary to clipboard.');
    } catch {
      onNotify('Unable to access clipboard.');
    }
  }

  return (
    <div className="space-y-5">
      {/* Action Header Card */}
      <div className="bg-[var(--surface)] border border-[var(--hairline)] rounded-xl p-5 flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1 max-w-2xl">
          <h2 className="text-base font-semibold text-[var(--ink)]">
            3-day-before closing reminders ({marked.length})
          </h2>
          <p className="text-xs text-[var(--ink-muted)]">
            {isNativePlatform()
              ? `Every marked competition schedules a native ${getPlatformLabel()} lock-screen notification at 9:00 AM, 3 days before closing. You can also export .ics files or sync to Google Calendar.`
              : 'Every marked competition automatically schedules an alert 3 days before its closing date. Export one .ics calendar file to sync all alerts to Apple Calendar, Google Calendar, or Outlook, or enable notifications.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {notificationStatus !== 'unsupported' && (
            notificationStatus === 'granted' ? (
              <button
                type="button"
                onClick={onSendTestNotification}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-[var(--surface-subtle)] border border-[var(--hairline)] text-[var(--ink)] cursor-pointer"
              >
                <BellRing className="w-3.5 h-3.5 text-[var(--emerald)]" />
                {isNativePlatform() ? `${getPlatformLabel()} alerts on (Test 5s)` : 'Alerts on (Test)'}
              </button>
            ) : (
              <button
                type="button"
                onClick={onRequestNotifications}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-[var(--surface-subtle)] border border-[var(--hairline)] text-[var(--ink)] cursor-pointer"
              >
                <Bell className="w-3.5 h-3.5" />
                {isNativePlatform() ? `Enable ${getPlatformLabel()} alerts` : 'Enable alerts'}
              </button>
            )
          )}

          <button
            type="button"
            disabled={marked.length === 0}
            onClick={() => {
              downloadICS(marked, 'photography-competitions-reminders-3d.ics');
              onNotify(`Exported ${marked.length} reminders (.ics) with 3-day-before alerts.`);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
            style={{
              backgroundColor: 'var(--cobalt)',
              color: 'var(--cobalt-fg)',
            }}
          >
            <Download className="w-3.5 h-3.5" />
            Export all (.ics)
          </button>

          <button
            type="button"
            disabled={marked.length === 0}
            onClick={handleCopySummary}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-[var(--surface-subtle)] border border-[var(--hairline)] text-[var(--ink)] cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <Copy className="w-3.5 h-3.5" />
            Copy summary
          </button>
        </div>
      </div>

      {/* Empty State or List */}
      {marked.length === 0 ? (
        <div className="bg-[var(--surface)] border border-[var(--hairline)] rounded-xl p-10 text-center space-y-2">
          <p className="text-sm font-medium text-[var(--ink)]">No competitions marked for reminders yet.</p>
          <p className="text-xs text-[var(--ink-muted)] max-w-md mx-auto">
            Return to the Competitions tab and click <strong>Remind 3d before</strong> on any competition you plan to enter.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {marked.map((c) => {
            const remYMD = getReminderYMD(c.closingDate);
            const remDays = daysFromToday(remYMD);
            const closeDays = daysFromToday(c.closingDate);
            const isDueNow = remDays <= 0 && closeDays >= 0;

            return (
              <div
                key={c.id}
                className="bg-[var(--surface)] border rounded-xl p-4 flex flex-wrap items-center justify-between gap-4"
                style={{
                  borderColor: isDueNow ? 'var(--crimson-border)' : 'var(--hairline)',
                }}
              >
                <div className="space-y-1.5 min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className="text-xs font-medium px-2 py-0.5 rounded-full border"
                      style={
                        c.tier === 'free'
                          ? {
                              backgroundColor: 'var(--emerald-bg)',
                              color: 'var(--emerald)',
                              borderColor: 'var(--emerald-border)',
                            }
                          : c.tier === 'freemium'
                            ? {
                                backgroundColor: 'var(--amber-bg)',
                                color: 'var(--amber)',
                                borderColor: 'var(--amber-border)',
                              }
                            : {
                                backgroundColor: 'var(--surface-subtle)',
                                color: 'var(--ink-muted)',
                                borderColor: 'var(--hairline)',
                              }
                      }
                    >
                      {c.tier === 'free' ? 'Free' : c.tier === 'freemium' ? '1st image free' : 'Paid'}
                    </span>
                    {isDueNow && (
                      <span
                        className="text-xs font-semibold px-2 py-0.5 rounded-full border"
                        style={{
                          backgroundColor: 'var(--crimson-bg)',
                          color: 'var(--crimson)',
                          borderColor: 'var(--crimson-border)',
                        }}
                      >
                        Alert window active
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => onSelectCompetition(c.id)}
                      className="text-sm font-semibold text-[var(--ink)] hover:text-[var(--cobalt)] text-left cursor-pointer"
                    >
                      {c.title}
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs tabular-nums">
                    <span className="font-semibold text-[var(--cobalt)]">
                      Reminder: {formatDateNice(remYMD)} ({formatReminderCountdown(remDays)})
                    </span>
                    <span className="text-[var(--ink-muted)]">
                      Closes: {formatDateNice(c.closingDate)} ({formatCountdown(closeDays)})
                    </span>
                    <span className="text-[var(--ink-muted)]">Cost: {c.cost}</span>
                  </div>

                  <p className="text-xs text-[var(--ink-muted)]">
                    <strong className="text-[var(--ink)] font-medium">Specs:</strong> {c.specs.format} — {c.specs.dimensions}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      downloadICS([c], `${c.id}-reminder-3d.ics`);
                      onNotify(`Downloaded .ics reminder for ${c.title}.`);
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-[var(--surface-subtle)] border border-[var(--hairline)] text-[var(--ink)] cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    .ics
                  </button>
                  <a
                    href={buildGoogleCalendarURL(c)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-[var(--surface-subtle)] border border-[var(--hairline)] text-[var(--ink)] no-underline"
                  >
                    <CalendarPlus className="w-3.5 h-3.5" />
                    Google Cal
                  </a>
                  <a
                    href={c.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-[var(--surface-subtle)] border border-[var(--hairline)] text-[var(--cobalt)] no-underline"
                  >
                    Portal
                    <ExternalLink className="w-3 h-3" />
                  </a>
                  <button
                    type="button"
                    onClick={() => onRemoveReminder(c.id)}
                    aria-label={`Remove reminder for ${c.title}`}
                    className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg text-xs font-medium bg-[var(--surface-subtle)] border border-[var(--hairline)] text-[var(--crimson)] cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

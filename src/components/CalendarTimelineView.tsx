import { Bell, Calendar } from 'lucide-react';
import { Competition } from '../types';
import { formatShortMonthDay, getReminderYMD } from '../utils/calendar';

interface CalendarTimelineViewProps {
  competitions: Competition[];
  remindedIds: Set<string>;
  onSelectCompetition: (id: string) => void;
}

const MONTH_FULL = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

interface TimelineEvent {
  date: string;
  type: 'reminder' | 'closing';
  competition: Competition;
}

export function CalendarTimelineView({
  competitions,
  remindedIds,
  onSelectCompetition,
}: CalendarTimelineViewProps) {
  const events: TimelineEvent[] = [];
  competitions.forEach((c) => {
    events.push({ date: c.closingDate, type: 'closing', competition: c });
    if (remindedIds.has(c.id)) {
      events.push({ date: getReminderYMD(c.closingDate), type: 'reminder', competition: c });
    }
  });

  events.sort((a, b) => a.date.localeCompare(b.date) || (a.type === 'reminder' ? -1 : 1));

  const grouped = new Map<string, TimelineEvent[]>();
  events.forEach((ev) => {
    const key = ev.date.slice(0, 7);
    const list = grouped.get(key) ?? [];
    list.push(ev);
    grouped.set(key, list);
  });

  const sortedMonths = [...grouped.keys()].sort();

  return (
    <div className="space-y-4">
      <div className="bg-[var(--surface)] border border-[var(--hairline)] rounded-xl p-4 flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2 font-medium text-[var(--ink)]">
          <Calendar className="w-4 h-4 text-[var(--cobalt)]" />
          2027 Closing Deadlines &amp; 3-Day Reminder Schedule
        </div>
        <div className="flex flex-wrap items-center gap-4 text-[var(--ink-muted)]">
          <span className="inline-flex items-center gap-1.5">
            <Bell className="w-3.5 h-3.5 text-[var(--cobalt)]" />
            3-day reminder trigger
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full" style={{ backgroundColor: 'var(--emerald)' }} />
            Free closing date
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full" style={{ backgroundColor: 'var(--amber)' }} />
            Freemium closing
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full" style={{ backgroundColor: 'var(--ink-muted)' }} />
            Paid closing
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {sortedMonths.map((ym) => {
          const [yr, mo] = ym.split('-').map(Number);
          const monthLabel = `${MONTH_FULL[mo - 1]} ${yr}`;
          const list = grouped.get(ym) ?? [];

          return (
            <section
              key={ym}
              className="bg-[var(--surface)] border border-[var(--hairline)] rounded-xl p-4 space-y-3"
            >
              <div className="flex items-center justify-between pb-2 border-b border-[var(--hairline)]">
                <h3 className="text-sm font-semibold text-[var(--ink)]">{monthLabel}</h3>
                <span className="text-xs text-[var(--ink-muted)] tabular-nums">
                  {list.length} {list.length === 1 ? 'date' : 'dates'}
                </span>
              </div>

              <div className="space-y-2">
                {list.map((ev, idx) => {
                  const isRem = ev.type === 'reminder';
                  const c = ev.competition;
                  return (
                    <button
                      key={`${ev.type}-${c.id}-${idx}`}
                      type="button"
                      onClick={() => onSelectCompetition(c.id)}
                      className="w-full text-left p-2.5 rounded-lg border transition-colors cursor-pointer flex items-start gap-2.5"
                      style={
                        isRem
                          ? {
                              backgroundColor: 'var(--cobalt-bg)',
                              borderColor: 'var(--cobalt-border)',
                            }
                          : {
                              backgroundColor: 'var(--surface-subtle)',
                              borderColor: 'var(--hairline)',
                            }
                      }
                    >
                      <span
                        className="text-xs font-semibold tabular-nums shrink-0 w-12 pt-0.5"
                        style={{ color: isRem ? 'var(--cobalt)' : 'var(--ink)' }}
                      >
                        {formatShortMonthDay(ev.date)}
                      </span>
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <div className="flex items-center gap-1.5 text-xs font-medium text-[var(--ink)]">
                          {isRem ? (
                            <Bell className="w-3 h-3 shrink-0 text-[var(--cobalt)]" />
                          ) : (
                            <span
                              className="w-2 h-2 rounded-full shrink-0"
                              style={{
                                backgroundColor:
                                  c.tier === 'free'
                                    ? 'var(--emerald)'
                                    : c.tier === 'freemium'
                                      ? 'var(--amber)'
                                      : 'var(--ink-muted)',
                              }}
                            />
                          )}
                          <span className="truncate">{c.title}</span>
                        </div>
                        <div className="text-xs text-[var(--ink-muted)]">
                          {isRem ? '3-day reminder alert' : `Closes — ${c.cost}`}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}

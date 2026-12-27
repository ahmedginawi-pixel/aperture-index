import { Bell } from 'lucide-react';
import { Competition } from '../types';

interface TimelineStripProps {
  competitions: Competition[];
  remindedIds: Set<string>;
  activeMonth: string | null;
  scopeSummary?: string;
  onSelectMonth: (month: string | null) => void;
}

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function TimelineStrip({
  competitions,
  remindedIds,
  activeMonth,
  scopeSummary,
  onSelectMonth,
}: TimelineStripProps) {
  const baseKeys = [
    '2027-01',
    '2027-02',
    '2027-03',
    '2027-04',
    '2027-05',
    '2027-06',
    '2027-07',
    '2027-08',
  ];
  const keySet = new Set(baseKeys);
  competitions.forEach((c) => {
    if (c.closingDate && c.closingDate.length >= 7) {
      keySet.add(c.closingDate.slice(0, 7));
    }
  });
  const months = [...keySet].sort().map((key) => {
    const [yr, mo] = key.split('-').map(Number);
    const label = yr === 2027 ? MONTH_NAMES[mo - 1] : `${MONTH_NAMES[mo - 1]} '${String(yr).slice(2)}`;
    return { key, label };
  });

  const freeCount = competitions.filter((c) => c.tier === 'free').length;
  const freemiumCount = competitions.filter((c) => c.tier === 'freemium').length;
  const paidCount = competitions.filter((c) => c.tier === 'paid').length;

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[var(--ink-muted)]">
          <span className="font-medium text-[var(--ink)] tabular-nums">
            {competitions.length} {competitions.length === 1 ? 'open call' : 'open calls'}
            {scopeSummary ? ` (${scopeSummary})` : ' worldwide'} — {freeCount} free, {freemiumCount} free 1st image, {paidCount} paid
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full" style={{ backgroundColor: 'var(--emerald)' }} />
            Free entry
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full" style={{ backgroundColor: 'var(--amber)' }} />
            1st image free
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full" style={{ backgroundColor: 'var(--ink-muted)' }} />
            Paid
          </span>
        </div>
        {activeMonth && (
          <button
            type="button"
            onClick={() => onSelectMonth(null)}
            className="text-xs font-medium text-[var(--cobalt)] hover:underline cursor-pointer"
          >
            Show all months
          </button>
        )}
      </div>

      <div className="grid grid-cols-4 sm:grid-cols-8 gap-1.5">
        {months.map((m) => {
          const items = competitions.filter((c) => c.closingDate.startsWith(m.key));
          const hasReminded = items.some((c) => remindedIds.has(c.id));
          const isActive = activeMonth === m.key;

          return (
            <button
              key={m.key}
              type="button"
              onClick={() => onSelectMonth(isActive ? null : m.key)}
              className="text-left px-2.5 py-2 rounded-lg border transition-colors cursor-pointer"
              style={{
                backgroundColor: isActive ? 'var(--cobalt-bg)' : 'var(--surface)',
                borderColor: isActive ? 'var(--cobalt)' : 'var(--hairline)',
              }}
            >
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-[var(--ink)]">{m.label}</span>
                <span className="flex items-center gap-1 text-[var(--ink-muted)] tabular-nums">
                  {hasReminded && <Bell className="w-3 h-3 text-[var(--cobalt)]" />}
                  {items.length}
                </span>
              </div>
              <div className="flex flex-wrap gap-1 mt-1.5 min-h-[10px]">
                {items.length > 0 ? (
                  items.map((c) => (
                    <span
                      key={c.id}
                      title={`${c.title} (${c.closingDate})`}
                      className="w-2 h-2 rounded-full inline-block"
                      style={{
                        backgroundColor:
                          c.tier === 'free'
                            ? 'var(--emerald)'
                            : c.tier === 'freemium'
                              ? 'var(--amber)'
                              : 'var(--ink-muted)',
                      }}
                    />
                  ))
                ) : (
                  <span className="text-xs text-[var(--ink-muted)] opacity-50">—</span>
                )}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

import { Competition } from '../types';

export type PeriodOption = '1m' | '3m' | '6m' | '1y';

export const PERIOD_OPTIONS: { value: PeriodOption; label: string; months: number }[] = [
  { value: '1m', label: '1 month', months: 1 },
  { value: '3m', label: '3 months', months: 3 },
  { value: '6m', label: '6 months', months: 6 },
  { value: '1y', label: '1 year', months: 12 },
];

export function getTodayYMD(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getPeriodRange(period: PeriodOption): {
  startYMD: string;
  endYMD: string;
  label: string;
} {
  const now = new Date();
  const startY = now.getFullYear();
  const startM = now.getMonth();
  const startD = now.getDate();

  const option = PERIOD_OPTIONS.find((p) => p.value === period) ?? PERIOD_OPTIONS[1];
  const targetMonthIndex = startM + option.months;
  const targetYear = startY + Math.floor(targetMonthIndex / 12);
  const targetMonth = targetMonthIndex % 12;
  const maxDayInTargetMonth = new Date(Date.UTC(targetYear, targetMonth + 1, 0)).getUTCDate();
  const clampedDay = Math.min(startD, maxDayInTargetMonth);

  const startYMD = `${startY}-${String(startM + 1).padStart(2, '0')}-${String(startD).padStart(2, '0')}`;
  const endYMD = `${targetYear}-${String(targetMonth + 1).padStart(2, '0')}-${String(clampedDay).padStart(2, '0')}`;

  return {
    startYMD,
    endYMD,
    label: `${formatDateNice(startYMD)} – ${formatDateNice(endYMD)}`,
  };
}

export function isWithinPeriod(closingYMD: string, period: PeriodOption): boolean {
  const { startYMD, endYMD } = getPeriodRange(period);
  return closingYMD >= startYMD && closingYMD <= endYMD;
}

export function parseYMD(ymd: string): Date {
  const [y, m, d] = ymd.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

export function getReminderYMD(closingYMD: string): string {
  const dt = parseYMD(closingYMD);
  dt.setUTCDate(dt.getUTCDate() - 3);
  return dt.toISOString().slice(0, 10);
}

export function formatDateNice(ymd: string): string {
  const dt = parseYMD(ymd);
  return dt.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

export function formatShortMonthDay(ymd: string): string {
  const dt = parseYMD(ymd);
  return dt.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  });
}

export function daysFromToday(ymd: string): number {
  const now = new Date();
  const todayUTC = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  const targetUTC = parseYMD(ymd).getTime();
  return Math.round((targetUTC - todayUTC) / 86400000);
}

export function formatCountdown(days: number): string {
  if (days < 0) return 'Closed';
  if (days === 0) return 'Closes today';
  if (days === 1) return '1 day left';
  return `${days} days left`;
}

export function formatReminderCountdown(days: number): string {
  if (days < 0) return 'Alert date passed';
  if (days === 0) return 'Triggers today';
  if (days === 1) return 'Triggers tomorrow';
  return `In ${days} days`;
}

function ymdToICSDate(ymd: string): string {
  return ymd.replace(/-/g, '');
}

function nextDayICSDate(ymd: string): string {
  const dt = parseYMD(ymd);
  dt.setUTCDate(dt.getUTCDate() + 1);
  return dt.toISOString().slice(0, 10).replace(/-/g, '');
}

function escapeICSText(str: string): string {
  return String(str ?? '')
    .replace(/\\/g, '\\\\')
    .replace(/\n/g, '\\n')
    .replace(/,/g, '\\,')
    .replace(/;/g, '\\;');
}

function buildVEventsForComp(c: Competition): string {
  const remYMD = getReminderYMD(c.closingDate);
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
  const desc = [
    `Competition: ${c.title}`,
    `Cost: ${c.cost}`,
    `Closing Date: ${formatDateNice(c.closingDate)} (${c.closingTime || 'Check official portal'})`,
    `URL: ${c.url}`,
    `Categories: ${c.categories.join(', ')}`,
    `Specs: ${c.specs.format}; ${c.specs.dimensions}; ${c.specs.limit}`,
  ].join('\n');

  const evReminder = [
    'BEGIN:VEVENT',
    `UID:${c.id}-rem3d@aperture-index`,
    `DTSTAMP:${stamp}`,
    `DTSTART;VALUE=DATE:${ymdToICSDate(remYMD)}`,
    `DTEND;VALUE=DATE:${nextDayICSDate(remYMD)}`,
    `SUMMARY:${escapeICSText(`3 Days Left: ${c.title}`)}`,
    `DESCRIPTION:${escapeICSText(`Reminder: Closes in 3 days on ${formatDateNice(c.closingDate)}.\n\n${desc}`)}`,
    `URL:${c.url}`,
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    'TRIGGER:PT9H',
    `DESCRIPTION:${escapeICSText(`${c.title} closes in 3 days!`)}`,
    'END:VALARM',
    'END:VEVENT',
  ].join('\r\n');

  const evDeadline = [
    'BEGIN:VEVENT',
    `UID:${c.id}-close@aperture-index`,
    `DTSTAMP:${stamp}`,
    `DTSTART;VALUE=DATE:${ymdToICSDate(c.closingDate)}`,
    `DTEND;VALUE=DATE:${nextDayICSDate(c.closingDate)}`,
    `SUMMARY:${escapeICSText(`Closing Day: ${c.title}`)}`,
    `DESCRIPTION:${escapeICSText(desc)}`,
    `URL:${c.url}`,
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    'TRIGGER:-P3D',
    `DESCRIPTION:${escapeICSText(`3 days before closing: ${c.title}`)}`,
    'END:VALARM',
    'END:VEVENT',
  ].join('\r\n');

  return `${evReminder}\r\n${evDeadline}`;
}

export function downloadICS(comps: Competition[], filename: string): void {
  if (!comps.length) return;
  const body = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Aperture Index Photography Competitions//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    ...comps.map(buildVEventsForComp),
    'END:VCALENDAR',
  ].join('\r\n');

  const blob = new Blob([body], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function buildGoogleCalendarURL(c: Competition): string {
  const remYMD = getReminderYMD(c.closingDate);
  const start = ymdToICSDate(remYMD);
  const end = nextDayICSDate(remYMD);
  const title = `3 Days Left: ${c.title}`;
  const details = [
    `Closes on ${formatDateNice(c.closingDate)} (${c.closingTime || 'check official portal'}).`,
    `Cost: ${c.cost}`,
    `Official URL: ${c.url}`,
    `Submission specs: ${c.specs.format} | ${c.specs.dimensions} | ${c.specs.limit}`,
    `Categories: ${c.categories.join(', ')}`,
  ].join('\n');
  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: title,
    dates: `${start}/${end}`,
    details,
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

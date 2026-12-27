import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import { Competition } from '../types';
import { formatDateNice, getReminderYMD } from './calendar';

export function isNativePlatform(): boolean {
  return Capacitor.isNativePlatform();
}

export function getPlatformLabel(): string {
  const p = Capacitor.getPlatform();
  if (p === 'ios') return 'iOS';
  if (p === 'android') return 'Android';
  return 'Web';
}

/**
 * Deterministic positive 31-bit integer ID for iOS/Android LocalNotifications
 */
export function notificationIdForCompetition(compId: string): number {
  let hash = 2166136261;
  for (let i = 0; i < compId.length; i++) {
    hash ^= compId.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return Math.abs(hash) % 2147483000 || 1001;
}

/**
 * Compute local 9:00 AM Date on the 3-days-before reminder date
 */
function buildReminderLocalDate(closingYMD: string): Date {
  const remYMD = getReminderYMD(closingYMD);
  const [y, m, d] = remYMD.split('-').map(Number);
  return new Date(y, m - 1, d, 9, 0, 0, 0);
}

export async function checkNotificationPermission(): Promise<
  'granted' | 'denied' | 'default' | 'unsupported'
> {
  if (isNativePlatform()) {
    try {
      const status = await LocalNotifications.checkPermissions();
      if (status.display === 'granted') return 'granted';
      if (status.display === 'denied') return 'denied';
      return 'default';
    } catch {
      return 'unsupported';
    }
  }
  if (typeof Notification === 'undefined') return 'unsupported';
  return Notification.permission;
}

export async function requestNotificationPermission(): Promise<
  'granted' | 'denied' | 'default' | 'unsupported'
> {
  if (isNativePlatform()) {
    try {
      const status = await LocalNotifications.requestPermissions();
      if (status.display === 'granted') return 'granted';
      if (status.display === 'denied') return 'denied';
      return 'default';
    } catch {
      return 'unsupported';
    }
  }
  if (typeof Notification === 'undefined') return 'unsupported';
  return await Notification.requestPermission();
}

/**
 * Schedule a native iOS/Android lock-screen notification 3 days before closing (9:00 AM local time).
 */
export async function scheduleCompetitionNotification(c: Competition): Promise<boolean> {
  if (!isNativePlatform()) return false;
  try {
    const perm = await checkNotificationPermission();
    if (perm !== 'granted') {
      const req = await requestNotificationPermission();
      if (req !== 'granted') return false;
    }

    const id = notificationIdForCompetition(c.id);
    const triggerDate = buildReminderLocalDate(c.closingDate);
    const now = new Date();

    // If 9:00 AM on the 3-day-prior date has already passed today (e.g. closing in 1-3 days),
    // schedule an alert 15 seconds from now if not yet closed.
    const [cy, cm, cd] = c.closingDate.split('-').map(Number);
    const closingEnd = new Date(cy, cm - 1, cd, 23, 59, 0, 0);
    if (closingEnd.getTime() <= now.getTime()) return false;

    const scheduleAt =
      triggerDate.getTime() > now.getTime()
        ? triggerDate
        : new Date(now.getTime() + 15_000);

    // Cancel any existing notification for this competition before rescheduling
    await LocalNotifications.cancel({ notifications: [{ id }] }).catch(() => {});

    await LocalNotifications.schedule({
      notifications: [
        {
          id,
          title: `3 Days Left: ${c.title}`,
          body: `Closes ${formatDateNice(c.closingDate)} (${c.cost}). Tap to review submission specs.`,
          schedule: { at: scheduleAt, allowWhileIdle: true },
          sound: 'default',
          extra: { competitionId: c.id, url: c.url },
        },
      ],
    });
    return true;
  } catch {
    return false;
  }
}

export async function cancelCompetitionNotification(compId: string): Promise<void> {
  if (!isNativePlatform()) return;
  try {
    const id = notificationIdForCompetition(compId);
    await LocalNotifications.cancel({ notifications: [{ id }] });
  } catch {}
}

export async function syncAllNativeNotifications(
  competitions: Competition[],
  remindedIds: Set<string>
): Promise<number> {
  if (!isNativePlatform()) return 0;
  const perm = await checkNotificationPermission();
  if (perm !== 'granted') return 0;

  let scheduled = 0;
  for (const c of competitions) {
    if (remindedIds.has(c.id)) {
      const ok = await scheduleCompetitionNotification(c);
      if (ok) scheduled++;
    } else {
      await cancelCompetitionNotification(c.id);
    }
  }
  return scheduled;
}

export async function sendTestNotification(sampleComp: Competition): Promise<boolean> {
  if (isNativePlatform()) {
    try {
      const perm = await checkNotificationPermission();
      if (perm !== 'granted') return false;
      await LocalNotifications.schedule({
        notifications: [
          {
            id: 999999,
            title: `3 Days Left: ${sampleComp.title}`,
            body: `Test iOS alert — closes ${formatDateNice(sampleComp.closingDate)}. Reminder triggers ${formatDateNice(getReminderYMD(sampleComp.closingDate))}.`,
            schedule: { at: new Date(Date.now() + 5000), allowWhileIdle: true },
            sound: 'default',
          },
        ],
      });
      return true;
    } catch {
      return false;
    }
  }

  if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
    new Notification(`3 Days Left: ${sampleComp.title}`, {
      body: `Test alert — closes ${formatDateNice(sampleComp.closingDate)}. Reminder set for ${formatDateNice(getReminderYMD(sampleComp.closingDate))}.`,
    });
    return true;
  }
  return false;
}

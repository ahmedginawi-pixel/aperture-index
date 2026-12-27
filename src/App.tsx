import {
  AlertTriangle,
  Aperture,
  Bell,
  Calendar,
  CalendarRange,
  Check,
  ExternalLink,
  Globe2,
  List,
  MapPin,
  Moon,
  Plus,
  Search,
  SlidersHorizontal,
  Smartphone,
  Sun,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { AddCompetitionModal } from './components/AddCompetitionModal';
import { CalendarTimelineView } from './components/CalendarTimelineView';
import { CompetitionDetail } from './components/CompetitionDetail';
import { InstallAppModal } from './components/InstallAppModal';
import { RemindersView } from './components/RemindersView';
import { RegionScope, SearchPreferencesModal } from './components/SearchPreferencesModal';
import { TimelineStrip } from './components/TimelineStrip';
import { BASE_COMPETITIONS } from './data/competitions';
import { ChecklistState, Competition, EntryTier, Genre } from './types';
import {
  daysFromToday,
  formatCountdown,
  formatDateNice,
  getPeriodRange,
  getReminderYMD,
  isWithinPeriod,
  PERIOD_OPTIONS,
  PeriodOption,
} from './utils/calendar';
import {
  cancelCompetitionNotification,
  checkNotificationPermission,
  getPlatformLabel,
  isNativePlatform,
  requestNotificationPermission,
  scheduleCompetitionNotification,
  sendTestNotification,
  syncAllNativeNotifications,
} from './utils/nativeNotifications';
import { matchesRegionQuery, SUGGESTED_REGIONS } from './utils/regionMatch';

const STORAGE_REMINDERS = 'aperture_index_reminders_v1';
const STORAGE_CUSTOM = 'aperture_index_custom_v1';
const STORAGE_CHECKLIST = 'aperture_index_checklist_v1';
const STORAGE_THEME = 'aperture_index_theme_v1';
const STORAGE_NOTIFIED = 'aperture_index_notified_dates_v1';
const SESSION_PROMPTED = 'aperture_index_session_prompted_v1';

const TIER_ORDER: Record<EntryTier, number> = { free: 0, freemium: 1, paid: 2 };
const TIER_HEADINGS: Record<EntryTier, { title: string; subtitle: string; badge: string }> = {
  free: {
    title: 'Free to participate',
    subtitle: 'Zero entry fee — pinned at the top',
    badge: 'Free',
  },
  freemium: {
    title: 'Free first image',
    subtitle: 'First single submission is free; paid tiers for additional images',
    badge: '1st image free',
  },
  paid: {
    title: 'Paid entry',
    subtitle: 'Standard entry fees apply (many offer youth/student discounts)',
    badge: 'Paid',
  },
};

function loadJSON<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

type AppTab = 'index' | 'reminders' | 'calendar';
type QuickFilter = 'all' | 'free' | 'soon' | 'reminded' | 'no-ai';
type SortMode = 'free-first' | 'deadline' | 'reminded-first';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export function App() {
  const [customComps, setCustomComps] = useState<Competition[]>(() =>
    loadJSON<Competition[]>(STORAGE_CUSTOM, [])
  );
  const [remindedIds, setRemindedIds] = useState<Set<string>>(
    () => new Set(loadJSON<string[]>(STORAGE_REMINDERS, []))
  );
  const [checklists, setChecklists] = useState<ChecklistState>(() =>
    loadJSON<ChecklistState>(STORAGE_CHECKLIST, {})
  );
  const [darkMode, setDarkMode] = useState<boolean>(() =>
    loadJSON<boolean>(STORAGE_THEME, false)
  );

  const [activeTab, setActiveTab] = useState<AppTab>('index');
  const [selectedId, setSelectedId] = useState<string>(BASE_COMPETITIONS[0].id);
  const [mobileDetailOpen, setMobileDetailOpen] = useState(false);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [installModalOpen, setInstallModalOpen] = useState(false);
  const [deferredInstallPrompt, setDeferredInstallPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalledStandalone, setIsInstalledStandalone] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    const nav = window.navigator as Navigator & { standalone?: boolean };
    return (
      isNativePlatform() ||
      window.matchMedia('(display-mode: standalone)').matches ||
      Boolean(nav.standalone)
    );
  });

  // Interactive 2-question criteria (defaults: 3 months from run date, Globally)
  const [period, setPeriod] = useState<PeriodOption>('3m');
  const [regionScope, setRegionScope] = useState<RegionScope>('global');
  const [regionalQuery, setRegionalQuery] = useState<string>('');
  const [prefsModalOpen, setPrefsModalOpen] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem(SESSION_PROMPTED) !== '1';
    } catch {
      return true;
    }
  });
  const [hasConfirmedPrefs, setHasConfirmedPrefs] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem(SESSION_PROMPTED) === '1';
    } catch {
      return false;
    }
  });

  // Secondary Filters
  const [search, setSearch] = useState('');
  const [costFilter, setCostFilter] = useState<'all' | EntryTier>('all');
  const [genreFilter, setGenreFilter] = useState<'all' | Genre>('all');
  const [sortMode, setSortMode] = useState<SortMode>('free-first');
  const [activeMonth, setActiveMonth] = useState<string | null>(null);
  const [quickFilter, setQuickFilter] = useState<QuickFilter>('all');

  const [toast, setToast] = useState<string | null>(null);
  const [notificationStatus, setNotificationStatus] = useState<
    'granted' | 'denied' | 'default' | 'unsupported'
  >('default');

  useEffect(() => {
    checkNotificationPermission().then((status) => {
      setNotificationStatus(status);
    });
  }, []);

  const allCompetitions = useMemo(
    () => [...BASE_COMPETITIONS, ...customComps],
    [customComps]
  );

  // Persist dark mode class & sync iOS PWA status-bar theme-color
  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    const meta = document.getElementById('themeColorMeta');
    if (meta) {
      meta.setAttribute('content', darkMode ? '#161a1f' : '#ffffff');
    }
    try {
      localStorage.setItem(STORAGE_THEME, JSON.stringify(darkMode));
    } catch {}
  }, [darkMode]);

  // Listen for browser PWA install prompt & installed event
  useEffect(() => {
    function onBeforeInstall(e: Event) {
      e.preventDefault();
      setDeferredInstallPrompt(e as BeforeInstallPromptEvent);
    }
    function onAppInstalled() {
      setIsInstalledStandalone(true);
      setDeferredInstallPrompt(null);
      setInstallModalOpen(false);
      notify('Aperture Index installed to your device.');
    }
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onAppInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onAppInstalled);
    };
  }, []);

  async function handleTriggerNativeInstall() {
    if (!deferredInstallPrompt) return;
    await deferredInstallPrompt.prompt();
    const choice = await deferredInstallPrompt.userChoice;
    if (choice.outcome === 'accepted') {
      setDeferredInstallPrompt(null);
      setInstallModalOpen(false);
    }
  }

  // Persist reminders, custom comps, checklists
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_REMINDERS, JSON.stringify([...remindedIds]));
    } catch {}
  }, [remindedIds]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_CUSTOM, JSON.stringify(customComps));
    } catch {}
  }, [customComps]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_CHECKLIST, JSON.stringify(checklists));
    } catch {}
  }, [checklists]);

  // Check for due 3-day reminders & fire browser notification once per day
  const dueReminders = useMemo(() => {
    return allCompetitions.filter((c) => {
      if (!remindedIds.has(c.id)) return false;
      const remDays = daysFromToday(getReminderYMD(c.closingDate));
      const closeDays = daysFromToday(c.closingDate);
      return remDays <= 0 && closeDays >= 0;
    });
  }, [allCompetitions, remindedIds]);

  useEffect(() => {
    if (notificationStatus !== 'granted' || dueReminders.length === 0) return;
    const todayKey = new Date().toISOString().slice(0, 10);
    const sent = loadJSON<Record<string, string>>(STORAGE_NOTIFIED, {});
    let updated = false;
    dueReminders.forEach((c) => {
      if (sent[c.id] !== todayKey) {
        try {
          new Notification(`Closing soon: ${c.title}`, {
            body: `Closes ${formatDateNice(c.closingDate)} (${formatCountdown(daysFromToday(c.closingDate))}). Cost: ${c.cost}`,
          });
          sent[c.id] = todayKey;
          updated = true;
        } catch {}
      }
    });
    if (updated) {
      try {
        localStorage.setItem(STORAGE_NOTIFIED, JSON.stringify(sent));
      } catch {}
    }
  }, [dueReminders, notificationStatus]);

  function notify(msg: string) {
    setToast(msg);
  }

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(t);
  }, [toast]);

  function handleToggleReminder(id: string) {
    const comp = allCompetitions.find((c) => c.id === id);
    if (!comp) return;
    const isCurrentlyReminded = remindedIds.has(id);
    setRemindedIds((prev) => {
      const next = new Set(prev);
      if (isCurrentlyReminded) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });

    if (isCurrentlyReminded) {
      void cancelCompetitionNotification(id);
      notify(`Removed reminder for ${comp.title}.`);
    } else {
      const remDate = formatDateNice(getReminderYMD(comp.closingDate));
      if (isNativePlatform()) {
        void scheduleCompetitionNotification(comp).then((scheduled) => {
          void checkNotificationPermission().then(setNotificationStatus);
          notify(
            scheduled
              ? `iOS alert scheduled for ${remDate} at 9:00 AM (3 days before closing).`
              : `Reminder saved for ${remDate}. Enable iOS notifications to receive lock-screen alerts.`
          );
        });
      } else {
        notify(`Reminder set for ${remDate} (3 days before closing).`);
      }
    }
  }

  function handleToggleChecklistItem(
    compId: string,
    key: keyof NonNullable<ChecklistState[string]>
  ) {
    setChecklists((prev) => ({
      ...prev,
      [compId]: {
        ...(prev[compId] ?? {}),
        [key]: !prev[compId]?.[key],
      },
    }));
  }

  function handleApplyPreferences(
    nextPeriod: PeriodOption,
    nextScope: RegionScope,
    nextRegionInput: string
  ) {
    setPeriod(nextPeriod);
    setRegionScope(nextScope);
    setRegionalQuery(nextScope === 'regional' ? nextRegionInput : '');
    setActiveMonth(null);
    setPrefsModalOpen(false);
    setHasConfirmedPrefs(true);
    try {
      sessionStorage.setItem(SESSION_PROMPTED, '1');
    } catch {}

    const periodLabel = PERIOD_OPTIONS.find((p) => p.value === nextPeriod)?.label ?? '3 months';
    const scopeLabel =
      nextScope === 'regional' && nextRegionInput.trim()
        ? `Region: ${nextRegionInput.trim()}`
        : 'Globally';
    notify(`Showing competitions for the next ${periodLabel} (${scopeLabel}).`);
  }

  function handleAddCompetition(comp: Competition, autoRemind: boolean) {
    setCustomComps((prev) => [...prev, comp]);
    if (autoRemind) {
      setRemindedIds((prev) => new Set(prev).add(comp.id));
      if (isNativePlatform()) {
        void scheduleCompetitionNotification(comp);
      }
    }
    if (!isWithinPeriod(comp.closingDate, period)) {
      setPeriod('1y');
    }
    setSelectedId(comp.id);
    setActiveTab('index');
    notify(
      `Added "${comp.title}"${autoRemind ? ` with a 3-day alert on ${formatDateNice(getReminderYMD(comp.closingDate))}` : ''}.`
    );
  }

  function handleDeleteCustom(id: string) {
    setCustomComps((prev) => prev.filter((c) => c.id !== id));
    setRemindedIds((prev) => {
      const next = new Set(prev);
      next.delete(id);
      return next;
    });
    void cancelCompetitionNotification(id);
    setSelectedId(BASE_COMPETITIONS[0].id);
    setMobileDetailOpen(false);
    notify('Deleted custom competition.');
  }

  async function handleRequestNotifications() {
    const res = await requestNotificationPermission();
    setNotificationStatus(res);
    if (res === 'granted') {
      if (isNativePlatform()) {
        const count = await syncAllNativeNotifications(allCompetitions, remindedIds);
        notify(
          count > 0
            ? `${getPlatformLabel()} notifications enabled — synced ${count} 3-day reminder${count === 1 ? '' : 's'}.`
            : `${getPlatformLabel()} notifications enabled for 3-day-before closing alerts.`
        );
      } else {
        notify('Browser notifications enabled for 3-day-before closing alerts.');
      }
    } else {
      notify('Notifications were not granted. You can still export .ics calendar files.');
    }
  }

  async function handleSendTestNotification() {
    const first = allCompetitions.find((c) => remindedIds.has(c.id)) ?? allCompetitions[0];
    const ok = await sendTestNotification(first);
    if (ok) {
      notify(
        isNativePlatform()
          ? 'Scheduled a test iOS notification — background the app or wait 5 seconds.'
          : 'Sent a test browser notification.'
      );
    } else {
      notify('Enable notifications first to send a test alert.');
    }
  }

  const activePeriodRange = useMemo(() => getPeriodRange(period), [period]);

  // Primary scoped list (by Question 1 Period + Question 2 Region)
  const scopedCompetitions = useMemo(() => {
    return allCompetitions.filter((c) => {
      if (!isWithinPeriod(c.closingDate, period)) return false;
      if (regionScope === 'regional' && regionalQuery.trim()) {
        return matchesRegionQuery(c, regionalQuery);
      }
      return true;
    });
  }, [allCompetitions, period, regionScope, regionalQuery]);

  // Count if expanded to 1 year (for smart recovery in empty state)
  const oneYearRegionMatches = useMemo(() => {
    return allCompetitions.filter((c) => {
      if (!isWithinPeriod(c.closingDate, '1y')) return false;
      if (regionScope === 'regional' && regionalQuery.trim()) {
        return matchesRegionQuery(c, regionalQuery);
      }
      return true;
    }).length;
  }, [allCompetitions, regionScope, regionalQuery]);

  // Filtered & sorted list (Free pinned on top by default!)
  const filteredCompetitions = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = scopedCompetitions.filter((c) => {
      if (costFilter !== 'all' && c.tier !== costFilter) return false;
      if (genreFilter !== 'all' && !c.genres.includes(genreFilter)) return false;
      if (activeMonth && !c.closingDate.startsWith(activeMonth)) return false;

      if (quickFilter === 'free' && c.tier !== 'free') return false;
      if (quickFilter === 'soon') {
        const d = daysFromToday(c.closingDate);
        if (d < 0 || d > 30) return false;
      }
      if (quickFilter === 'reminded' && !remindedIds.has(c.id)) return false;
      if (quickFilter === 'no-ai' && !c.strictNoAI) return false;

      if (q) {
        const haystack = [
          c.title,
          c.organizer,
          c.location,
          c.region,
          c.cost,
          c.costNotes,
          c.url,
          ...c.categories,
          c.specs.format,
          c.specs.dimensions,
          c.specs.limit,
          c.specs.rules,
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });

    list.sort((a, b) => {
      if (sortMode === 'deadline') {
        return a.closingDate.localeCompare(b.closingDate) || TIER_ORDER[a.tier] - TIER_ORDER[b.tier];
      }
      if (sortMode === 'reminded-first') {
        const ra = remindedIds.has(a.id) ? 0 : 1;
        const rb = remindedIds.has(b.id) ? 0 : 1;
        if (ra !== rb) return ra - rb;
        return TIER_ORDER[a.tier] - TIER_ORDER[b.tier] || a.closingDate.localeCompare(b.closingDate);
      }
      return TIER_ORDER[a.tier] - TIER_ORDER[b.tier] || a.closingDate.localeCompare(b.closingDate);
    });

    return list;
  }, [
    scopedCompetitions,
    search,
    costFilter,
    genreFilter,
    activeMonth,
    quickFilter,
    remindedIds,
    sortMode,
  ]);

  const selectedCompetition = useMemo(() => {
    const inFiltered = filteredCompetitions.find((c) => c.id === selectedId);
    if (inFiltered) return inFiltered;
    if (filteredCompetitions.length > 0) return filteredCompetitions[0];
    return allCompetitions.find((c) => c.id === selectedId) ?? allCompetitions[0] ?? null;
  }, [allCompetitions, filteredCompetitions, selectedId]);

  function resetFilters() {
    setSearch('');
    setCostFilter('all');
    setGenreFilter('all');
    setSortMode('free-first');
    setActiveMonth(null);
    setQuickFilter('all');
  }

  function renderCompRow(c: Competition) {
    const isReminded = remindedIds.has(c.id);
    const isSelected = selectedCompetition?.id === c.id;
    const closeDays = daysFromToday(c.closingDate);
    const remYMD = getReminderYMD(c.closingDate);
    const shownCats = c.categories.slice(0, 4);
    const extraCats = c.categories.length - shownCats.length;

    const borderLeftColor =
      c.tier === 'free'
        ? 'var(--emerald)'
        : c.tier === 'freemium'
          ? 'var(--amber)'
          : 'var(--hairline-strong)';

    return (
      <article
        key={c.id}
        onClick={() => {
          setSelectedId(c.id);
          if (window.innerWidth < 1024) setMobileDetailOpen(true);
        }}
        className="rounded-xl p-4 border transition-colors cursor-pointer"
        style={{
          backgroundColor: isSelected ? 'var(--cobalt-bg)' : 'var(--surface)',
          borderTopColor: isSelected ? 'var(--cobalt)' : 'var(--hairline)',
          borderRightColor: isSelected ? 'var(--cobalt)' : 'var(--hairline)',
          borderBottomColor: isSelected ? 'var(--cobalt)' : 'var(--hairline)',
          borderLeftWidth: '3px',
          borderLeftColor,
        }}
      >
        <div className="flex flex-wrap items-start justify-between gap-2.5">
          <div className="min-w-0 flex-1 space-y-1">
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
                {TIER_HEADINGS[c.tier].badge}
              </span>
              <span className="text-xs text-[var(--ink-muted)]">{c.location}</span>
              {c.custom && (
                <span className="text-xs px-1.5 py-0.5 rounded bg-[var(--surface-subtle)] border border-[var(--hairline)] text-[var(--ink-muted)]">
                  Custom
                </span>
              )}
            </div>
            <h3 className="text-sm sm:text-base font-semibold text-[var(--ink)] leading-snug">
              {c.title}
            </h3>
          </div>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              handleToggleReminder(c.id);
            }}
            aria-pressed={isReminded}
            className="shrink-0 inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border cursor-pointer transition-colors"
            style={
              isReminded
                ? {
                    backgroundColor: 'var(--cobalt-bg)',
                    color: 'var(--cobalt)',
                    borderColor: 'var(--cobalt-border)',
                  }
                : {
                    backgroundColor: 'var(--surface-subtle)',
                    color: 'var(--ink)',
                    borderColor: 'var(--hairline)',
                  }
            }
          >
            {isReminded ? <Check className="w-3.5 h-3.5" /> : <Bell className="w-3.5 h-3.5" />}
            <span>{isReminded ? 'Reminder set' : 'Remind 3d before'}</span>
          </button>
        </div>

        <div className="mt-2.5 grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1.5 text-xs">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[var(--ink-muted)]">Closes:</span>
            <span className="font-semibold text-[var(--ink)] tabular-nums">
              {formatDateNice(c.closingDate)}
            </span>
            {closeDays >= 0 && closeDays <= 14 ? (
              <span
                className="text-xs font-medium px-2 py-0.5 rounded-full border tabular-nums"
                style={{
                  backgroundColor: 'var(--crimson-bg)',
                  color: 'var(--crimson)',
                  borderColor: 'var(--crimson-border)',
                }}
              >
                {formatCountdown(closeDays)}
              </span>
            ) : closeDays > 14 && closeDays <= 35 ? (
              <span
                className="text-xs font-medium px-2 py-0.5 rounded-full border tabular-nums"
                style={{
                  backgroundColor: 'var(--amber-bg)',
                  color: 'var(--amber)',
                  borderColor: 'var(--amber-border)',
                }}
              >
                {formatCountdown(closeDays)}
              </span>
            ) : (
              <span className="text-xs text-[var(--ink-muted)] tabular-nums">
                {formatCountdown(closeDays)}
              </span>
            )}
          </div>

          <div className="flex items-baseline gap-1.5 min-w-0">
            <span className="text-[var(--ink-muted)] shrink-0">Cost:</span>
            <span className="text-[var(--ink)] font-medium truncate">{c.cost}</span>
          </div>
        </div>

        <p className="mt-2 text-xs text-[var(--ink-muted)] line-clamp-2">
          <span className="font-medium text-[var(--ink)]">Specs: </span>
          {c.specs.format} — {c.specs.dimensions}
        </p>

        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {shownCats.map((cat) => (
              <span
                key={cat}
                className="text-xs px-2 py-0.5 rounded bg-[var(--surface-subtle)] border border-[var(--hairline)] text-[var(--ink-muted)]"
              >
                {cat}
              </span>
            ))}
            {extraCats > 0 && (
              <span className="text-xs text-[var(--ink-muted)]">+{extraCats} more</span>
            )}
          </div>

          <div className="flex items-center gap-3 text-xs shrink-0">
            {isReminded && (
              <span className="font-semibold text-[var(--cobalt)] tabular-nums">
                Alert: {formatDateNice(remYMD)}
              </span>
            )}
            <a
              href={c.url}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => e.stopPropagation()}
              className="inline-flex items-center gap-1 text-[var(--cobalt)] font-medium hover:underline"
            >
              Official site
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>
        </div>
      </article>
    );
  }

  return (
    <div className="min-h-screen bg-[var(--paper)] text-[var(--ink)]">
      {/* Top Navigation Rail */}
      <header className="sticky top-0 z-30 safe-top bg-[var(--surface)]/95 backdrop-blur-sm border-b border-[var(--hairline)]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
              style={{ backgroundColor: 'var(--ink)', color: 'var(--surface)' }}
            >
              <Aperture className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="text-sm font-bold tracking-tight text-[var(--ink)] truncate">
                Aperture Index
              </div>
              <div className="hidden sm:block text-xs text-[var(--ink-muted)] leading-none">
                Global Photography Competitions 2027
              </div>
            </div>
          </div>

          {/* View Tabs */}
          <nav className="flex items-center gap-1 bg-[var(--surface-subtle)] p-1 rounded-lg border border-[var(--hairline)] text-xs">
            <button
              type="button"
              onClick={() => setActiveTab('index')}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md font-medium cursor-pointer transition-colors"
              style={
                activeTab === 'index'
                  ? { backgroundColor: 'var(--surface)', color: 'var(--ink)' }
                  : { color: 'var(--ink-muted)' }
              }
            >
              <List className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Competitions</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('reminders')}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md font-medium cursor-pointer transition-colors"
              style={
                activeTab === 'reminders'
                  ? { backgroundColor: 'var(--surface)', color: 'var(--ink)' }
                  : { color: 'var(--ink-muted)' }
              }
            >
              <Bell className="w-3.5 h-3.5" />
              <span>Reminders</span>
              <span
                className="px-1.5 py-0.5 rounded-full text-xs tabular-nums font-semibold"
                style={{
                  backgroundColor: remindedIds.size > 0 ? 'var(--cobalt)' : 'var(--hairline)',
                  color: remindedIds.size > 0 ? 'var(--cobalt-fg)' : 'var(--ink-muted)',
                }}
              >
                {remindedIds.size}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('calendar')}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md font-medium cursor-pointer transition-colors"
              style={
                activeTab === 'calendar'
                  ? { backgroundColor: 'var(--surface)', color: 'var(--ink)' }
                  : { color: 'var(--ink-muted)' }
              }
            >
              <Calendar className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Timeline</span>
            </button>
          </nav>

          {/* Right Controls */}
          <div className="flex items-center gap-2">
            {!isInstalledStandalone && (
              <button
                type="button"
                onClick={() => setInstallModalOpen(true)}
                title="Install on iPhone or Android"
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-[var(--surface-subtle)] border border-[var(--hairline)] text-[var(--ink)] cursor-pointer"
              >
                <Smartphone className="w-3.5 h-3.5 text-[var(--cobalt)]" />
                <span className="hidden md:inline">Install app</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setAddModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer"
              style={{
                backgroundColor: 'var(--cobalt)',
                color: 'var(--cobalt-fg)',
              }}
            >
              <Plus className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Add contest</span>
            </button>
            <button
              type="button"
              onClick={() => setDarkMode((d) => !d)}
              aria-label="Toggle darkroom mode"
              title={darkMode ? 'Switch to Gallery Daylight' : 'Switch to Darkroom Mode'}
              className="p-2 rounded-lg bg-[var(--surface-subtle)] border border-[var(--hairline)] text-[var(--ink)] cursor-pointer"
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </header>

      {/* Main Container */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-5 safe-bottom space-y-5">
        {/* Due 3-Day Reminder Banner (if any marked competition is within 3 days of closing) */}
        {dueReminders.length > 0 && (
          <div
            className="rounded-xl p-3.5 border flex flex-wrap items-center justify-between gap-3 text-xs"
            style={{
              backgroundColor: 'var(--crimson-bg)',
              borderColor: 'var(--crimson-border)',
            }}
          >
            <div className="flex items-center gap-2.5 font-medium" style={{ color: 'var(--crimson)' }}>
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>
                {dueReminders.length} marked{' '}
                {dueReminders.length === 1 ? 'competition is' : 'competitions are'} within 3 days of closing:{' '}
                <strong>{dueReminders.map((d) => d.title).join(', ')}</strong>
              </span>
            </div>
            <button
              type="button"
              onClick={() => setActiveTab('reminders')}
              className="px-2.5 py-1 rounded-md font-semibold bg-[var(--surface)] border border-[var(--crimson-border)] cursor-pointer"
              style={{ color: 'var(--crimson)' }}
            >
              Review reminders
            </button>
          </div>
        )}

        {activeTab === 'index' && (
          <>
            {/* Interactive 2-Question Period & Region Control Bar */}
            <section
              aria-label="Period and region selection"
              className="bg-[var(--surface)] border border-[var(--hairline)] rounded-xl p-3.5 sm:p-4 space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-semibold text-[var(--ink)]">
                  Competition scope
                  <span className="ml-2 font-normal text-[var(--ink-muted)] tabular-nums">
                    ({activePeriodRange.label})
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setPrefsModalOpen(true)}
                  className="text-xs font-medium text-[var(--cobalt)] hover:underline cursor-pointer"
                >
                  Open guided prompt
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end">
                {/* Question 1: Period Dropdown */}
                <label className="sm:col-span-4 space-y-1 block">
                  <span className="flex items-center gap-1.5 text-xs text-[var(--ink-muted)]">
                    <CalendarRange className="w-3.5 h-3.5 text-[var(--cobalt)]" />
                    Period from today
                  </span>
                  <select
                    id="periodSelect"
                    value={period}
                    onChange={(e) => {
                      setPeriod(e.target.value as PeriodOption);
                      setActiveMonth(null);
                    }}
                    className="w-full px-3 py-2 rounded-lg text-xs font-medium bg-[var(--surface-subtle)] border border-[var(--hairline)] text-[var(--ink)] cursor-pointer"
                  >
                    {PERIOD_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </label>

                {/* Question 2: Globally or Regional */}
                <label className={`${regionScope === 'regional' ? 'sm:col-span-3' : 'sm:col-span-8'} space-y-1 block`}>
                  <span className="flex items-center gap-1.5 text-xs text-[var(--ink-muted)]">
                    <Globe2 className="w-3.5 h-3.5 text-[var(--cobalt)]" />
                    Competition region
                  </span>
                  <select
                    id="regionScopeSelect"
                    value={regionScope}
                    onChange={(e) => {
                      const next = e.target.value as RegionScope;
                      setRegionScope(next);
                      if (next === 'global') setRegionalQuery('');
                      setActiveMonth(null);
                    }}
                    className="w-full px-3 py-2 rounded-lg text-xs font-medium bg-[var(--surface-subtle)] border border-[var(--hairline)] text-[var(--ink)] cursor-pointer"
                  >
                    <option value="global">Globally</option>
                    <option value="regional">Regional</option>
                  </select>
                </label>

                {/* Conditional Region Text Input Box */}
                {regionScope === 'regional' && (
                  <label className="sm:col-span-5 space-y-1 block">
                    <span className="flex items-center gap-1.5 text-xs text-[var(--ink-muted)]">
                      <MapPin className="w-3.5 h-3.5 text-[var(--cobalt)]" />
                      Write region (continent, country, or city)
                    </span>
                    <div className="relative">
                      <input
                        id="regionTextInput"
                        type="text"
                        list="inlineRegionSuggestions"
                        value={regionalQuery}
                        onChange={(e) => setRegionalQuery(e.target.value)}
                        placeholder="e.g., Europe, Middle East, UK, Italy, USA..."
                        className="w-full px-3 py-2 pr-8 rounded-lg text-xs bg-[var(--surface-subtle)] border border-[var(--cobalt)] text-[var(--ink)] placeholder:text-[var(--ink-muted)]"
                      />
                      {regionalQuery && (
                        <button
                          type="button"
                          onClick={() => setRegionalQuery('')}
                          aria-label="Clear region input"
                          className="absolute right-2 top-1/2 -translate-y-1/2 p-0.5 text-[var(--ink-muted)] hover:text-[var(--ink)] cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                      <datalist id="inlineRegionSuggestions">
                        {SUGGESTED_REGIONS.map((r) => (
                          <option key={r} value={r} />
                        ))}
                      </datalist>
                    </div>
                  </label>
                )}
              </div>
            </section>

            {/* Interactive Contact-Sheet Seasonal Timeline */}
            <TimelineStrip
              competitions={scopedCompetitions}
              remindedIds={remindedIds}
              activeMonth={activeMonth}
              scopeSummary={`${PERIOD_OPTIONS.find((p) => p.value === period)?.label ?? '3 months'}, ${regionScope === 'regional' && regionalQuery.trim() ? regionalQuery.trim() : 'Globally'}`}
              onSelectMonth={setActiveMonth}
            />

            {/* Search & Filters */}
            <section className="space-y-2.5" aria-label="Search and filters">
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative flex-1 min-w-[210px]">
                  <Search className="w-4 h-4 text-[var(--ink-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="search"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search title, category, city, or submission spec..."
                    className="w-full pl-9 pr-3 py-2 rounded-lg text-xs bg-[var(--surface)] border border-[var(--hairline)] text-[var(--ink)] placeholder:text-[var(--ink-muted)]"
                  />
                </div>

                <button
                  type="button"
                  onClick={() => setMobileFiltersOpen((v) => !v)}
                  className="sm:hidden inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium bg-[var(--surface)] border border-[var(--hairline)] text-[var(--ink)] cursor-pointer"
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                  Filters
                </button>

                <div
                  className={`${mobileFiltersOpen ? 'flex' : 'hidden'} sm:flex flex-wrap items-center gap-2 w-full sm:w-auto`}
                >
                  <select
                    value={costFilter}
                    onChange={(e) => setCostFilter(e.target.value as 'all' | EntryTier)}
                    aria-label="Entry cost tier"
                    className="px-2.5 py-2 rounded-lg text-xs bg-[var(--surface)] border border-[var(--hairline)] text-[var(--ink)] cursor-pointer"
                  >
                    <option value="all">All tiers (Free on top)</option>
                    <option value="free">Free to participate only</option>
                    <option value="freemium">Free 1st image only</option>
                    <option value="paid">Paid entry only</option>
                  </select>

                  <select
                    value={genreFilter}
                    onChange={(e) => setGenreFilter(e.target.value as 'all' | Genre)}
                    aria-label="Category"
                    className="px-2.5 py-2 rounded-lg text-xs bg-[var(--surface)] border border-[var(--hairline)] text-[var(--ink)] cursor-pointer"
                  >
                    <option value="all">All categories</option>
                    <option value="Wildlife">Wildlife &amp; Nature</option>
                    <option value="Documentary">Documentary &amp; Press</option>
                    <option value="Portrait">Portraiture &amp; People</option>
                    <option value="Street">Street &amp; Travel</option>
                    <option value="Fine Art">Fine Art &amp; Creative</option>
                    <option value="Architecture">Architecture &amp; Landscape</option>
                    <option value="Specialized">Drone, Mobile &amp; Micro</option>
                  </select>

                  <select
                    value={sortMode}
                    onChange={(e) => setSortMode(e.target.value as SortMode)}
                    aria-label="Sort order"
                    className="px-2.5 py-2 rounded-lg text-xs bg-[var(--surface)] border border-[var(--hairline)] text-[var(--ink)] cursor-pointer"
                  >
                    <option value="free-first">Free on top, soonest closing</option>
                    <option value="deadline">Soonest closing (all tiers)</option>
                    <option value="reminded-first">Reminded first, then free</option>
                  </select>
                </div>
              </div>

              {/* Quick Filter Chips */}
              <div className="flex items-center gap-2 overflow-x-auto pb-0.5 whitespace-nowrap text-xs">
                {(
                  [
                    ['all', 'All contests'],
                    ['free', 'Free only'],
                    ['soon', 'Closing within 30 days'],
                    ['reminded', `Marked for reminder (${remindedIds.size})`],
                    ['no-ai', 'Strict no-AI policy'],
                  ] as [QuickFilter, string][]
                ).map(([key, label]) => {
                  const active = quickFilter === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setQuickFilter(key)}
                      className="px-3 py-1 rounded-full border font-medium cursor-pointer transition-colors"
                      style={
                        active
                          ? {
                              backgroundColor: 'var(--cobalt)',
                              color: 'var(--cobalt-fg)',
                              borderColor: 'var(--cobalt)',
                            }
                          : {
                              backgroundColor: 'var(--surface)',
                              color: 'var(--ink-muted)',
                              borderColor: 'var(--hairline)',
                            }
                      }
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Master-Detail Workspace */}
            <main className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              <div className="lg:col-span-7 space-y-6 min-w-0">
                {filteredCompetitions.length === 0 ? (
                  <div className="bg-[var(--surface)] border border-[var(--hairline)] rounded-xl p-8 text-center space-y-3">
                    <p className="text-sm font-medium text-[var(--ink)]">
                      No photography competitions match your current period and region criteria.
                    </p>
                    <p className="text-xs text-[var(--ink-muted)]">
                      Active window: {activePeriodRange.label}
                      {regionScope === 'regional' && regionalQuery.trim()
                        ? ` in "${regionalQuery.trim()}"`
                        : ' (Globally)'}
                      .
                    </p>
                    <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                      {period !== '1y' && oneYearRegionMatches > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            setPeriod('1y');
                            setActiveMonth(null);
                          }}
                          className="px-3.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer"
                          style={{
                            backgroundColor: 'var(--cobalt)',
                            color: 'var(--cobalt-fg)',
                          }}
                        >
                          Expand period to 1 year ({oneYearRegionMatches} found)
                        </button>
                      )}
                      {regionScope === 'regional' && (
                        <button
                          type="button"
                          onClick={() => {
                            setRegionScope('global');
                            setRegionalQuery('');
                          }}
                          className="px-3.5 py-1.5 rounded-lg text-xs font-medium bg-[var(--surface-subtle)] border border-[var(--hairline)] text-[var(--ink)] cursor-pointer"
                        >
                          Switch to Globally
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={resetFilters}
                        className="px-3.5 py-1.5 rounded-lg text-xs font-medium bg-[var(--surface-subtle)] border border-[var(--hairline)] text-[var(--ink)] cursor-pointer"
                      >
                        Reset secondary filters
                      </button>
                    </div>
                  </div>
                ) : sortMode === 'free-first' ? (
                  (['free', 'freemium', 'paid'] as EntryTier[]).map((tier) => {
                    const items = filteredCompetitions.filter((c) => c.tier === tier);
                    if (!items.length) return null;
                    const meta = TIER_HEADINGS[tier];
                    return (
                      <section key={tier} className="space-y-3">
                        <div className="flex flex-wrap items-baseline justify-between gap-2 pb-1.5 border-b border-[var(--hairline)]">
                          <div className="flex items-center gap-2">
                            <h2 className="text-sm font-semibold text-[var(--ink)]">{meta.title}</h2>
                            <span className="text-xs text-[var(--ink-muted)] tabular-nums">
                              ({items.length})
                            </span>
                          </div>
                          <span className="text-xs text-[var(--ink-muted)]">{meta.subtitle}</span>
                        </div>
                        <div className="space-y-2.5">{items.map(renderCompRow)}</div>
                      </section>
                    );
                  })
                ) : (
                  <section className="space-y-3">
                    <div className="flex items-baseline justify-between pb-1.5 border-b border-[var(--hairline)]">
                      <h2 className="text-sm font-semibold text-[var(--ink)]">
                        Competitions ({filteredCompetitions.length})
                      </h2>
                      <span className="text-xs text-[var(--ink-muted)]">
                        {sortMode === 'deadline' ? 'Sorted by soonest deadline' : 'Reminded first'}
                      </span>
                    </div>
                    <div className="space-y-2.5">{filteredCompetitions.map(renderCompRow)}</div>
                  </section>
                )}
              </div>

              {/* Sticky Detail Panel (Desktop) */}
              <aside className="hidden lg:block lg:col-span-5 lg:sticky lg:top-20 min-w-0">
                <div className="bg-[var(--surface)] border border-[var(--hairline)] rounded-xl overflow-hidden max-h-[calc(100vh-6rem)] overflow-y-auto">
                  <CompetitionDetail
                    competition={selectedCompetition}
                    isReminded={Boolean(selectedCompetition && remindedIds.has(selectedCompetition.id))}
                    onToggleReminder={handleToggleReminder}
                    checklist={selectedCompetition ? checklists[selectedCompetition.id] : undefined}
                    onToggleChecklistItem={handleToggleChecklistItem}
                    onDeleteCustom={handleDeleteCustom}
                    onNotify={notify}
                  />
                </div>
              </aside>
            </main>
          </>
        )}

        {activeTab === 'reminders' && (
          <RemindersView
            competitions={allCompetitions}
            remindedIds={remindedIds}
            notificationStatus={notificationStatus}
            onRequestNotifications={handleRequestNotifications}
            onSendTestNotification={handleSendTestNotification}
            onRemoveReminder={handleToggleReminder}
            onSelectCompetition={(id) => {
              setSelectedId(id);
              setActiveTab('index');
              if (window.innerWidth < 1024) setMobileDetailOpen(true);
            }}
            onNotify={notify}
          />
        )}

        {activeTab === 'calendar' && (
          <CalendarTimelineView
            competitions={allCompetitions}
            remindedIds={remindedIds}
            onSelectCompetition={(id) => {
              setSelectedId(id);
              setActiveTab('index');
              if (window.innerWidth < 1024) setMobileDetailOpen(true);
            }}
          />
        )}
      </div>

      {/* Mobile Detail Sheet */}
      {mobileDetailOpen && selectedCompetition && (
        <div
          className="fixed inset-0 z-40 lg:hidden bg-black/50 backdrop-blur-[1px] overflow-y-auto p-3"
          onClick={(e) => {
            if (e.target === e.currentTarget) setMobileDetailOpen(false);
          }}
        >
          <div className="max-w-xl mx-auto my-4 bg-[var(--surface)] border border-[var(--hairline)] rounded-xl overflow-hidden shadow-xl">
            <div className="flex items-center justify-between px-4 py-3 border-b border-[var(--hairline)]">
              <button
                type="button"
                onClick={() => setMobileDetailOpen(false)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium bg-[var(--surface-subtle)] border border-[var(--hairline)] text-[var(--ink)] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
                Back to list
              </button>
              <span className="text-xs text-[var(--ink-muted)]">Competition details</span>
            </div>
            <CompetitionDetail
              competition={selectedCompetition}
              isReminded={remindedIds.has(selectedCompetition.id)}
              onToggleReminder={handleToggleReminder}
              checklist={checklists[selectedCompetition.id]}
              onToggleChecklistItem={handleToggleChecklistItem}
              onDeleteCustom={handleDeleteCustom}
              onNotify={notify}
            />
          </div>
        </div>
      )}

      {/* Add Custom Competition Modal */}
      <AddCompetitionModal
        open={addModalOpen}
        onClose={() => setAddModalOpen(false)}
        onAdd={handleAddCompetition}
      />

      {/* Interactive 2-Question Period & Region Setup Modal */}
      <SearchPreferencesModal
        open={prefsModalOpen}
        isFirstVisit={!hasConfirmedPrefs}
        initialPeriod={period}
        initialScope={regionScope}
        initialRegionInput={regionalQuery}
        competitions={allCompetitions}
        onApply={handleApplyPreferences}
        onClose={() => setPrefsModalOpen(false)}
      />

      {/* Install iPhone / Mobile PWA Modal */}
      <InstallAppModal
        open={installModalOpen}
        onClose={() => setInstallModalOpen(false)}
        canPromptNativeInstall={Boolean(deferredInstallPrompt)}
        onTriggerNativeInstall={handleTriggerNativeInstall}
      />

      {/* Toast */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-4 right-4 z-50 max-w-sm px-4 py-2.5 rounded-lg text-xs font-medium shadow-lg bg-[var(--surface)] border border-[var(--cobalt)] text-[var(--ink)]"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
export default App;

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { KeyRound, Loader2, ShieldAlert } from 'lucide-react';
import { GuidedActivityModal } from './components/GuidedActivityModal';
import { Layout } from './components/Layout';
import {
  DEFAULT_HYDRATION_GOALS_BY_USER,
  SAMPLE_ACTIVITY_LOGS,
  SAMPLE_BREAK_RECORDS,
  SAMPLE_COMPLETED_ACTIVITIES,
  SAMPLE_COMPLETED_SESSIONS,
  SAMPLE_CUSTOM_REMINDERS,
  SAMPLE_HYDRATION_ENTRIES,
  SAMPLE_USER_ACCOUNTS,
  SAMPLE_WELLNESS_ACTIVITIES,
} from './data/sampleData';
import { AccountManagementPage } from './pages/AccountManagementPage';
import { ActivityHistoryPage } from './pages/ActivityHistoryPage';
import { AdminDashboardPage } from './pages/AdminDashboardPage';
import { AIRecommendationsPage } from './pages/AIRecommendationsPage';
import { BreakReminderPage } from './pages/BreakReminderPage';
import { CustomRemindersPage } from './pages/CustomRemindersPage';
import { HydrationTrackerPage } from './pages/HydrationTrackerPage';
import { LoginPage } from './pages/LoginPage';
import { RoleDashboardPage } from './pages/RoleDashboardPage';
import { SessionTrackerPage } from './pages/SessionTrackerPage';
import { WellnessLibraryPage } from './pages/WellnessLibraryPage';
import { WellnessManagementPage } from './pages/WellnessManagementPage';
import {
  ActiveSessionProfile,
  ActiveTimerState,
  ActivityLogEntry,
  AIRecommendationResult,
  BreakOutcome,
  BreakRecord,
  BreakTimerState,
  CompletedActivityRecord,
  CompletedSessionRecord,
  CustomReminder,
  getUserKey,
  HydrationEntry,
  PageId,
  SessionCategory,
  UserAccount,
  WeekdayKey,
  WellnessActivity,
} from './types/ergobreak';
import {
  AdminOverviewData,
  ApiRequestError,
  createAdminAccount,
  createAdminActivity,
  createServerSession,
  deleteAdminAccount,
  deleteAdminActivity,
  fetchAdminAccounts,
  fetchAdminActivities,
  fetchAdminOverview,
  fetchPublishedActivities,
  syncUserUsage,
  updateAdminAccount,
  updateAdminActivity,
} from './utils/adminApi';
import { playGentleChime } from './utils/sound';
import {
  computeElapsedMs,
  loadWorkspaceState,
  saveWorkspaceState,
} from './utils/storage';

const ADMIN_ONLY_PAGES = new Set<PageId>([
  'admin-dashboard',
  'account-management',
  'wellness-management',
]);

const JS_DAY_TO_WEEKDAY: WeekdayKey[] = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function formatCurrentTime(): string {
  return new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function get24HourHHMM(date: Date): string {
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

function createInitialTimerState(role: ActiveSessionProfile['role'] | null): ActiveTimerState {
  const defaultCat: SessionCategory = role === 'faculty' ? 'work' : 'study';
  return {
    sessionId: null,
    status: 'idle',
    category: defaultCat,
    subcategory: defaultCat === 'work' ? 'Lecture Preparation' : 'Course Study',
    title: defaultCat === 'work' ? 'Lecture Prep & Grading' : 'Focused Study Session',
    startedAtMs: null,
    lastResumedAtMs: null,
    accumulatedMs: 0,
  };
}

function createInitialBreakState(): BreakTimerState {
  return {
    intervalMinutes: 45,
    nextBreakAtMs: null,
    breakDue: false,
    dueReason: 'Configured 45-minute interval reached',
    suggestedDurationMinutes: 3,
    suggestedActivityId: 'act-neck-tilt',
    recoveryStatus: 'idle',
    recoveryEndsAtMs: null,
    recoveryTargetMinutes: 3,
  };
}

export default function App() {
  const saved = useMemo(() => loadWorkspaceState(), []);

  const [profile, setProfile] = useState<ActiveSessionProfile | null>(saved?.profile ?? null);
  const [currentPage, setCurrentPage] = useState<PageId>(
    saved?.profile && saved?.currentPage && saved.currentPage !== 'login'
      ? saved.currentPage
      : 'login'
  );

  const [activities, setActivities] = useState<WellnessActivity[]>(
    saved?.activities?.length ? saved.activities : SAMPLE_WELLNESS_ACTIVITIES
  );
  const [completedActivities, setCompletedActivities] = useState<CompletedActivityRecord[]>(
    saved?.completedActivities?.length
      ? saved.completedActivities
      : SAMPLE_COMPLETED_ACTIVITIES
  );
  const [logs, setLogs] = useState<ActivityLogEntry[]>(
    saved?.logs?.length ? saved.logs : SAMPLE_ACTIVITY_LOGS
  );
  const [completedSessions, setCompletedSessions] = useState<CompletedSessionRecord[]>(
    saved?.completedSessions?.length ? saved.completedSessions : SAMPLE_COMPLETED_SESSIONS
  );
  const [breakRecords, setBreakRecords] = useState<BreakRecord[]>(
    saved?.breakRecords?.length ? saved.breakRecords : SAMPLE_BREAK_RECORDS
  );
  const [hydrationEntries, setHydrationEntries] = useState<HydrationEntry[]>(
    saved?.hydrationEntries?.length ? saved.hydrationEntries : SAMPLE_HYDRATION_ENTRIES
  );
  const [hydrationGoalsByUser, setHydrationGoalsByUser] = useState<Record<string, number>>(
    saved?.hydrationGoalsByUser
      ? { ...DEFAULT_HYDRATION_GOALS_BY_USER, ...saved.hydrationGoalsByUser }
      : DEFAULT_HYDRATION_GOALS_BY_USER
  );
  const [customReminders, setCustomReminders] = useState<CustomReminder[]>(
    saved?.customReminders?.length ? saved.customReminders : SAMPLE_CUSTOM_REMINDERS
  );
  const [accounts, setAccounts] = useState<UserAccount[]>(
    saved?.accounts?.length ? saved.accounts : SAMPLE_USER_ACCOUNTS
  );
  const [aiHistory, setAiHistory] = useState<AIRecommendationResult[]>(saved?.aiHistory ?? []);

  // Wall-clock timers & browser activity state
  const [timerState, setTimerState] = useState<ActiveTimerState>(
    saved?.timerState ?? createInitialTimerState(saved?.profile?.role ?? null)
  );
  const [breakState, setBreakState] = useState<BreakTimerState>(
    saved?.breakState ?? createInitialBreakState()
  );
  const [estimatedActiveDeskSeconds, setEstimatedActiveDeskSeconds] = useState<number>(
    saved?.estimatedActiveDeskSeconds ?? 0
  );
  const [lastInteractionAtMs, setLastInteractionAtMs] = useState<number>(
    saved?.lastInteractionAtMs ?? Date.now()
  );
  const [idleThresholdMinutes, setIdleThresholdMinutes] = useState<number>(
    saved?.idleThresholdMinutes ?? 10
  );
  const [soundEnabled, setSoundEnabled] = useState<boolean>(saved?.soundEnabled ?? true);

  // Wall-clock tick for live UI re-render
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  const [activeGuidedActivity, setActiveGuidedActivity] = useState<WellnessActivity | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Server session Bearer token kept strictly in React memory (never persisted to localStorage)
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [loginNotice, setLoginNotice] = useState<string | null>(null);

  const [adminOverview, setAdminOverview] = useState<AdminOverviewData | null>(null);
  const [adminLoading, setAdminLoading] = useState<boolean>(false);
  const [adminError, setAdminError] = useState<string | null>(null);
  const [reverifyPasscode, setReverifyPasscode] = useState('');
  const [reverifyBusy, setReverifyBusy] = useState(false);
  const [reverifyError, setReverifyError] = useState<string | null>(null);

  // Deduplication guards
  const savedSessionIdsRef = useRef<Set<string>>(
    new Set((saved?.completedSessions ?? SAMPLE_COMPLETED_SESSIONS).map((s) => s.id))
  );
  const recoveryLoggedRef = useRef<number | null>(null);
  const firedRemindersRef = useRef<Set<string>>(new Set());

  const activeUserKey = useMemo(() => (profile ? getUserKey(profile) : ''), [profile]);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const t = window.setTimeout(() => setToastMessage(null), 4500);
    return () => window.clearTimeout(t);
  }, [toastMessage]);

  // Persist workspace & wall-clock timer state across page refreshes
  useEffect(() => {
    saveWorkspaceState({
      profile,
      currentPage,
      timerState,
      breakState,
      estimatedActiveDeskSeconds,
      lastInteractionAtMs,
      idleThresholdMinutes,
      soundEnabled,
      hydrationGoalsByUser,
      completedSessions,
      completedActivities,
      breakRecords,
      logs,
      hydrationEntries,
      customReminders,
      activities,
      accounts,
      aiHistory,
    });
  }, [
    profile,
    currentPage,
    timerState,
    breakState,
    estimatedActiveDeskSeconds,
    lastInteractionAtMs,
    idleThresholdMinutes,
    soundEnabled,
    hydrationGoalsByUser,
    completedSessions,
    completedActivities,
    breakRecords,
    logs,
    hydrationEntries,
    customReminders,
    activities,
    accounts,
    aiHistory,
  ]);

  // Helper to append activity log scoped to the active user
  const appendLog = useCallback(
    (entry: Omit<ActivityLogEntry, 'id' | 'timestamp' | 'origin'>) => {
      const next: ActivityLogEntry = {
        ...entry,
        id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        timestamp: `Today · ${formatCurrentTime()}`,
        origin: 'session',
      };
      setLogs((prev) => [next, ...prev]);
    },
    []
  );

  // Pick a published suggested activity for break reminders
  const suggestedBreakActivity = useMemo(() => {
    const published = activities.filter((a) => a.published);
    return (
      published.find((a) => a.id === breakState.suggestedActivityId) ??
      published[0] ??
      null
    );
  }, [activities, breakState.suggestedActivityId]);

  const recordBreakOutcome = useCallback(
    (outcome: BreakOutcome, reason: string, actualDurationMinutes?: number) => {
      if (!profile) return;
      const userKey = getUserKey(profile);
      const activityTitle = suggestedBreakActivity?.title ?? 'Desk Posture & Eye Rest';
      const newRecord: BreakRecord = {
        id: `brk-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        userKey,
        role: profile.role,
        outcome,
        reason,
        suggestedDurationMinutes: breakState.suggestedDurationMinutes,
        actualDurationMinutes,
        suggestedActivityTitle: activityTitle,
        timestamp: `Today · ${formatCurrentTime()}`,
        origin: 'session',
      };
      setBreakRecords((prev) => [newRecord, ...prev]);

      if (outcome === 'completed') {
        const mins = actualDurationMinutes ?? breakState.suggestedDurationMinutes;
        setEstimatedActiveDeskSeconds(0);
        appendLog({
          userKey,
          role: profile.role,
          type: 'movement_break',
          title: 'Movement & Posture Break',
          details: `${mins} min break completed · ${reason}`,
          durationMinutes: mins,
        });
      }
    },
    [profile, suggestedBreakActivity, breakState.suggestedDurationMinutes, appendLog]
  );

  // Scoped personal collections for active user
  const userCompletedActivities = useMemo(
    () =>
      profile
        ? completedActivities.filter((item) => item.userKey === activeUserKey)
        : [],
    [profile, completedActivities, activeUserKey]
  );

  const userHydrationEntries = useMemo(
    () =>
      profile
        ? hydrationEntries.filter((item) => item.userKey === activeUserKey)
        : [],
    [profile, hydrationEntries, activeUserKey]
  );

  const userHydrationGoalMl = useMemo(() => {
    if (!profile) return 2000;
    return (
      hydrationGoalsByUser[activeUserKey] ??
      (profile.role === 'faculty' ? 1800 : 2000)
    );
  }, [profile, hydrationGoalsByUser, activeUserKey]);

  const userCustomReminders = useMemo(
    () =>
      profile
        ? customReminders.filter((item) => item.userKey === activeUserKey)
        : [],
    [profile, customReminders, activeUserKey]
  );

  const userLogs = useMemo(() => {
    if (!profile) return [];
    if (profile.role === 'administrator') return logs;
    return logs.filter((l) => l.userKey === activeUserKey);
  }, [profile, logs, activeUserKey]);

  const userCompletedSessions = useMemo(() => {
    if (!profile) return [];
    return completedSessions.filter((s) => s.userKey === activeUserKey);
  }, [profile, completedSessions, activeUserKey]);

  const userBreakRecords = useMemo(() => {
    if (!profile) return [];
    return breakRecords.filter((b) => b.userKey === activeUserKey);
  }, [profile, breakRecords, activeUserKey]);

  const userAiHistory = useMemo(() => {
    if (!profile) return [];
    return aiHistory.filter((item) => item.userKey === activeUserKey);
  }, [profile, aiHistory, activeUserKey]);

  // 1-second wall-clock ticker for session elapsed time, break countdown, recovery timer, active desk estimate, and scheduled custom reminders
  useEffect(() => {
    if (!profile || profile.role === 'administrator') return;

    const ticker = window.setInterval(() => {
      const currentNow = Date.now();
      setNowMs(currentNow);

      // Increment estimated active desk time ONLY when session is running, tab is visible, and browser input occurred within threshold
      if (
        timerState.status === 'running' &&
        document.visibilityState === 'visible' &&
        currentNow - lastInteractionAtMs < idleThresholdMinutes * 60 * 1000
      ) {
        setEstimatedActiveDeskSeconds((prev) => prev + 1);
      }

      // Check break reminder due based on wall-clock nextBreakAtMs
      if (
        breakState.recoveryStatus === 'idle' &&
        !breakState.breakDue &&
        breakState.nextBreakAtMs !== null &&
        currentNow >= breakState.nextBreakAtMs
      ) {
        setBreakState((prev) => ({
          ...prev,
          breakDue: true,
        }));
        if (soundEnabled) {
          playGentleChime();
        }
      }

      // Check break recovery countdown completion based on wall-clock recoveryEndsAtMs
      if (
        breakState.recoveryStatus === 'running' &&
        breakState.recoveryEndsAtMs !== null &&
        currentNow >= breakState.recoveryEndsAtMs &&
        recoveryLoggedRef.current !== breakState.recoveryEndsAtMs
      ) {
        recoveryLoggedRef.current = breakState.recoveryEndsAtMs;
        const completedMins = breakState.recoveryTargetMinutes;
        const reason = breakState.dueReason || 'Scheduled movement break';

        const published = activities.filter((a) => a.published);
        const currentIdx = published.findIndex((a) => a.id === breakState.suggestedActivityId);
        const nextAct = published[(currentIdx + 1) % Math.max(1, published.length)];

        setBreakState((prev) => ({
          ...prev,
          recoveryStatus: 'idle',
          recoveryEndsAtMs: null,
          breakDue: false,
          dueReason: `Configured ${prev.intervalMinutes}-minute interval reached`,
          nextBreakAtMs: currentNow + prev.intervalMinutes * 60 * 1000,
          suggestedActivityId: nextAct?.id ?? prev.suggestedActivityId,
        }));

        recordBreakOutcome('completed', reason, completedMins);
        showToast(`Completed ${completedMins}-minute break. Continuous sitting estimate reset.`);
      }

      // Check enabled custom reminders matching current HH:MM (or recurring intervals) and active weekday
      const nowDate = new Date(currentNow);
      const hhmm = get24HourHHMM(nowDate);
      const todayKey = JS_DAY_TO_WEEKDAY[nowDate.getDay()];
      const dateStr = nowDate.toISOString().slice(0, 10);
      const nowMins = nowDate.getHours() * 60 + nowDate.getMinutes();

      for (const rem of userCustomReminders) {
        if (!rem.enabled) continue;
        const activeDays = rem.daysOfWeek?.length ? rem.daysOfWeek : JS_DAY_TO_WEEKDAY;
        if (!activeDays.includes(todayKey)) continue;

        const [shStr, smStr] = rem.scheduledTime.split(':');
        const sh = Number(shStr);
        const sm = Number(smStr);
        if (!Number.isFinite(sh) || !Number.isFinite(sm)) continue;
        const startMins = sh * 60 + sm;

        let matchesTime = false;
        if (rem.recurrence === 'Every 45 min') {
          matchesTime = nowMins >= startMins && (nowMins - startMins) % 45 === 0;
        } else if (rem.recurrence === 'Every 2 hours') {
          matchesTime = nowMins >= startMins && (nowMins - startMins) % 120 === 0;
        } else {
          matchesTime = nowMins === startMins;
        }
        if (!matchesTime) continue;

        const fireKey = `${dateStr}|${hhmm}|${activeUserKey}|${rem.id}`;
        if (!firedRemindersRef.current.has(fireKey)) {
          firedRemindersRef.current.add(fireKey);
          if (soundEnabled) {
            playGentleChime();
          }
          showToast(`${rem.category} reminder: ${rem.title} — ${rem.notes}`);
        }
      }
    }, 1000);

    return () => window.clearInterval(ticker);
  }, [
    profile,
    activeUserKey,
    userCustomReminders,
    timerState.status,
    lastInteractionAtMs,
    idleThresholdMinutes,
    breakState.recoveryStatus,
    breakState.breakDue,
    breakState.nextBreakAtMs,
    breakState.recoveryEndsAtMs,
    breakState.recoveryTargetMinutes,
    breakState.dueReason,
    breakState.suggestedActivityId,
    soundEnabled,
    activities,
    recordBreakOutcome,
    showToast,
  ]);

  // Listen to browser user interactions to measure real browser inactivity
  useEffect(() => {
    if (!profile || profile.role === 'administrator') return;

    const markActive = () => setLastInteractionAtMs(Date.now());
    const events: Array<keyof WindowEventMap> = ['mousemove', 'keydown', 'click', 'scroll'];
    events.forEach((ev) => window.addEventListener(ev, markActive, { passive: true }));

    return () => {
      events.forEach((ev) => window.removeEventListener(ev, markActive));
    };
  }, [profile]);

  const refreshAdminData = useCallback(async (token: string) => {
    setAdminLoading(true);
    setAdminError(null);
    try {
      const [overviewData, accountsData, activitiesData] = await Promise.all([
        fetchAdminOverview(token),
        fetchAdminAccounts(token),
        fetchAdminActivities(token),
      ]);
      setAdminOverview(overviewData);
      setAccounts(accountsData);
      setActivities(activitiesData);
    } catch (err: unknown) {
      if (err instanceof ApiRequestError && (err.status === 401 || err.status === 403)) {
        setAuthToken(null);
        setAdminError(err.message);
      } else {
        setAdminError(
          err instanceof Error ? err.message : 'Unable to load administrator data.'
        );
      }
    } finally {
      setAdminLoading(false);
    }
  }, []);

  // Refresh in-memory Bearer token for restored student/faculty sessions and keep wellness library synced
  useEffect(() => {
    if (!profile) return;
    let active = true;

    if (profile.role !== 'administrator') {
      fetchPublishedActivities()
        .then((published) => {
          if (active && published.length > 0) {
            setActivities(published);
          }
        })
        .catch(() => {
          // Keep local cache if server fetch fails momentarily
        });

      if (!authToken) {
        createServerSession({
          role: profile.role,
          displayName: profile.displayName,
          department: profile.department,
        })
          .then((res) => {
            if (active) setAuthToken(res.token);
          })
          .catch((err: unknown) => {
            if (!active) return;
            if (err instanceof ApiRequestError && err.status === 403) {
              setAuthToken(null);
              setProfile(null);
              setCurrentPage('login');
              setLoginNotice(err.message);
            }
          });
      }
    } else if (authToken) {
      void refreshAdminData(authToken);
    }

    return () => {
      active = false;
    };
  }, [profile, authToken, refreshAdminData]);

  const ensureAuthToken = useCallback(async (): Promise<string> => {
    if (authToken) return authToken;
    if (!profile) {
      throw new Error('Please sign in before requesting Gemini wellness insights.');
    }
    const res = await createServerSession({
      role: profile.role,
      displayName: profile.displayName,
      department: profile.department,
    });
    setAuthToken(res.token);
    return res.token;
  }, [authToken, profile]);

  // Sync student/faculty session usage metrics with server so Administrator Dashboard displays live usage without double-counting other users
  useEffect(() => {
    if (!profile || profile.role === 'administrator' || !authToken) return;

    const sessionItems = userCompletedSessions.filter((s) => s.origin === 'session');
    const studySessionsCount = sessionItems.filter((s) => s.category === 'study').length;
    const workSessionsCount = sessionItems.filter((s) => s.category === 'work').length;
    const studyWorkMinutesTotal = sessionItems.reduce(
      (sum, s) => sum + Math.max(1, Math.round(s.elapsedSeconds / 60)),
      0
    );

    const sessionBreaks = userBreakRecords.filter((b) => b.origin === 'session');
    const completedBreaksCount = sessionBreaks.filter((b) => b.outcome === 'completed').length;
    const postponedBreaksCount = sessionBreaks.filter((b) => b.outcome === 'postponed').length;
    const skippedBreaksCount = sessionBreaks.filter((b) => b.outcome === 'skipped').length;

    const completedStretchesCount = userCompletedActivities.filter(
      (a) => a.origin === 'session'
    ).length;

    const sessionHydration = userHydrationEntries.filter((h) => h.origin === 'session');
    const hydrationLogsCount = sessionHydration.length;
    const hydrationTotalMl = sessionHydration.reduce((sum, h) => sum + h.amountMl, 0);

    const aiCheckinsCount = userAiHistory.filter((item) => item.userKey === activeUserKey).length;

    void syncUserUsage(authToken, {
      studySessionsCount,
      workSessionsCount,
      studyWorkMinutesTotal,
      completedBreaksCount,
      postponedBreaksCount,
      skippedBreaksCount,
      completedStretchesCount,
      hydrationLogsCount,
      hydrationTotalMl,
      aiCheckinsCount,
    }).catch(() => {
      // Non-blocking telemetry sync
    });
  }, [
    profile,
    activeUserKey,
    authToken,
    userCompletedSessions,
    userBreakRecords,
    userCompletedActivities,
    userHydrationEntries,
    userAiHistory,
  ]);

  const handleEnterWorkspace = (
    nextProfile: ActiveSessionProfile,
    token: string,
    options?: { claimedAdminPasscode?: boolean }
  ) => {
    const now = Date.now();
    const prevKey = profile ? getUserKey(profile) : '';
    const nextKey = getUserKey(nextProfile);
    const switchingUser = prevKey !== nextKey;

    setLoginNotice(null);
    setAuthToken(token);
    setProfile(nextProfile);
    setLastInteractionAtMs(now);
    if (switchingUser) {
      setEstimatedActiveDeskSeconds(0);
    }

    const defaultCat: SessionCategory = nextProfile.role === 'faculty' ? 'work' : 'study';
    setTimerState((prev) =>
      switchingUser || prev.status === 'idle'
        ? {
            ...createInitialTimerState(nextProfile.role),
            category: defaultCat,
          }
        : prev
    );

    setBreakState((prev) =>
      switchingUser
        ? {
            ...createInitialBreakState(),
            nextBreakAtMs: now + 45 * 60 * 1000,
          }
        : {
            ...prev,
            nextBreakAtMs: prev.nextBreakAtMs ?? now + prev.intervalMinutes * 60 * 1000,
          }
    );

    if (nextProfile.role === 'student') setCurrentPage('student-dashboard');
    else if (nextProfile.role === 'faculty') setCurrentPage('faculty-dashboard');
    else setCurrentPage('admin-dashboard');

    if (options?.claimedAdminPasscode) {
      showToast('Administrator passcode set and verified for this session.');
    }
  };

  const handleSwitchRole = () => {
    setAuthToken(null);
    setAdminOverview(null);
    setAdminError(null);
    setReverifyPasscode('');
    setReverifyError(null);
    setProfile(null);
    setCurrentPage('login');
    setEstimatedActiveDeskSeconds(0);
    setTimerState(createInitialTimerState(null));
    setBreakState(createInitialBreakState());
  };

  const handleNavigate = (nextPage: PageId) => {
    if (profile && profile.role !== 'administrator' && ADMIN_ONLY_PAGES.has(nextPage)) {
      showToast('Access restricted: Administrator permissions are required.');
      return;
    }
    if (
      profile?.role === 'administrator' &&
      authToken &&
      nextPage === 'admin-dashboard'
    ) {
      void refreshAdminData(authToken);
    }
    setCurrentPage(nextPage);
  };

  // Session Timer Controls
  const handleStartSession = (category: SessionCategory, subcategory: string, title: string) => {
    if (timerState.status !== 'idle') {
      showToast('An active or paused session is already open.');
      return;
    }
    const now = Date.now();
    const sessionId = `sess-${now}-${Math.random().toString(36).slice(2, 6)}`;
    setTimerState({
      sessionId,
      status: 'running',
      category,
      subcategory,
      title,
      startedAtMs: now,
      lastResumedAtMs: now,
      accumulatedMs: 0,
    });
    setNowMs(now);
    setLastInteractionAtMs(now);
    setBreakState((prev) => ({
      ...prev,
      nextBreakAtMs: prev.nextBreakAtMs ?? now + prev.intervalMinutes * 60 * 1000,
    }));
    showToast(`Started ${category} session: "${title}".`);
  };

  const handlePauseSession = () => {
    const now = Date.now();
    setTimerState((prev) => {
      if (prev.status !== 'running') return prev;
      return {
        ...prev,
        status: 'paused',
        accumulatedMs: computeElapsedMs(prev, now),
        lastResumedAtMs: null,
      };
    });
    setNowMs(now);
    showToast('Session paused. Elapsed time preserved.');
  };

  const handleResumeSession = () => {
    const now = Date.now();
    setTimerState((prev) => {
      if (prev.status !== 'paused') return prev;
      return {
        ...prev,
        status: 'running',
        lastResumedAtMs: now,
      };
    });
    setNowMs(now);
    setLastInteractionAtMs(now);
    showToast('Session resumed.');
  };

  const handleEndSession = (): { ok: boolean; message: string } => {
    if (!profile || timerState.status === 'idle' || !timerState.sessionId) {
      return { ok: false, message: 'No active session to save.' };
    }

    const now = Date.now();
    const totalMs = computeElapsedMs(timerState, now);
    const totalSeconds = Math.floor(totalMs / 1000);

    if (totalSeconds < 5) {
      return {
        ok: false,
        message: 'Run the session for at least 5 seconds before saving, or choose Discard.',
      };
    }

    if (savedSessionIdsRef.current.has(timerState.sessionId)) {
      return { ok: false, message: 'This session has already been saved.' };
    }

    savedSessionIdsRef.current.add(timerState.sessionId);

    const mins = Math.max(1, Math.round(totalSeconds / 60));
    const estSittingMins = Math.floor(estimatedActiveDeskSeconds / 60);
    const cleanTitle = timerState.title.trim() || `${timerState.subcategory} Session`;

    const sessionRecord: CompletedSessionRecord = {
      id: timerState.sessionId,
      userKey: activeUserKey,
      role: profile.role,
      category: timerState.category,
      subcategory: timerState.subcategory,
      title: cleanTitle,
      elapsedSeconds: totalSeconds,
      estimatedSittingMinutes: estSittingMins,
      startedAtIso: new Date(timerState.startedAtMs ?? now - totalMs).toISOString(),
      endedAtIso: new Date(now).toISOString(),
      origin: 'session',
    };

    setCompletedSessions((prev) => [sessionRecord, ...prev]);

    appendLog({
      userKey: activeUserKey,
      role: profile.role,
      type: timerState.category === 'work' ? 'work_session' : 'study_session',
      title: cleanTitle,
      details: `${mins} min ${timerState.category} session (${timerState.subcategory})`,
      durationMinutes: mins,
    });

    setTimerState(createInitialTimerState(profile.role));
    showToast(`Saved ${timerState.category} session "${cleanTitle}" (${mins} min).`);
    return { ok: true, message: `Saved ${timerState.category} session "${cleanTitle}" to Activity History.` };
  };

  const handleDiscardSession = () => {
    if (!profile) return;
    setTimerState(createInitialTimerState(profile.role));
    showToast('Active session discarded.');
  };

  // Break Reminder Actions
  const handleChangeInterval = (minutes: number) => {
    const now = Date.now();
    setBreakState((prev) => ({
      ...prev,
      intervalMinutes: minutes,
      breakDue: false,
      dueReason: `Configured ${minutes}-minute interval reached`,
      nextBreakAtMs: now + minutes * 60 * 1000,
    }));
    showToast(`Break interval set to every ${minutes} minutes.`);
  };

  const handleTakeBreak = (durationMinutes: number) => {
    const now = Date.now();
    recoveryLoggedRef.current = null;
    setBreakState((prev) => ({
      ...prev,
      breakDue: false,
      recoveryStatus: 'running',
      recoveryTargetMinutes: durationMinutes,
      recoveryEndsAtMs: now + durationMinutes * 60 * 1000,
    }));
    setNowMs(now);
    showToast(`Started ${durationMinutes}-minute break recovery timer.`);
  };

  const handleFinishRecoveryEarly = () => {
    const now = Date.now();
    if (breakState.recoveryStatus !== 'running') return;
    if (breakState.recoveryEndsAtMs && recoveryLoggedRef.current === breakState.recoveryEndsAtMs) {
      return;
    }
    recoveryLoggedRef.current = breakState.recoveryEndsAtMs ?? now;

    const completedMins = breakState.recoveryTargetMinutes;
    const reason = breakState.dueReason || 'Manual break recovery';
    const published = activities.filter((a) => a.published);
    const currentIdx = published.findIndex((a) => a.id === breakState.suggestedActivityId);
    const nextAct = published[(currentIdx + 1) % Math.max(1, published.length)];

    setBreakState((prev) => ({
      ...prev,
      recoveryStatus: 'idle',
      recoveryEndsAtMs: null,
      breakDue: false,
      dueReason: `Configured ${prev.intervalMinutes}-minute interval reached`,
      nextBreakAtMs: now + prev.intervalMinutes * 60 * 1000,
      suggestedActivityId: nextAct?.id ?? prev.suggestedActivityId,
    }));

    recordBreakOutcome('completed', reason, completedMins);
    showToast(`Completed ${completedMins}-minute break. Sitting counter reset.`);
  };

  const handleCancelRecovery = () => {
    const now = Date.now();
    setBreakState((prev) => ({
      ...prev,
      recoveryStatus: 'idle',
      recoveryEndsAtMs: null,
      nextBreakAtMs: now + prev.intervalMinutes * 60 * 1000,
    }));
    showToast('Break timer cancelled.');
  };

  const handleSnoozeBreak = (minutes: number) => {
    const now = Date.now();
    const reason = breakState.dueReason || `Configured ${breakState.intervalMinutes}-minute interval`;
    recordBreakOutcome('postponed', `${reason} (snoozed ${minutes} min)`);
    setBreakState((prev) => ({
      ...prev,
      breakDue: false,
      dueReason: `Snoozed ${minutes}-minute reminder elapsed`,
      nextBreakAtMs: now + minutes * 60 * 1000,
    }));
    showToast(`Break reminder snoozed for ${minutes} minutes (recorded as postponed).`);
  };

  const handleDismissBreak = () => {
    const now = Date.now();
    const reason = breakState.dueReason || `Configured ${breakState.intervalMinutes}-minute interval`;
    recordBreakOutcome('skipped', `${reason} (dismissed)`);
    setBreakState((prev) => ({
      ...prev,
      breakDue: false,
      dueReason: `Configured ${prev.intervalMinutes}-minute interval reached`,
      nextBreakAtMs: now + prev.intervalMinutes * 60 * 1000,
    }));
    showToast('Break reminder dismissed (recorded as skipped).');
  };

  const handleTriggerTestPreview = () => {
    const now = Date.now();
    setBreakState((prev) => ({
      ...prev,
      breakDue: false,
      recoveryStatus: 'idle',
      recoveryEndsAtMs: null,
      dueReason: 'Manual 10-second break reminder test elapsed',
      nextBreakAtMs: now + 10 * 1000,
    }));
    setNowMs(now);
    showToast('Break reminder test scheduled to fire in 10 seconds.');
  };

  const handleCompleteGuidedActivity = (
    activity: WellnessActivity,
    options: { usedTimer: boolean; notes?: string }
  ) => {
    if (!profile) return;
    const now = Date.now();
    const timeLabel = formatCurrentTime();

    setEstimatedActiveDeskSeconds((prev) => Math.max(0, prev - 15 * 60));
    setBreakState((prev) => ({
      ...prev,
      breakDue: false,
      recoveryStatus: 'idle',
      recoveryEndsAtMs: null,
      nextBreakAtMs: now + prev.intervalMinutes * 60 * 1000,
    }));

    const completedRecord: CompletedActivityRecord = {
      id: `comp-${now}-${Math.random().toString(36).slice(2, 6)}`,
      userKey: activeUserKey,
      role: profile.role,
      activityId: activity.id,
      activityTitle: activity.title,
      category: activity.category,
      durationMinutes: activity.durationMinutes,
      usedTimer: options.usedTimer,
      notes: options.notes,
      completedAtIso: new Date(now).toISOString(),
      timestamp: `Today · ${timeLabel}`,
      origin: 'session',
    };
    setCompletedActivities((prev) => [completedRecord, ...prev]);

    const newRecord: BreakRecord = {
      id: `brk-${now}-${Math.random().toString(36).slice(2, 6)}`,
      userKey: activeUserKey,
      role: profile.role,
      outcome: 'completed',
      reason: `Guided wellness activity: ${activity.title}`,
      suggestedDurationMinutes: activity.durationMinutes,
      actualDurationMinutes: activity.durationMinutes,
      suggestedActivityTitle: activity.title,
      timestamp: `Today · ${timeLabel}`,
      origin: 'session',
    };
    setBreakRecords((prev) => [newRecord, ...prev]);

    appendLog({
      userKey: activeUserKey,
      role: profile.role,
      type: 'stretch_activity',
      title: activity.title,
      details: `Completed ${activity.category}${options.notes ? ` · ${options.notes}` : ''}`,
      durationMinutes: activity.durationMinutes,
    });
    setActiveGuidedActivity(null);
    showToast(`Saved "${activity.title}" to ${profile.displayName}'s completed activities.`);
  };

  const handleAddWater = (amountMl: number, label: string) => {
    if (!profile) return;
    const newEntry: HydrationEntry = {
      id: `hyd-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      userKey: activeUserKey,
      label,
      amountMl,
      dateLabel: 'Today',
      timestamp: formatCurrentTime(),
      origin: 'session',
    };
    setHydrationEntries((prev) => [newEntry, ...prev]);
    appendLog({
      userKey: activeUserKey,
      role: profile.role,
      type: 'hydration',
      title: label,
      details: `Logged ${amountMl} ml hydration intake`,
      amountMl,
    });
    showToast(`Added +${amountMl} ml (${label}) for ${profile.displayName}.`);
  };

  const handleChangePersonalHydrationGoal = (nextGoalMl: number, silent = false) => {
    if (!profile) return;
    setHydrationGoalsByUser((prev) => ({
      ...prev,
      [activeUserKey]: nextGoalMl,
    }));
    if (!silent) {
      showToast(`Personal hydration goal set to ${nextGoalMl} ml for ${profile.displayName}.`);
    }
  };

  const handleSaveAIRecommendation = (result: AIRecommendationResult) => {
    const taggedResult: AIRecommendationResult = profile
      ? { ...result, userKey: activeUserKey }
      : result;
    setAiHistory((prev) => [taggedResult, ...prev]);
    if (profile) {
      appendLog({
        userKey: activeUserKey,
        role: profile.role,
        type: 'ai_checkin',
        title: 'Gemini Wellness Check-in',
        details: result.priorityAction,
      });
    }
    showToast('Generated new Gemini wellness guidance.');
  };

  const handleStartSuggestedActivity = (titleQuery: string) => {
    const q = titleQuery.toLowerCase();
    const match =
      activities.find((a) => a.published && a.title.toLowerCase().includes(q)) ||
      activities.find((a) => a.published);
    if (match) {
      setActiveGuidedActivity(match);
    } else {
      setCurrentPage('wellness-library');
    }
  };

  const handleReverifyAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    setReverifyError(null);
    if (!reverifyPasscode.trim()) {
      setReverifyError('Enter your administrator passcode to continue.');
      return;
    }
    setReverifyBusy(true);
    try {
      const res = await createServerSession({
        role: 'administrator',
        displayName: profile.displayName,
        department: profile.department,
        passcode: reverifyPasscode,
      });
      setAuthToken(res.token);
      setReverifyPasscode('');
      showToast('Administrator session verified.');
    } catch (err: unknown) {
      setReverifyError(
        err instanceof Error ? err.message : 'Unable to verify administrator passcode.'
      );
    } finally {
      setReverifyBusy(false);
    }
  };

  const handleAdminAddAccount = async (
    account: Omit<UserAccount, 'id' | 'joinedDate' | 'origin'>
  ) => {
    if (!authToken) throw new Error('Administrator session expired. Please re-verify.');
    const created = await createAdminAccount(authToken, account);
    setAccounts((prev) => [created, ...prev]);
    const overview = await fetchAdminOverview(authToken);
    setAdminOverview(overview);
    showToast(`Created account for ${created.fullName}.`);
  };

  const handleAdminUpdateAccount = async (
    id: string,
    patch: Partial<Pick<UserAccount, 'fullName' | 'email' | 'role' | 'department' | 'status'>>
  ) => {
    if (!authToken) throw new Error('Administrator session expired. Please re-verify.');
    const updated = await updateAdminAccount(authToken, id, patch);
    setAccounts((prev) => prev.map((a) => (a.id === id ? updated : a)));
    const overview = await fetchAdminOverview(authToken);
    setAdminOverview(overview);
    showToast(`Updated account for ${updated.fullName}.`);
  };

  const handleAdminDeleteAccount = async (id: string) => {
    if (!authToken) throw new Error('Administrator session expired. Please re-verify.');
    await deleteAdminAccount(authToken, id);
    setAccounts((prev) => prev.filter((a) => a.id !== id));
    const overview = await fetchAdminOverview(authToken);
    setAdminOverview(overview);
    showToast('Removed user account.');
  };

  const handleAdminAddActivity = async (
    activity: Omit<WellnessActivity, 'id' | 'origin' | 'imagePath'>
  ) => {
    if (!authToken) throw new Error('Administrator session expired. Please re-verify.');
    const created = await createAdminActivity(authToken, activity);
    setActivities((prev) => [created, ...prev]);
    const overview = await fetchAdminOverview(authToken);
    setAdminOverview(overview);
    showToast(`Added "${created.title}" to the wellness library.`);
  };

  const handleAdminUpdateActivity = async (
    id: string,
    patch: Partial<Omit<WellnessActivity, 'id' | 'origin' | 'imagePath'>>
  ) => {
    if (!authToken) throw new Error('Administrator session expired. Please re-verify.');
    const updated = await updateAdminActivity(authToken, id, patch);
    setActivities((prev) => prev.map((a) => (a.id === id ? updated : a)));
    const overview = await fetchAdminOverview(authToken);
    setAdminOverview(overview);
    showToast(`Updated "${updated.title}".`);
  };

  const handleAdminDeleteActivity = async (id: string) => {
    if (!authToken) throw new Error('Administrator session expired. Please re-verify.');
    await deleteAdminActivity(authToken, id);
    setActivities((prev) => prev.filter((a) => a.id !== id));
    const overview = await fetchAdminOverview(authToken);
    setAdminOverview(overview);
    showToast('Removed activity from wellness library.');
  };

  if (!profile || currentPage === 'login') {
    return (
      <LoginPage
        onEnterWorkspace={handleEnterWorkspace}
        externalNotice={loginNotice}
      />
    );
  }

  // Require fresh in-memory Bearer token for administrator sessions after page reload
  if (profile.role === 'administrator' && !authToken) {
    return (
      <div className="min-h-screen bg-[#F6F8F7] text-[#141F1A] flex items-center justify-center p-4">
        <form
          onSubmit={handleReverifyAdmin}
          className="surface-card w-full max-w-md p-6 sm:p-8 space-y-5"
        >
          <div className="flex items-center gap-3">
            <span className="w-10 h-10 rounded-xl bg-[#EAF4EF] border border-[#CFE2D7] text-[#236347] flex items-center justify-center shrink-0">
              <KeyRound className="w-5 h-5" />
            </span>
            <div>
              <h1 className="text-lg font-semibold text-[#141F1A]">
                Re-verify Administrator Session
              </h1>
              <p className="text-xs text-[#5A6861]">
                Signed in as {profile.displayName}. Enter your passcode to restore admin access.
              </p>
            </div>
          </div>

          {reverifyError && (
            <p className="text-xs text-[#B91C1C] bg-[#FEE2E2] px-3 py-2 rounded-lg">
              {reverifyError}
            </p>
          )}

          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-[#37433D]">Administrator Passcode</span>
            <input
              type="password"
              value={reverifyPasscode}
              onChange={(e) => setReverifyPasscode(e.target.value)}
              autoComplete="current-password"
              placeholder="Enter administrator passcode"
              className="input-field px-3.5 py-2.5"
            />
          </label>

          <div className="flex items-center justify-between gap-3 pt-1">
            <button
              type="button"
              onClick={handleSwitchRole}
              className="px-4 py-2 text-sm font-medium text-[#37433D] bg-white border border-[#D4DDD8] hover:bg-[#F1F5F3] rounded-lg cursor-pointer"
            >
              Switch Role
            </button>
            <button
              type="submit"
              disabled={reverifyBusy}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#2E7D5B] hover:bg-[#24664A] rounded-lg cursor-pointer disabled:opacity-60"
            >
              {reverifyBusy && <Loader2 className="w-4 h-4 animate-spin" />}
              Verify &amp; Continue
            </button>
          </div>
        </form>
      </div>
    );
  }

  // Live derived wall-clock durations
  const elapsedSeconds = Math.floor(computeElapsedMs(timerState, nowMs) / 1000);
  const breakSecondsLeft =
    breakState.breakDue || breakState.nextBreakAtMs === null
      ? 0
      : Math.max(0, Math.ceil((breakState.nextBreakAtMs - nowMs) / 1000));
  const recoverySecondsLeft =
    breakState.recoveryStatus === 'running' && breakState.recoveryEndsAtMs !== null
      ? Math.max(0, Math.ceil((breakState.recoveryEndsAtMs - nowMs) / 1000))
      : 0;
  const idleSeconds = Math.max(0, Math.floor((nowMs - lastInteractionAtMs) / 1000));

  const totalHydrationMl = userHydrationEntries.reduce((sum, item) => sum + item.amountMl, 0);
  const studyWorkMinutesToday = userLogs
    .filter((l) => l.type === 'study_session' || l.type === 'work_session')
    .reduce((sum, l) => sum + (l.durationMinutes ?? 0), 0);

  const completedBreaksToday = userBreakRecords.filter((b) => b.outcome === 'completed').length;
  const completedStretchesToday = userCompletedActivities.length;
  const estimatedSittingMinutes = Math.floor(estimatedActiveDeskSeconds / 60);

  const isUnauthorizedAdminPage =
    profile.role !== 'administrator' && ADMIN_ONLY_PAGES.has(currentPage);
  const fallbackRoleHome: PageId =
    profile.role === 'faculty' ? 'faculty-dashboard' : 'student-dashboard';

  return (
    <Layout
      profile={profile}
      currentPage={currentPage}
      onNavigate={handleNavigate}
      onSwitchRole={handleSwitchRole}
      sessionSeconds={elapsedSeconds}
      sessionStatus={timerState.status}
      breakSecondsLeft={breakSecondsLeft}
      breakDue={breakState.breakDue}
      breakDueReason={breakState.dueReason}
      suggestedBreakMinutes={breakState.suggestedDurationMinutes}
      suggestedActivityTitle={suggestedBreakActivity?.title ?? 'Desk Stretch'}
      onTakeBreakFromBanner={() => {
        handleTakeBreak(breakState.suggestedDurationMinutes);
        handleNavigate('break-reminders');
      }}
      onSnoozeBreakFromBanner={() => handleSnoozeBreak(5)}
      onDismissBreakBanner={handleDismissBreak}
      toastMessage={toastMessage}
      onDismissToast={() => setToastMessage(null)}
    >
      {isUnauthorizedAdminPage ? (
        <div className="surface-card max-w-lg mx-auto p-8 text-center space-y-4 my-8">
          <div className="w-12 h-12 rounded-xl bg-[#FEE2E2] text-[#B91C1C] flex items-center justify-center mx-auto">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <div className="space-y-1.5">
            <h1 className="text-lg font-semibold text-[#141F1A]">403 · Access Restricted</h1>
            <p className="text-sm text-[#5A6861]">
              Administrator permissions are required to view system metrics, user accounts, or wellness library management controls.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setCurrentPage(fallbackRoleHome)}
            className="px-4 py-2 text-sm font-medium text-white bg-[#2E7D5B] hover:bg-[#24664A] rounded-lg cursor-pointer"
          >
            Return to Dashboard
          </button>
        </div>
      ) : (
        <>
          {(currentPage === 'student-dashboard' || currentPage === 'faculty-dashboard') && (
            <RoleDashboardPage
              profile={profile}
              studyWorkMinutesToday={studyWorkMinutesToday}
              sittingMinutesToday={estimatedSittingMinutes}
              idleMinutes={Math.floor(idleSeconds / 60)}
              breaksTakenToday={completedBreaksToday}
              completedStretchesToday={completedStretchesToday}
              hydrationTotalMl={totalHydrationMl}
              hydrationGoalMl={userHydrationGoalMl}
              hydrationRecordsCount={userHydrationEntries.length}
              sessionSeconds={elapsedSeconds}
              sessionRunning={timerState.status === 'running'}
              sessionLabel={timerState.title}
              breakSecondsLeft={breakSecondsLeft}
              logs={userLogs}
              breakRecords={userBreakRecords}
              completedSessions={userCompletedSessions}
              completedActivities={userCompletedActivities}
              activities={activities}
              reminders={userCustomReminders}
              aiHistory={userAiHistory}
              onSaveAIRecommendation={handleSaveAIRecommendation}
              onEnsureToken={ensureAuthToken}
              onNavigate={handleNavigate}
              onStartActivity={setActiveGuidedActivity}
              onQuickWater={(ml) => handleAddWater(ml, 'Quick water glass')}
            />
          )}

          {currentPage === 'session-tracker' && (
            <SessionTrackerPage
              role={profile.role}
              timerState={timerState}
              elapsedSeconds={elapsedSeconds}
              estimatedActiveDeskSeconds={estimatedActiveDeskSeconds}
              idleSeconds={idleSeconds}
              idleThresholdMinutes={idleThresholdMinutes}
              completedSessions={userCompletedSessions}
              onStartSession={handleStartSession}
              onPauseSession={handlePauseSession}
              onResumeSession={handleResumeSession}
              onEndSession={handleEndSession}
              onDiscardSession={handleDiscardSession}
              onUpdateDraftMeta={(patch) =>
                setTimerState((prev) => ({
                  ...prev,
                  ...patch,
                }))
              }
              onChangeIdleThreshold={setIdleThresholdMinutes}
              onAcknowledgeInactivity={() => setLastInteractionAtMs(Date.now())}
            />
          )}

          {currentPage === 'break-reminders' && (
            <BreakReminderPage
              role={profile.role}
              breakState={breakState}
              breakSecondsLeft={breakSecondsLeft}
              recoverySecondsLeft={recoverySecondsLeft}
              soundEnabled={soundEnabled}
              breaksTakenToday={completedBreaksToday}
              suggestedActivity={suggestedBreakActivity}
              breakRecords={userBreakRecords}
              onChangeInterval={handleChangeInterval}
              onChangeSuggestedDuration={(mins) =>
                setBreakState((prev) => ({ ...prev, suggestedDurationMinutes: mins }))
              }
              onToggleSound={() => setSoundEnabled((prev) => !prev)}
              onTakeBreak={handleTakeBreak}
              onFinishRecoveryEarly={handleFinishRecoveryEarly}
              onCancelRecovery={handleCancelRecovery}
              onSnoozeBreak={handleSnoozeBreak}
              onDismissBreak={handleDismissBreak}
              onTriggerTestPreview={handleTriggerTestPreview}
              onStartSuggestedActivity={setActiveGuidedActivity}
            />
          )}

          {currentPage === 'wellness-library' && (
            <WellnessLibraryPage
              displayName={profile.displayName}
              activities={activities}
              completedActivities={userCompletedActivities}
              onStartActivity={setActiveGuidedActivity}
            />
          )}

          {currentPage === 'hydration-tracker' && (
            <HydrationTrackerPage
              displayName={profile.displayName}
              entries={userHydrationEntries}
              goalMl={userHydrationGoalMl}
              onChangeGoal={handleChangePersonalHydrationGoal}
              onAddWater={handleAddWater}
              onDeleteEntry={(id) => {
                setHydrationEntries((prev) => prev.filter((item) => item.id !== id));
                showToast('Removed hydration record.');
              }}
            />
          )}

          {currentPage === 'custom-reminders' && (
            <CustomRemindersPage
              displayName={profile.displayName}
              reminders={userCustomReminders}
              soundEnabled={soundEnabled}
              onAddReminder={(rem) => {
                setCustomReminders((prev) => [
                  {
                    ...rem,
                    id: `rem-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
                    userKey: activeUserKey,
                    origin: 'session',
                  },
                  ...prev,
                ]);
                showToast(`Added reminder "${rem.title}" for ${profile.displayName}.`);
              }}
              onUpdateReminder={(id, patch) => {
                setCustomReminders((prev) =>
                  prev.map((item) => (item.id === id ? { ...item, ...patch } : item))
                );
                showToast('Updated custom reminder.');
              }}
              onDeleteReminder={(id) => {
                setCustomReminders((prev) => prev.filter((item) => item.id !== id));
                showToast('Deleted custom reminder.');
              }}
            />
          )}

          {currentPage === 'ai-recommendations' && (
            <AIRecommendationsPage
              profile={profile}
              studyWorkMinutesToday={studyWorkMinutesToday}
              sittingMinutesToday={estimatedSittingMinutes}
              idleMinutes={Math.floor(idleSeconds / 60)}
              breakRecords={userBreakRecords}
              completedSessions={userCompletedSessions}
              completedActivities={userCompletedActivities}
              hydrationMl={totalHydrationMl}
              hydrationGoalMl={userHydrationGoalMl}
              hydrationRecordsCount={userHydrationEntries.length}
              activities={activities}
              recommendationsHistory={userAiHistory}
              onEnsureToken={ensureAuthToken}
              onSaveRecommendation={handleSaveAIRecommendation}
              onDeleteRecommendation={(id) => {
                setAiHistory((prev) => prev.filter((item) => item.id !== id));
                showToast('Removed saved Gemini guidance.');
              }}
              onStartSuggestedActivity={handleStartSuggestedActivity}
            />
          )}

          {currentPage === 'activity-history' && (
            <ActivityHistoryPage
              role={profile.role}
              logs={userLogs}
              onDeleteLog={(id) => {
                setLogs((prev) => prev.filter((item) => item.id !== id));
                showToast('Deleted activity record.');
              }}
            />
          )}

          {currentPage === 'admin-dashboard' && profile.role === 'administrator' && (
            <AdminDashboardPage
              overview={adminOverview}
              accounts={accounts}
              activities={activities}
              loading={adminLoading}
              error={adminError}
              onRefresh={() => {
                if (authToken) void refreshAdminData(authToken);
              }}
              onNavigate={handleNavigate}
            />
          )}

          {currentPage === 'account-management' && profile.role === 'administrator' && (
            <AccountManagementPage
              accounts={accounts}
              currentAdminName={profile.displayName}
              onAddAccount={handleAdminAddAccount}
              onUpdateAccount={handleAdminUpdateAccount}
              onDeleteAccount={handleAdminDeleteAccount}
            />
          )}

          {currentPage === 'wellness-management' && profile.role === 'administrator' && (
            <WellnessManagementPage
              activities={activities}
              onAddActivity={handleAdminAddActivity}
              onUpdateActivity={handleAdminUpdateActivity}
              onDeleteActivity={handleAdminDeleteActivity}
            />
          )}
        </>
      )}

      <GuidedActivityModal
        activity={activeGuidedActivity}
        onClose={() => setActiveGuidedActivity(null)}
        onComplete={handleCompleteGuidedActivity}
      />
    </Layout>
  );
}

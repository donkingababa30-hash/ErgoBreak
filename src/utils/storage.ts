import {
  ActiveSessionProfile,
  ActiveTimerState,
  ActivityLogEntry,
  AIRecommendationResult,
  BreakRecord,
  BreakTimerState,
  CompletedActivityRecord,
  CompletedSessionRecord,
  CustomReminder,
  HydrationEntry,
  PageId,
  UserAccount,
  WellnessActivity,
} from '../types/ergobreak';

const STORAGE_KEY = 'ergobreak_workspace_state_v4';

export interface PersistedWorkspaceState {
  profile: ActiveSessionProfile | null;
  currentPage: PageId;
  timerState: ActiveTimerState;
  breakState: BreakTimerState;
  estimatedActiveDeskSeconds: number;
  lastInteractionAtMs: number;
  idleThresholdMinutes: number;
  soundEnabled: boolean;
  hydrationGoalsByUser: Record<string, number>;
  completedSessions: CompletedSessionRecord[];
  completedActivities: CompletedActivityRecord[];
  breakRecords: BreakRecord[];
  logs: ActivityLogEntry[];
  hydrationEntries: HydrationEntry[];
  customReminders: CustomReminder[];
  activities: WellnessActivity[];
  accounts: UserAccount[];
  aiHistory: AIRecommendationResult[];
}

export function computeElapsedMs(timer: ActiveTimerState, nowMs: number = Date.now()): number {
  if (timer.status === 'idle') return 0;
  if (timer.status === 'running' && timer.lastResumedAtMs !== null) {
    return Math.max(0, timer.accumulatedMs + Math.max(0, nowMs - timer.lastResumedAtMs));
  }
  return Math.max(0, timer.accumulatedMs);
}

export function loadWorkspaceState(): Partial<PersistedWorkspaceState> | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;
    return parsed as Partial<PersistedWorkspaceState>;
  } catch {
    return null;
  }
}

export function saveWorkspaceState(state: PersistedWorkspaceState): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota / private mode restrictions gracefully
  }
}

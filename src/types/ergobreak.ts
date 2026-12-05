export type UserRole = 'student' | 'faculty' | 'administrator';

export type PageId =
  | 'login'
  | 'student-dashboard'
  | 'faculty-dashboard'
  | 'session-tracker'
  | 'break-reminders'
  | 'wellness-library'
  | 'hydration-tracker'
  | 'custom-reminders'
  | 'ai-recommendations'
  | 'activity-history'
  | 'admin-dashboard'
  | 'account-management'
  | 'wellness-management';

export type DataOrigin = 'sample' | 'session';

export type StretchCategory =
  | 'Neck Stretches'
  | 'Shoulder Stretches'
  | 'Wrist Stretches'
  | 'Back Stretches'
  | 'Standing Exercises'
  | 'Eye-Rest Exercises'
  | 'Short Walking Activities';

export interface WellnessActivity {
  id: string;
  title: string;
  category: StretchCategory;
  durationMinutes: number;
  difficulty: 'Gentle' | 'Moderate';
  targetArea: string;
  ergonomicBenefit: string;
  steps: string[];
  imagePath: string;
  published: boolean;
  origin: DataOrigin;
}

export interface CompletedActivityRecord {
  id: string;
  userKey: string;
  role: UserRole;
  activityId: string;
  activityTitle: string;
  category: StretchCategory;
  durationMinutes: number;
  usedTimer: boolean;
  notes?: string;
  completedAtIso: string;
  timestamp: string;
  origin: DataOrigin;
}

export type ActivityLogType =
  | 'study_session'
  | 'work_session'
  | 'movement_break'
  | 'stretch_activity'
  | 'hydration'
  | 'ai_checkin';

export interface ActivityLogEntry {
  id: string;
  userKey?: string;
  role: UserRole;
  type: ActivityLogType;
  title: string;
  details: string;
  durationMinutes?: number;
  amountMl?: number;
  timestamp: string;
  origin: DataOrigin;
}

export type SessionCategory = 'study' | 'work';
export type SessionTimerStatus = 'idle' | 'running' | 'paused';

export interface ActiveTimerState {
  sessionId: string | null;
  status: SessionTimerStatus;
  category: SessionCategory;
  subcategory: string;
  title: string;
  startedAtMs: number | null;
  lastResumedAtMs: number | null;
  accumulatedMs: number;
}

export interface CompletedSessionRecord {
  id: string;
  userKey?: string;
  role: UserRole;
  category: SessionCategory;
  subcategory: string;
  title: string;
  elapsedSeconds: number;
  estimatedSittingMinutes: number;
  startedAtIso: string;
  endedAtIso: string;
  origin: DataOrigin;
}

export type BreakOutcome = 'completed' | 'postponed' | 'skipped';

export interface BreakRecord {
  id: string;
  userKey?: string;
  role: UserRole;
  outcome: BreakOutcome;
  reason: string;
  suggestedDurationMinutes: number;
  actualDurationMinutes?: number;
  suggestedActivityTitle: string;
  timestamp: string;
  origin: DataOrigin;
}

export interface BreakTimerState {
  intervalMinutes: number;
  nextBreakAtMs: number | null;
  breakDue: boolean;
  dueReason: string;
  suggestedDurationMinutes: number;
  suggestedActivityId: string;
  recoveryStatus: 'idle' | 'running';
  recoveryEndsAtMs: number | null;
  recoveryTargetMinutes: number;
}

export interface HydrationEntry {
  id: string;
  userKey: string;
  label: string;
  amountMl: number;
  dateLabel: string;
  timestamp: string;
  origin: DataOrigin;
}

export type ReminderCategory =
  | 'Drinking Water'
  | 'Eating Meals'
  | 'Taking Breaks'
  | 'Stretching Activities'
  | 'Other Wellness';

export type ReminderRecurrence =
  | 'Daily'
  | 'Weekdays'
  | 'Every 45 min'
  | 'Every 2 hours'
  | 'Custom Days';

export type WeekdayKey = 'Mon' | 'Tue' | 'Wed' | 'Thu' | 'Fri' | 'Sat' | 'Sun';

export interface CustomReminder {
  id: string;
  userKey: string;
  title: string;
  category: ReminderCategory;
  scheduledTime: string;
  recurrence: ReminderRecurrence;
  daysOfWeek: WeekdayKey[];
  notes: string;
  enabled: boolean;
  origin: DataOrigin;
}

export interface UserAccount {
  id: string;
  fullName: string;
  email: string;
  role: UserRole;
  department: string;
  status: 'Active' | 'Inactive';
  joinedDate: string;
  origin: DataOrigin;
}

export interface AIRecommendationItem {
  title: string;
  category: string;
  explanation: string;
  suggestedAction: string;
  durationMinutes: number;
  reason: string;
  suggestedActivityTitle: string;
}

export interface AIStructuredHighlight {
  title: string;
  explanation: string;
  suggestedAction: string;
  durationMinutes?: number;
  reason: string;
}

export interface AIWeeklyInsights {
  overview: string;
  observedPatterns: string[];
  incompleteDataNotice: string;
}

export interface AIRecommendationResult {
  id: string;
  userKey?: string;
  generatedAt: string;
  model: string;
  summary: string;
  dataCompletenessNote: string;
  priorityAction: string;
  breakSuggestion: AIStructuredHighlight;
  hydrationGuidance: AIStructuredHighlight;
  weeklyInsights: AIWeeklyInsights;
  recommendations: AIRecommendationItem[];
  postureAndSafetyNote: string;
}

export interface ActiveSessionProfile {
  role: UserRole;
  displayName: string;
  department: string;
}

export function getUserKey(profile: Pick<ActiveSessionProfile, 'role' | 'displayName'>): string {
  const cleanName = profile.displayName.trim().toLowerCase() || profile.role;
  return `${profile.role}:${cleanName}`;
}

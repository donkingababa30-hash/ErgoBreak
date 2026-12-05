import {
  ActiveSessionProfile,
  AIRecommendationResult,
  BreakRecord,
  CompletedActivityRecord,
  CompletedSessionRecord,
  WellnessActivity,
} from '../types/ergobreak';

export interface WellnessRecommendContext {
  profile: ActiveSessionProfile;
  studyWorkMinutesToday: number;
  sittingMinutesToday: number;
  idleMinutes: number;
  breakRecords: BreakRecord[];
  completedSessions: CompletedSessionRecord[];
  completedActivities: CompletedActivityRecord[];
  hydrationMl: number;
  hydrationGoalMl: number;
  hydrationRecordsCount: number;
  activities: WellnessActivity[];
  focusContext: string;
  discomfortArea: string;
  energyLevel: string;
}

export function buildWeeklySummaryPayload(
  role: ActiveSessionProfile['role'],
  todayFocusMinutes: number,
  todayRecoveryCount: number
) {
  const sampleWeek =
    role === 'faculty'
      ? [
          { day: 'Mon', focusMinutes: 190, recoveryCount: 5, source: 'sample_baseline' },
          { day: 'Tue', focusMinutes: 220, recoveryCount: 6, source: 'sample_baseline' },
          { day: 'Wed', focusMinutes: 175, recoveryCount: 4, source: 'sample_baseline' },
          { day: 'Thu', focusMinutes: 210, recoveryCount: 6, source: 'sample_baseline' },
          { day: 'Fri', focusMinutes: 155, recoveryCount: 4, source: 'sample_baseline' },
          { day: 'Sat', focusMinutes: 60, recoveryCount: 2, source: 'sample_baseline' },
        ]
      : [
          { day: 'Mon', focusMinutes: 145, recoveryCount: 4, source: 'sample_baseline' },
          { day: 'Tue', focusMinutes: 180, recoveryCount: 5, source: 'sample_baseline' },
          { day: 'Wed', focusMinutes: 120, recoveryCount: 3, source: 'sample_baseline' },
          { day: 'Thu', focusMinutes: 205, recoveryCount: 6, source: 'sample_baseline' },
          { day: 'Fri', focusMinutes: 165, recoveryCount: 4, source: 'sample_baseline' },
          { day: 'Sat', focusMinutes: 90, recoveryCount: 3, source: 'sample_baseline' },
        ];

  return [
    ...sampleWeek,
    {
      day: 'Today',
      focusMinutes: todayFocusMinutes,
      recoveryCount: todayRecoveryCount,
      source: 'recorded',
    },
  ];
}

export async function requestGeminiWellnessInsights(
  ctx: WellnessRecommendContext,
  token: string
): Promise<AIRecommendationResult> {
  const breaksTakenToday = ctx.breakRecords.filter((b) => b.outcome === 'completed').length;
  const breaksPostponedToday = ctx.breakRecords.filter((b) => b.outcome === 'postponed').length;
  const breaksSkippedToday = ctx.breakRecords.filter((b) => b.outcome === 'skipped').length;

  const recentSessions = ctx.completedSessions.slice(0, 6).map((s) => ({
    title: s.title,
    category: s.category,
    durationMinutes: Math.max(1, Math.round(s.elapsedSeconds / 60)),
    estimatedSittingMinutes: s.estimatedSittingMinutes,
    origin: s.origin,
  }));

  const completedStretches = ctx.completedActivities.slice(0, 8).map((a) => ({
    title: a.activityTitle,
    category: a.category,
    durationMinutes: a.durationMinutes,
    origin: a.origin,
  }));

  const weeklySummary = buildWeeklySummaryPayload(
    ctx.profile.role,
    ctx.studyWorkMinutesToday,
    breaksTakenToday + ctx.completedActivities.length
  );

  const availableActivities = ctx.activities
    .filter((a) => a.published)
    .slice(0, 18)
    .map((a) => ({
      title: a.title,
      category: a.category,
      durationMinutes: a.durationMinutes,
    }));

  const response = await fetch('/api/wellness/recommend', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      role: ctx.profile.role,
      displayName: ctx.profile.displayName,
      studyWorkMinutesToday: ctx.studyWorkMinutesToday,
      sittingMinutes: ctx.sittingMinutesToday,
      idleMinutes: ctx.idleMinutes,
      breaksTakenToday,
      breaksPostponedToday,
      breaksSkippedToday,
      hydrationMl: ctx.hydrationMl,
      hydrationGoalMl: ctx.hydrationGoalMl,
      hydrationRecordsCount: ctx.hydrationRecordsCount,
      recentSessions,
      completedStretches,
      weeklySummary,
      focusContext: ctx.focusContext,
      discomfortArea: ctx.discomfortArea,
      energyLevel: ctx.energyLevel,
      availableActivities,
    }),
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(
      typeof data?.error === 'string' && data.error
        ? data.error
        : 'Unable to fetch Gemini wellness recommendations.'
    );
  }

  return {
    id: `ai-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
    generatedAt: data.generatedAt || new Date().toISOString(),
    model: data.model || 'gemini-4-hydrogen',
    summary: data.summary,
    dataCompletenessNote: data.dataCompletenessNote,
    priorityAction: data.priorityAction,
    breakSuggestion: data.breakSuggestion,
    hydrationGuidance: data.hydrationGuidance,
    weeklyInsights: data.weeklyInsights,
    recommendations: Array.isArray(data.recommendations) ? data.recommendations : [],
    postureAndSafetyNote: data.postureAndSafetyNote,
  };
}

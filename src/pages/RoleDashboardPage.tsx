import { useRef, useState } from 'react';
import {
  ArrowRight,
  Bell,
  ChevronDown,
  ChevronUp,
  Clock,
  Droplets,
  Dumbbell,
  Plus,
  Sparkles,
  Timer,
} from 'lucide-react';
import { DataOriginTag } from '../components/DataOriginTag';
import { EmptyState } from '../components/EmptyState';
import { MetricCard } from '../components/MetricCard';
import { PageHeader } from '../components/PageHeader';
import { WeeklyActivityChart } from '../components/WeeklyActivityChart';
import {
  ActiveSessionProfile,
  ActivityLogEntry,
  AIRecommendationResult,
  BreakRecord,
  CompletedActivityRecord,
  CompletedSessionRecord,
  CustomReminder,
  PageId,
  WellnessActivity,
} from '../types/ergobreak';
import { formatMinutesReadable, formatSecondsClock } from '../utils/sound';
import { requestGeminiWellnessInsights } from '../utils/wellnessApi';

interface RoleDashboardPageProps {
  profile: ActiveSessionProfile;
  studyWorkMinutesToday: number;
  sittingMinutesToday: number;
  idleMinutes: number;
  breaksTakenToday: number;
  completedStretchesToday: number;
  hydrationTotalMl: number;
  hydrationGoalMl: number;
  hydrationRecordsCount: number;
  sessionSeconds: number;
  sessionRunning: boolean;
  sessionLabel: string;
  breakSecondsLeft: number;
  logs: ActivityLogEntry[];
  breakRecords: BreakRecord[];
  completedSessions: CompletedSessionRecord[];
  completedActivities: CompletedActivityRecord[];
  activities: WellnessActivity[];
  reminders: CustomReminder[];
  aiHistory: AIRecommendationResult[];
  onSaveAIRecommendation: (result: AIRecommendationResult) => void;
  onEnsureToken: () => Promise<string>;
  onNavigate: (page: PageId) => void;
  onStartActivity: (activity: WellnessActivity) => void;
  onQuickWater: (ml: number) => void;
}

export function RoleDashboardPage({
  profile,
  studyWorkMinutesToday,
  sittingMinutesToday,
  idleMinutes,
  breaksTakenToday,
  completedStretchesToday,
  hydrationTotalMl,
  hydrationGoalMl,
  hydrationRecordsCount,
  sessionSeconds,
  sessionRunning,
  sessionLabel,
  breakSecondsLeft,
  logs,
  breakRecords,
  completedSessions,
  completedActivities,
  activities,
  reminders,
  aiHistory,
  onSaveAIRecommendation,
  onEnsureToken,
  onNavigate,
  onStartActivity,
  onQuickWater,
}: RoleDashboardPageProps) {
  const isFaculty = profile.role === 'faculty';
  const roleLogs = logs.slice(0, 5);
  const upcomingReminders = reminders.filter((r) => r.enabled).slice(0, 4);
  const featuredActivities = activities.filter((a) => a.published).slice(0, 3);

  const liveSessionMins = Math.floor(sessionSeconds / 60);
  const totalFocusMinutes = studyWorkMinutesToday + liveSessionMins;
  const totalSittingMinutes = sittingMinutesToday;
  const hydrationPct = Math.min(
    100,
    Math.round((hydrationTotalMl / Math.max(1, hydrationGoalMl)) * 100)
  );

  const [quickAiLoading, setQuickAiLoading] = useState(false);
  const [quickAiError, setQuickAiError] = useState<string | null>(null);
  const [showRecentActivity, setShowRecentActivity] = useState(true);
  const quickAiInFlightRef = useRef(false);
  const latestAi = aiHistory[0] ?? null;

  const handleQuickGeminiTip = async () => {
    if (quickAiInFlightRef.current || quickAiLoading) return;
    quickAiInFlightRef.current = true;
    setQuickAiLoading(true);
    setQuickAiError(null);
    try {
      const token = await onEnsureToken();
      const result = await requestGeminiWellnessInsights(
        {
          profile,
          studyWorkMinutesToday: totalFocusMinutes,
          sittingMinutesToday: totalSittingMinutes,
          idleMinutes,
          breakRecords,
          completedSessions,
          completedActivities,
          hydrationMl: hydrationTotalMl,
          hydrationGoalMl,
          hydrationRecordsCount,
          activities,
          focusContext: sessionLabel,
          discomfortArea: 'General preventative check-in',
          energyLevel: 'Moderate',
        },
        token
      );
      onSaveAIRecommendation(result);
    } catch (err: unknown) {
      setQuickAiError(
        err instanceof Error ? err.message : 'Network error requesting Gemini guidance.'
      );
    } finally {
      quickAiInFlightRef.current = false;
      setQuickAiLoading(false);
    }
  };

  return (
    <div className="space-y-7">
      <PageHeader
        title={isFaculty ? `Welcome back, ${profile.displayName}` : `Hello, ${profile.displayName}`}
        description={
          isFaculty
            ? 'Pace lecture preparation, grading, and virtual meetings with regular movement recovery aligned with SDG 3.'
            : 'Balance focused coursework and screen study blocks with movement breaks, stretches, and steady hydration.'
        }
        actions={
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => onNavigate('session-tracker')}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#2E7D5B] hover:bg-[#24664A] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Timer className="w-4 h-4" />
              {sessionRunning ? 'Manage Session' : isFaculty ? 'Start Work Block' : 'Start Study Block'}
            </button>
            <button
              type="button"
              onClick={() => onNavigate('ai-recommendations')}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-[#236347] bg-[#EAF4EF] hover:bg-[#DCECE4] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Sparkles className="w-4 h-4" />
              AI Advisor
            </button>
          </div>
        }
      />

      {/* Row 1: Core Today Metrics + Dedicated Water Intake Progress Card */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCard
          label={isFaculty ? "Today's Work Duration" : "Today's Study Duration"}
          value={formatMinutesReadable(totalFocusMinutes)}
          detail={
            sessionRunning
              ? `Live timer running (${formatSecondsClock(sessionSeconds)})`
              : 'Combined logged blocks & active session'
          }
          icon={Timer}
          accentTone="sage"
          onClick={() => onNavigate('session-tracker')}
          actionLabel="Open timer"
        />
        <MetricCard
          label="Estimated Sitting Time"
          value={formatMinutesReadable(totalSittingMinutes)}
          detail={
            totalSittingMinutes >= 90
              ? 'Extended sitting — consider a movement break'
              : 'Resets continuous stretch counter on break'
          }
          icon={Clock}
          accentTone={totalSittingMinutes >= 90 ? 'amber' : 'default'}
          onClick={() => onNavigate('session-tracker')}
          actionLabel="View inactivity"
        />
        <MetricCard
          label="Completed Breaks"
          value={String(breaksTakenToday)}
          detail={`Next reminder in ${formatSecondsClock(breakSecondsLeft)}`}
          icon={Clock}
          accentTone="sage"
          onClick={() => onNavigate('break-reminders')}
          actionLabel="Break settings"
        />
        <MetricCard
          label="Stretching Activities"
          value={String(completedStretchesToday)}
          detail="Completed desk stretches & eye resets today"
          icon={Dumbbell}
          accentTone="sage"
          onClick={() => onNavigate('wellness-library')}
          actionLabel="Browse stretches"
        />
      </section>

      {/* Row 2: Water Intake Progress Bar Card + Quick Session Bar */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <div className="lg:col-span-5 surface-card p-5 sm:p-6 flex flex-col justify-between gap-4">
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-0.5">
              <div className="flex items-center gap-2 text-xs font-medium text-[#236347]">
                <Droplets className="w-4 h-4" />
                <span>Water Intake Progress</span>
              </div>
              <div className="text-2xl font-semibold font-mono tabular-nums text-[#141F1A]">
                {hydrationTotalMl}{' '}
                <span className="text-sm font-normal text-[#5A6861]">/ {hydrationGoalMl} ml</span>
              </div>
            </div>
            <span className="text-sm font-semibold font-mono tabular-nums text-[#2E7D5B]">
              {hydrationPct}%
            </span>
          </div>

          <div className="space-y-2">
            <div className="h-2.5 w-full bg-[#EEF2F0] rounded-full overflow-hidden">
              <div
                className="h-full bg-[#2E7D5B] transition-all duration-200"
                style={{ width: `${hydrationPct}%` }}
              />
            </div>
            <div className="flex items-center justify-between gap-2 pt-1">
              <button
                type="button"
                onClick={() => onQuickWater(250)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#236347] bg-[#EAF4EF] hover:bg-[#DCECE4] rounded-lg transition-colors cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                Add 250 ml Glass
              </button>
              <button
                type="button"
                onClick={() => onNavigate('hydration-tracker')}
                className="text-xs font-medium text-[#526059] hover:text-[#141F1A] cursor-pointer whitespace-nowrap"
              >
                Open Tracker
              </button>
            </div>
          </div>
        </div>

        {/* Upcoming Reminders Card */}
        <div className="lg:col-span-7 surface-card p-5 sm:p-6 flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <Bell className="w-4 h-4 text-[#2E7D5B]" />
              <h2 className="text-base font-semibold text-[#141F1A]">Upcoming Reminders</h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('custom-reminders')}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#2E7D5B] hover:text-[#236347] cursor-pointer whitespace-nowrap"
            >
              Manage Reminders
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {upcomingReminders.length === 0 ? (
            <p className="text-xs text-[#5A6861] py-2">
              No active custom reminders scheduled. Add one in Custom Reminders to stay consistent.
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {upcomingReminders.map((rem) => (
                <button
                  key={rem.id}
                  type="button"
                  onClick={() => onNavigate('custom-reminders')}
                  className="w-full text-left px-3.5 py-2.5 rounded-lg bg-[#F6F8F7] border border-[#E3E9E5] hover:border-[#B9CBC1] hover:bg-[#EFF4F1] transition-colors flex items-center justify-between gap-3 cursor-pointer"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[#141F1A] truncate">{rem.title}</p>
                    <p className="text-[11px] text-[#5A6861] truncate">
                      {rem.category} · {rem.recurrence}
                    </p>
                  </div>
                  <span className="text-xs font-mono tabular-nums font-medium text-[#236347] shrink-0">
                    {rem.scheduledTime}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Row 3: Weekly Activity Chart + Gemini Wellness Recommendations */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7">
          <WeeklyActivityChart
            role={profile.role}
            todayFocusMinutes={totalFocusMinutes}
            todayRecoveryCount={breaksTakenToday + completedStretchesToday}
          />
        </div>

        <div className="lg:col-span-5 surface-card p-6 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-0.5">
              <div className="flex items-center gap-1.5 text-xs font-medium text-[#2E7D5B]">
                <Sparkles className="w-3.5 h-3.5" />
                <span>Gemini Wellness Recommendations</span>
              </div>
              <h2 className="text-base font-semibold text-[#141F1A]">
                {latestAi ? 'Latest Personalized Guidance' : 'Check In With Gemini'}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('ai-recommendations')}
              className="text-xs font-medium text-[#2E7D5B] hover:text-[#236347] whitespace-nowrap cursor-pointer"
            >
              Full Advisor
            </button>
          </div>

          {quickAiError && (
            <p className="text-xs text-[#991B1B] bg-[#FEF2F2] border border-[#FECACA] rounded-lg p-3">
              {quickAiError}
            </p>
          )}

          {quickAiLoading ? (
            <div className="space-y-2.5 animate-pulse py-2">
              <div className="h-4 w-3/4 bg-[#EEF2F0] rounded" />
              <div className="h-16 w-full bg-[#F6F8F7] rounded-lg" />
              <div className="h-4 w-5/6 bg-[#EEF2F0] rounded" />
            </div>
          ) : latestAi ? (
            <div className="space-y-3">
              <div className="p-3.5 rounded-lg bg-[#EAF4EF] border border-[#CFE2D7] space-y-1">
                <p className="text-[11px] font-semibold text-[#174631]">Priority Step</p>
                <p className="text-xs text-[#141F1A] leading-relaxed">{latestAi.priorityAction}</p>
              </div>
              <p className="text-xs text-[#43524A] leading-relaxed">{latestAi.summary}</p>
              {latestAi.weeklyInsights?.overview && (
                <p className="text-xs text-[#5A6861] leading-relaxed border-t border-[#EEF2F0] pt-2.5">
                  <span className="font-medium text-[#24312B]">Weekly pattern: </span>
                  {latestAi.weeklyInsights.overview}
                </p>
              )}
              <button
                type="button"
                disabled={quickAiLoading}
                onClick={handleQuickGeminiTip}
                className="w-full px-3.5 py-2 text-xs font-medium text-[#236347] bg-[#F6F8F7] border border-[#D4DDD8] hover:bg-[#EAF4EF] disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
              >
                Refresh Recommendation
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              <p className="text-xs text-[#526059] leading-relaxed">
                Generate tailored, non-medical break, posture, and hydration advice based on your {formatMinutesReadable(totalSittingMinutes)} sitting time and {hydrationTotalMl} ml water intake today.
              </p>
              <button
                type="button"
                onClick={handleQuickGeminiTip}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-[#2E7D5B] hover:bg-[#24664A] rounded-lg transition-colors cursor-pointer"
              >
                <Sparkles className="w-4 h-4" />
                Get Gemini Wellness Tip
              </button>
            </div>
          )}
        </div>
      </section>

      {/* Row 4: Recent Activity & Suggested Desk Stretches */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 surface-card overflow-hidden">
          <div className="px-6 py-4 border-b border-[#E3E9E5] flex items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-[#141F1A]">Recent Wellness Activity</h2>
              <p className="text-xs text-[#5A6861]">
                Sample preview entries are separated from records logged in this session
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => onNavigate('activity-history')}
                className="text-xs font-medium text-[#2E7D5B] hover:text-[#236347] whitespace-nowrap cursor-pointer"
              >
                View All
              </button>
              <button
                type="button"
                onClick={() => setShowRecentActivity((prev) => !prev)}
                aria-expanded={showRecentActivity}
                aria-label={showRecentActivity ? 'Collapse recent activity' : 'Expand recent activity'}
                title={showRecentActivity ? 'Collapse recent activity' : 'Expand recent activity'}
                className="w-7 h-7 rounded-md flex items-center justify-center text-[#526059] hover:bg-[#F1F5F3] cursor-pointer"
              >
                {showRecentActivity ? (
                  <ChevronUp className="w-4 h-4" />
                ) : (
                  <ChevronDown className="w-4 h-4" />
                )}
              </button>
            </div>
          </div>

          {!showRecentActivity ? (
            <div className="px-6 py-3.5 text-xs text-[#5A6861] flex items-center justify-between">
              <span>{roleLogs.length} recent record{roleLogs.length === 1 ? '' : 's'} hidden.</span>
              <button
                type="button"
                onClick={() => setShowRecentActivity(true)}
                className="font-medium text-[#2E7D5B] hover:text-[#236347] cursor-pointer"
              >
                Show records
              </button>
            </div>
          ) : roleLogs.length === 0 ? (
            <div className="p-6">
              <EmptyState
                icon={Timer}
                title="No activity records yet"
                description="Start a study/work session, log water intake, or complete a stretch to record your first entry."
                actionLabel="Open Session Tracker"
                onAction={() => onNavigate('session-tracker')}
              />
            </div>
          ) : (
            <div className="divide-y divide-[#EEF2F0]">
              {roleLogs.map((entry) => (
                <div
                  key={entry.id}
                  className="px-6 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 hover:bg-[#FAFBF9] transition-colors"
                >
                  <div className="space-y-0.5 min-w-0">
                    <p className="text-sm font-medium text-[#141F1A] truncate">{entry.title}</p>
                    <p className="text-xs text-[#5A6861] truncate">{entry.details}</p>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <DataOriginTag origin={entry.origin} />
                    <span className="text-xs text-[#6B7770] font-mono tabular-nums">
                      {entry.timestamp}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-5 surface-card overflow-hidden">
          <div className="px-6 py-4 border-b border-[#E3E9E5] flex items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-[#141F1A]">Quick Desk Stretches</h2>
              <p className="text-xs text-[#5A6861]">Guided 1–3 minute recovery exercises</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('wellness-library')}
              className="text-xs font-medium text-[#2E7D5B] hover:text-[#236347] whitespace-nowrap cursor-pointer"
            >
              Full Library
            </button>
          </div>

          <div className="divide-y divide-[#EEF2F0]">
            {featuredActivities.map((act) => (
              <div
                key={act.id}
                className="p-4 sm:px-5 flex items-start justify-between gap-4 hover:bg-[#FAFBF9] transition-colors"
              >
                <div className="space-y-1 min-w-0">
                  <p className="text-xs text-[#5A6861]">
                    {act.category} · {act.durationMinutes} min · {act.difficulty}
                  </p>
                  <h3 className="text-sm font-semibold text-[#141F1A]">{act.title}</h3>
                  <p className="text-xs text-[#526059] leading-relaxed">{act.ergonomicBenefit}</p>
                </div>
                <button
                  type="button"
                  onClick={() => onStartActivity(act)}
                  className="px-3 py-1.5 text-xs font-medium text-[#236347] bg-[#EAF4EF] hover:bg-[#DCECE4] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Guide Me
                </button>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}

import { useState } from 'react';
import {
  Activity,
  ArrowRight,
  BookOpen,
  Clock,
  Droplets,
  Dumbbell,
  GraduationCap,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Timer,
  Users,
} from 'lucide-react';
import { MetricCard } from '../components/MetricCard';
import { PageHeader } from '../components/PageHeader';
import { STRETCH_CATEGORIES } from '../data/sampleData';
import { PageId, UserAccount, WellnessActivity } from '../types/ergobreak';
import { AdminOverviewData } from '../utils/adminApi';

interface AdminDashboardPageProps {
  overview: AdminOverviewData | null;
  accounts: UserAccount[];
  activities: WellnessActivity[];
  loading: boolean;
  error: string | null;
  onRefresh: () => void;
  onNavigate: (page: PageId) => void;
}

export function AdminDashboardPage({
  overview,
  accounts,
  activities,
  loading,
  error,
  onRefresh,
  onNavigate,
}: AdminDashboardPageProps) {
  const [hoveredUsageKey, setHoveredUsageKey] = useState<string | null>(null);
  const [selectedUsageKey, setSelectedUsageKey] = useState<string>('study');

  const totalUsers = overview?.accountsSummary.totalUsers ?? accounts.length;
  const activeUsers =
    overview?.accountsSummary.activeUsers ??
    accounts.filter((a) => a.status === 'Active').length;
  const disabledUsers = overview?.accountsSummary.disabledUsers ?? totalUsers - activeUsers;

  const totalStudents =
    overview?.accountsSummary.totalStudents ??
    accounts.filter((a) => a.role === 'student').length;
  const activeStudents =
    overview?.accountsSummary.activeStudents ??
    accounts.filter((a) => a.role === 'student' && a.status === 'Active').length;

  const totalFaculty =
    overview?.accountsSummary.totalFaculty ??
    accounts.filter((a) => a.role === 'faculty').length;
  const activeFaculty =
    overview?.accountsSummary.activeFaculty ??
    accounts.filter((a) => a.role === 'faculty' && a.status === 'Active').length;

  const totalAdmins =
    overview?.accountsSummary.totalAdministrators ??
    accounts.filter((a) => a.role === 'administrator').length;

  const studySessions = overview?.usageSummary.recordedStudySessions ?? 0;
  const workSessions = overview?.usageSummary.recordedWorkSessions ?? 0;
  const totalSessions = overview?.usageSummary.totalStudyWorkSessions ?? studySessions + workSessions;
  const totalFocusMinutes = overview?.usageSummary.totalStudyWorkMinutes ?? 0;

  const completedBreaks = overview?.usageSummary.completedBreaks ?? 0;
  const postponedBreaks = overview?.usageSummary.postponedBreaks ?? 0;
  const skippedBreaks = overview?.usageSummary.skippedBreaks ?? 0;

  const completedWellnessActivities = overview?.usageSummary.completedWellnessActivities ?? 0;
  const hydrationLogsCount = overview?.usageSummary.hydrationLogsCount ?? 0;
  const hydrationTotalMl = overview?.usageSummary.hydrationTotalMl ?? 0;
  const aiRecommendationsCount = overview?.usageSummary.aiRecommendationsCount ?? 0;

  const publishedActivities =
    overview?.librarySummary.publishedActivities ?? activities.filter((a) => a.published).length;
  const totalActivities = overview?.librarySummary.totalActivities ?? activities.length;

  const categoryRows =
    overview?.librarySummary.categoryBreakdown ??
    STRETCH_CATEGORIES.map((category) => {
      const items = activities.filter((a) => a.category === category);
      return {
        category,
        total: items.length,
        published: items.filter((a) => a.published).length,
      };
    });

  const usageBars = [
    {
      key: 'study',
      label: 'Study Sessions',
      shortLabel: 'Study',
      count: studySessions,
      detail: 'Recorded student study sessions across system records',
      tone: 'bg-[#2E7D5B]',
    },
    {
      key: 'work',
      label: 'Work Sessions',
      shortLabel: 'Work',
      count: workSessions,
      detail: 'Recorded faculty work sessions across system records',
      tone: 'bg-[#3D936D]',
    },
    {
      key: 'breaks',
      label: 'Completed Breaks',
      shortLabel: 'Breaks',
      count: completedBreaks,
      detail: `${postponedBreaks} postponed · ${skippedBreaks} skipped`,
      tone: 'bg-[#236347]',
    },
    {
      key: 'stretches',
      label: 'Wellness Activities',
      shortLabel: 'Stretches',
      count: completedWellnessActivities,
      detail: 'Guided stretches and eye-rest sessions finished',
      tone: 'bg-[#56A580]',
    },
    {
      key: 'hydration',
      label: 'Hydration Logs',
      shortLabel: 'Water',
      count: hydrationLogsCount,
      detail: `${hydrationTotalMl.toLocaleString()} ml recorded total`,
      tone: 'bg-[#6DB895]',
    },
    {
      key: 'ai',
      label: 'Gemini Check-ins',
      shortLabel: 'AI Tips',
      count: aiRecommendationsCount,
      detail: 'Personalized wellness insights generated',
      tone: 'bg-[#8CC9AB]',
    },
  ];

  const maxUsageCount = Math.max(6, ...usageBars.map((b) => b.count));
  const activeUsageKey = hoveredUsageKey ?? selectedUsageKey;
  const selectedUsageBar =
    usageBars.find((b) => b.key === activeUsageKey) ?? usageBars[0];

  const maxCategoryTotal = Math.max(3, ...categoryRows.map((c) => c.total));

  return (
    <div className="space-y-7">
      <PageHeader
        title="Administrator Dashboard"
        description="System-wide usage metrics, registered campus accounts, and wellness activity library management."
        actions={
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={onRefresh}
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium text-[#37433D] bg-white border border-[#D4DDD8] hover:bg-[#F1F5F3] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
              Refresh Stats
            </button>
            <button
              type="button"
              onClick={() => onNavigate('account-management')}
              className="px-4 py-2 text-sm font-medium text-[#1E563C] bg-[#EAF4EF] hover:bg-[#DCECE4] border border-[#CFE2D7] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Manage Users
            </button>
            <button
              type="button"
              onClick={() => onNavigate('wellness-management')}
              className="px-4 py-2 text-sm font-medium text-white bg-[#2E7D5B] hover:bg-[#24664A] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Manage Wellness Library
            </button>
          </div>
        }
      />

      {error && (
        <div
          role="alert"
          className="bg-[#FEE2E2] border border-[#FECACA] text-[#B91C1C] text-xs px-4 py-3 rounded-xl flex items-center justify-between gap-3"
        >
          <span>{error}</span>
          <button
            type="button"
            onClick={onRefresh}
            className="font-semibold underline cursor-pointer shrink-0"
          >
            Retry
          </button>
        </div>
      )}

      {/* Primary System-Wide Metrics (6 explicit system indicators) */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <MetricCard
          label="Total Registered Users"
          value={String(totalUsers)}
          detail={`${activeUsers} active · ${disabledUsers} disabled`}
          icon={Users}
          accentTone="sage"
          onClick={() => onNavigate('account-management')}
          actionLabel="Open directory"
        />
        <MetricCard
          label="Total Registered Students"
          value={String(totalStudents)}
          detail={`${activeStudents} active student accounts`}
          icon={GraduationCap}
          accentTone="sage"
          onClick={() => onNavigate('account-management')}
          actionLabel="View students"
        />
        <MetricCard
          label="Total Registered Faculty Members"
          value={String(totalFaculty)}
          detail={`${activeFaculty} active faculty accounts`}
          icon={BookOpen}
          accentTone="sage"
          onClick={() => onNavigate('account-management')}
          actionLabel="View faculty"
        />
        <MetricCard
          label="Recorded Study & Work Sessions"
          value={String(totalSessions)}
          detail={`${studySessions} study · ${workSessions} work (${totalFocusMinutes} min total)`}
          icon={Timer}
        />
        <MetricCard
          label="Completed Breaks"
          value={String(completedBreaks)}
          detail={`${postponedBreaks} postponed · ${skippedBreaks} skipped`}
          icon={Clock}
          accentTone="sage"
        />
        <MetricCard
          label="Completed Wellness Activities"
          value={String(completedWellnessActivities)}
          detail={`${publishedActivities} of ${totalActivities} library exercises published`}
          icon={Dumbbell}
          accentTone="sage"
          onClick={() => onNavigate('wellness-management')}
          actionLabel="Manage library"
        />
      </section>

      {/* Secondary General Application Usage Summary Strip */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="surface-card p-4 flex items-center gap-3.5">
          <span className="w-10 h-10 rounded-lg bg-[#EAF4EF] text-[#236347] flex items-center justify-center shrink-0">
            <Droplets className="w-4 h-4" />
          </span>
          <div className="min-w-0">
            <p className="text-xs text-[#5A6861]">Recorded Water Intake</p>
            <p className="text-base font-semibold text-[#141F1A] font-mono tabular-nums">
              {hydrationTotalMl.toLocaleString()} ml{' '}
              <span className="text-xs font-normal text-[#5A6861]">
                ({hydrationLogsCount} logs)
              </span>
            </p>
          </div>
        </div>

        <div className="surface-card p-4 flex items-center gap-3.5">
          <span className="w-10 h-10 rounded-lg bg-[#EAF4EF] text-[#236347] flex items-center justify-center shrink-0">
            <Sparkles className="w-4 h-4" />
          </span>
          <div className="min-w-0">
            <p className="text-xs text-[#5A6861]">Gemini AI Recommendations</p>
            <p className="text-base font-semibold text-[#141F1A] font-mono tabular-nums">
              {aiRecommendationsCount}{' '}
              <span className="text-xs font-normal text-[#5A6861]">check-ins generated</span>
            </p>
          </div>
        </div>

        <div className="surface-card p-4 flex items-center gap-3.5">
          <span className="w-10 h-10 rounded-lg bg-[#EAF4EF] text-[#236347] flex items-center justify-center shrink-0">
            <ShieldCheck className="w-4 h-4" />
          </span>
          <div className="min-w-0">
            <p className="text-xs text-[#5A6861]">Access Enforcement</p>
            <p className="text-sm font-semibold text-[#141F1A]">
              Server-Verified Admin RBAC
            </p>
          </div>
        </div>
      </section>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* System-Wide Usage Bar Chart */}
        <div className="lg:col-span-7 surface-card p-6 space-y-5">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-[#141F1A]">
                General Application Usage Statistics
              </h2>
              <p className="text-xs text-[#5A6861]">
                Recorded sessions, movement breaks, stretches, hydration logs, and AI check-ins
              </p>
            </div>
            <span className="text-xs font-mono tabular-nums text-[#236347] font-medium whitespace-nowrap">
              {totalFocusMinutes} focus min
            </span>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 bg-[#F6F8F7] border border-[#E3E9E5] rounded-lg text-xs">
            <span className="font-semibold text-[#141F1A]">{selectedUsageBar.label}</span>
            <span className="font-mono tabular-nums text-[#236347]">
              {selectedUsageBar.count} recorded ·{' '}
              <span className="font-sans text-[#526059]">{selectedUsageBar.detail}</span>
            </span>
          </div>

          <div className="pt-2">
            <div className="grid grid-cols-6 gap-2 sm:gap-3 items-end h-44 border-b border-[#E3E9E5] pb-2">
              {usageBars.map((bar) => {
                const heightPct = Math.max(10, Math.round((bar.count / maxUsageCount) * 100));
                const isSelected = activeUsageKey === bar.key;
                return (
                  <button
                    key={bar.key}
                    type="button"
                    onClick={() => setSelectedUsageKey(bar.key)}
                    onMouseEnter={() => setHoveredUsageKey(bar.key)}
                    onMouseLeave={() => setHoveredUsageKey(null)}
                    onFocus={() => setSelectedUsageKey(bar.key)}
                    aria-pressed={isSelected}
                    className="h-full flex flex-col items-center justify-end gap-1.5 group cursor-pointer focus:outline-none"
                    aria-label={`${bar.label}: ${bar.count}`}
                  >
                    <span
                      className={`text-[11px] font-mono tabular-nums transition-colors ${
                        isSelected
                          ? 'text-[#141F1A] font-semibold'
                          : 'text-[#5A6861] group-hover:text-[#141F1A]'
                      }`}
                    >
                      {bar.count}
                    </span>
                    <div className="w-full max-w-[42px] flex-1 flex items-end">
                      <div
                        className={`w-full rounded-t-md transition-all duration-200 ${bar.tone} ${
                          isSelected ? 'ring-2 ring-[#236347]/30' : 'opacity-85 group-hover:opacity-100'
                        }`}
                        style={{ height: `${heightPct}%` }}
                      />
                    </div>
                  </button>
                );
              })}
            </div>
            <div className="grid grid-cols-6 gap-2 sm:gap-3 pt-2 text-center">
              {usageBars.map((bar) => {
                const isSelected = activeUsageKey === bar.key;
                return (
                  <button
                    key={bar.key}
                    type="button"
                    onClick={() => setSelectedUsageKey(bar.key)}
                    className={`text-[11px] truncate cursor-pointer transition-colors ${
                      isSelected ? 'text-[#174631] font-semibold' : 'text-[#526059] font-medium'
                    }`}
                  >
                    {bar.shortLabel}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Account Distribution & Status Breakdown */}
        <div className="lg:col-span-5 surface-card p-6 space-y-5">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-[#141F1A]">User Directory Breakdown</h2>
              <p className="text-xs text-[#5A6861]">Registered roles and account status</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('account-management')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#2E7D5B] hover:text-[#236347] cursor-pointer whitespace-nowrap"
            >
              Manage Users
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="space-y-4">
            {[
              { label: 'Students', count: totalStudents, active: activeStudents },
              { label: 'Faculty Members', count: totalFaculty, active: activeFaculty },
              {
                label: 'Administrators',
                count: totalAdmins,
                active: overview?.accountsSummary.activeAdministrators ?? totalAdmins,
              },
            ].map((row) => {
              const pct = totalUsers > 0 ? Math.round((row.count / totalUsers) * 100) : 0;
              return (
                <div key={row.label} className="space-y-1.5">
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-medium text-[#24312B]">{row.label}</span>
                    <span className="font-mono tabular-nums text-xs text-[#5A6861]">
                      {row.count} ({pct}%) · {row.active} active
                    </span>
                  </div>
                  <div className="h-2.5 bg-[#EEF2F0] rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#2E7D5B] rounded-full transition-all duration-300"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <div className="pt-4 border-t border-[#EEF2F0] grid grid-cols-2 divide-x divide-[#EEF2F0] text-xs">
            <div className="pr-4">
              <span className="text-[#5A6861]">Active Accounts</span>
              <p className="text-xl font-semibold text-[#236347] font-mono tabular-nums mt-0.5">
                {activeUsers}
              </p>
            </div>
            <div className="pl-4">
              <span className="text-[#5A6861]">Disabled Accounts</span>
              <p className="text-xl font-semibold text-[#43524A] font-mono tabular-nums mt-0.5">
                {disabledUsers}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Wellness Library Category Coverage Chart */}
      <section className="surface-card p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-[#141F1A]">
              Wellness Library Coverage Across All 7 Categories
            </h2>
            <p className="text-xs text-[#5A6861]">
              Published vs total stretching, standing, eye-rest, and walking activities
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('wellness-management')}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#2E7D5B] hover:text-[#236347] cursor-pointer self-start sm:self-auto"
          >
            Edit Library
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-4 pt-1">
          {categoryRows.map((item) => {
            const pubPct = Math.round((item.published / maxCategoryTotal) * 100);
            return (
              <div
                key={item.category}
                className="pb-3 border-b border-[#EEF2F0] space-y-2"
              >
                <div className="flex items-center justify-between gap-3 text-sm">
                  <div className="flex items-center gap-2 font-medium text-[#141F1A] truncate">
                    <Activity className="w-4 h-4 text-[#2E7D5B] shrink-0" />
                    <span className="truncate">{item.category}</span>
                  </div>
                  <span className="text-xs font-mono tabular-nums text-[#43524A] shrink-0">
                    {item.published} published / {item.total} total
                  </span>
                </div>
                <div className="h-2 bg-[#EEF2F0] rounded-full overflow-hidden">
                  <div
                    className="h-full bg-[#2E7D5B] rounded-full transition-all duration-300"
                    style={{ width: `${Math.min(100, Math.max(item.published > 0 ? 12 : 0, pubPct))}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}

import { useEffect, useState } from 'react';
import {
  BellRing,
  CheckCircle2,
  Clock,
  Dumbbell,
  History,
  Play,
  Volume2,
  VolumeX,
  XCircle,
} from 'lucide-react';
import { DataOriginTag } from '../components/DataOriginTag';
import { EmptyState } from '../components/EmptyState';
import { PageHeader } from '../components/PageHeader';
import {
  BreakOutcome,
  BreakRecord,
  BreakTimerState,
  UserRole,
  WellnessActivity,
} from '../types/ergobreak';
import { formatSecondsClock } from '../utils/sound';

interface BreakReminderPageProps {
  role: UserRole;
  breakState: BreakTimerState;
  breakSecondsLeft: number;
  recoverySecondsLeft: number;
  soundEnabled: boolean;
  breaksTakenToday: number;
  suggestedActivity: WellnessActivity | null;
  breakRecords: BreakRecord[];
  onChangeInterval: (minutes: number) => void;
  onChangeSuggestedDuration: (minutes: number) => void;
  onToggleSound: () => void;
  onTakeBreak: (durationMinutes: number) => void;
  onFinishRecoveryEarly: () => void;
  onCancelRecovery: () => void;
  onSnoozeBreak: (minutes: number) => void;
  onDismissBreak: () => void;
  onTriggerTestPreview: () => void;
  onStartSuggestedActivity: (activity: WellnessActivity) => void;
}

const OUTCOME_LABELS: Record<BreakOutcome, string> = {
  completed: 'Completed',
  postponed: 'Postponed (Snoozed)',
  skipped: 'Skipped / Dismissed',
};

export function BreakReminderPage({
  role,
  breakState,
  breakSecondsLeft,
  recoverySecondsLeft,
  soundEnabled,
  breaksTakenToday,
  suggestedActivity,
  breakRecords,
  onChangeInterval,
  onChangeSuggestedDuration,
  onToggleSound,
  onTakeBreak,
  onFinishRecoveryEarly,
  onCancelRecovery,
  onSnoozeBreak,
  onDismissBreak,
  onTriggerTestPreview,
  onStartSuggestedActivity,
}: BreakReminderPageProps) {
  const [customInterval, setCustomInterval] = useState(String(breakState.intervalMinutes));
  const [intervalError, setIntervalError] = useState<string | null>(null);
  const [outcomeFilter, setOutcomeFilter] = useState<'all' | BreakOutcome>('all');

  useEffect(() => {
    setCustomInterval(String(breakState.intervalMinutes));
  }, [breakState.intervalMinutes]);

  const roleRecords = breakRecords.filter((rec) => rec.role === role);
  const visibleRecords = roleRecords.filter(
    (rec) => outcomeFilter === 'all' || rec.outcome === outcomeFilter
  );

  const handleApplyCustomInterval = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = Number(customInterval);
    if (!Number.isFinite(parsed) || parsed < 5 || parsed > 120) {
      setIntervalError('Enter a break interval between 5 and 120 minutes.');
      return;
    }
    setIntervalError(null);
    onChangeInterval(Math.round(parsed));
  };

  return (
    <div className="space-y-7">
      <PageHeader
        title="Break Reminder Interface"
        description="Configure break intervals, respond to active reminders (Take Break, Snooze, Dismiss), and review completed, postponed, and skipped breaks."
        actions={
          <button
            type="button"
            onClick={onToggleSound}
            title={soundEnabled ? 'Mute break notification chime' : 'Enable break notification chime'}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-[#37433D] bg-white border border-[#D4DDD8] hover:bg-[#F1F5F3] rounded-lg transition-colors cursor-pointer whitespace-nowrap"
          >
            {soundEnabled ? <Volume2 className="w-4 h-4 text-[#2E7D5B]" /> : <VolumeX className="w-4 h-4" />}
            {soundEnabled ? 'Chime Enabled' : 'Chime Muted'}
          </button>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Break Reminder Prompt / Active Recovery / Scheduled Countdown */}
        <div className="lg:col-span-7 surface-card p-6 sm:p-8 space-y-6">
          {breakState.recoveryStatus === 'running' ? (
            <div className="space-y-5">
              <div className="space-y-1">
                <p className="text-xs font-semibold text-[#2E7D5B]">Break Recovery Timer Running</p>
                <h2 className="text-xl font-semibold text-[#141F1A]">
                  Step away from your screen and move comfortably
                </h2>
                <p className="text-sm text-[#5A6861]">
                  Stand up, relax your shoulders, hydrate, or follow the suggested stretch below.
                </p>
              </div>

              <div className="py-7 bg-[#F2F8F5] border border-[#CFE2D7] rounded-xl text-center space-y-1">
                <div className="text-5xl font-semibold font-mono tabular-nums text-[#174631]">
                  {formatSecondsClock(recoverySecondsLeft)}
                </div>
                <p className="text-xs text-[#236347]">
                  Target break duration: {breakState.recoveryTargetMinutes} min
                </p>
              </div>

              {suggestedActivity && (
                <div className="p-4 rounded-xl bg-[#FAFBF9] border border-[#E3E9E5] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-0.5">
                    <p className="text-xs text-[#5A6861]">Suggested activity during break</p>
                    <p className="text-sm font-semibold text-[#141F1A]">{suggestedActivity.title}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onStartSuggestedActivity(suggestedActivity)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#236347] bg-[#EAF4EF] hover:bg-[#DCECE4] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Play className="w-3.5 h-3.5" />
                    Guide Stretch
                  </button>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={onFinishRecoveryEarly}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-[#2E7D5B] hover:bg-[#24664A] rounded-lg transition-colors cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  Finish &amp; Log Completed Break
                </button>
                <button
                  type="button"
                  onClick={onCancelRecovery}
                  className="px-4 py-2.5 text-sm font-medium text-[#37433D] bg-white border border-[#D4DDD8] hover:bg-[#F1F5F3] rounded-lg transition-colors cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-6">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="space-y-1">
                  <p className="text-xs font-semibold text-[#2E7D5B]">
                    {breakState.breakDue ? 'Reminder Triggered' : 'Scheduled Break Reminder'}
                  </p>
                  <h2 className="text-xl font-semibold text-[#141F1A]">
                    {breakState.breakDue
                      ? 'Time for a movement and visual recovery break'
                      : 'Next Break Countdown'}
                  </h2>
                </div>
                <span className="text-xs text-[#5A6861] font-mono tabular-nums">
                  {breaksTakenToday} completed today
                </span>
              </div>

              {/* Countdown / Due Banner */}
              <div
                className={`py-6 px-5 rounded-xl border text-center space-y-2 ${
                  breakState.breakDue
                    ? 'bg-[#EAF4EF] border-[#B6D9C7]'
                    : 'bg-[#F6F8F7] border-[#E3E9E5]'
                }`}
              >
                <div className="text-5xl font-semibold font-mono tabular-nums text-[#141F1A]">
                  {formatSecondsClock(breakSecondsLeft)}
                </div>
                <p className="text-xs text-[#43524A]">
                  {breakState.breakDue
                    ? breakState.dueReason
                    : `Next reminder scheduled in ${formatSecondsClock(breakSecondsLeft)} (${breakState.intervalMinutes}-min interval)`}
                </p>
              </div>

              {/* Required Reminder Details Panel */}
              <div className="bg-[#FAFBF9] border border-[#E3E9E5] rounded-xl p-4 sm:p-5 space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div>
                    <span className="text-[#6B7770]">Reason for reminder</span>
                    <p className="font-medium text-[#141F1A] mt-0.5">
                      {breakState.breakDue
                        ? breakState.dueReason
                        : `Configured ${breakState.intervalMinutes}-minute focus cadence`}
                    </p>
                  </div>
                  <div>
                    <span className="text-[#6B7770]">Suggested break duration</span>
                    <div className="flex items-center gap-1.5 mt-1">
                      {[2, 3, 5].map((mins) => (
                        <button
                          key={mins}
                          type="button"
                          onClick={() => onChangeSuggestedDuration(mins)}
                          className={`px-2.5 py-1 text-xs font-mono tabular-nums rounded-md border cursor-pointer transition-colors ${
                            breakState.suggestedDurationMinutes === mins
                              ? 'bg-[#2E7D5B] text-white border-[#2E7D5B]'
                              : 'bg-white text-[#37433D] border-[#D4DDD8] hover:bg-[#F1F5F3]'
                          }`}
                        >
                          {mins} min
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {suggestedActivity && (
                  <div className="pt-3 border-t border-[#E3E9E5] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="space-y-0.5 min-w-0">
                      <div className="flex items-center gap-1.5 text-xs text-[#236347] font-medium">
                        <Dumbbell className="w-3.5 h-3.5 shrink-0" />
                        <span>Suggested wellness activity</span>
                      </div>
                      <p className="text-sm font-semibold text-[#141F1A] truncate">
                        {suggestedActivity.title}
                      </p>
                      <p className="text-xs text-[#5A6861] truncate">
                        {suggestedActivity.category} · {suggestedActivity.durationMinutes} min ·{' '}
                        {suggestedActivity.ergonomicBenefit}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onStartSuggestedActivity(suggestedActivity)}
                      className="px-3 py-1.5 text-xs font-medium text-[#236347] bg-[#EAF4EF] hover:bg-[#DCECE4] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Open Guide
                    </button>
                  </div>
                )}
              </div>

              {/* Action Buttons: Take Break, Snooze, Dismiss */}
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => onTakeBreak(breakState.suggestedDurationMinutes)}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-[#2E7D5B] hover:bg-[#24664A] rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Clock className="w-4 h-4" />
                  Take Break ({breakState.suggestedDurationMinutes} min)
                </button>
                <button
                  type="button"
                  onClick={() => onSnoozeBreak(5)}
                  className="px-4 py-2.5 text-sm font-medium text-[#236347] bg-[#EAF4EF] hover:bg-[#DCECE4] rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                >
                  Snooze 5 Min
                </button>
                <button
                  type="button"
                  onClick={() => onSnoozeBreak(10)}
                  className="px-4 py-2.5 text-sm font-medium text-[#37433D] bg-white border border-[#D4DDD8] hover:bg-[#F1F5F3] rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                >
                  Snooze 10 Min
                </button>
                <button
                  type="button"
                  onClick={onDismissBreak}
                  className="px-4 py-2.5 text-sm font-medium text-[#5A6861] hover:text-[#141F1A] hover:bg-[#F1F5F3] rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                >
                  Dismiss
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Right: Break Interval Settings */}
        <div className="lg:col-span-5 surface-card p-6 space-y-5">
          <div className="space-y-1">
            <h2 className="text-base font-semibold text-[#141F1A]">Configure Break Interval</h2>
            <p className="text-xs text-[#5A6861]">
              Select a preset or enter a custom interval (5–120 minutes).
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            {[25, 45, 50, 60].map((mins) => {
              const active = breakState.intervalMinutes === mins;
              return (
                <button
                  key={mins}
                  type="button"
                  onClick={() => {
                    setCustomInterval(String(mins));
                    setIntervalError(null);
                    onChangeInterval(mins);
                  }}
                  className={`px-4 py-2.5 rounded-lg border text-sm font-medium font-mono tabular-nums transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#EAF4EF] border-[#2E7D5B] text-[#174631]'
                      : 'bg-white border-[#E3E9E5] text-[#37433D] hover:bg-[#F6F8F7]'
                  }`}
                >
                  Every {mins} min
                </button>
              );
            })}
          </div>

          <form onSubmit={handleApplyCustomInterval} className="space-y-2.5 pt-2 border-t border-[#EEF2F0]">
            <label className="block space-y-1">
              <span className="text-xs font-medium text-[#37433D]">Custom interval (minutes)</span>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min={5}
                  max={120}
                  value={customInterval}
                  onChange={(e) => setCustomInterval(e.target.value)}
                  className="input-field px-3 py-2 font-mono tabular-nums"
                />
                <button
                  type="submit"
                  className="px-4 py-2 text-sm font-medium text-white bg-[#2E7D5B] hover:bg-[#24664A] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Apply
                </button>
              </div>
            </label>
            {intervalError && (
              <p className="text-xs text-[#B91C1C]">{intervalError}</p>
            )}
          </form>

          <div className="pt-3 border-t border-[#EEF2F0] space-y-3">
            <div className="space-y-1">
              <h3 className="text-sm font-medium text-[#141F1A]">Test Reminder Trigger</h3>
              <p className="text-xs text-[#5A6861]">
                Schedules a reminder in 10 seconds so you can test the alert banner, chime, Take Break, Snooze, and Dismiss controls.
              </p>
            </div>
            <button
              type="button"
              onClick={onTriggerTestPreview}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-[#37433D] bg-[#F6F8F7] border border-[#D4DDD8] hover:bg-[#ECF1EE] rounded-lg transition-colors cursor-pointer"
            >
              <BellRing className="w-4 h-4 text-[#2E7D5B]" />
              Trigger 10-Second Reminder Test
            </button>
          </div>
        </div>
      </div>

      {/* Break Records Table */}
      <section className="surface-card overflow-hidden">
        <div className="px-6 py-4 border-b border-[#E3E9E5] flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-[#141F1A]">Break Records</h2>
            <p className="text-xs text-[#5A6861]">
              History of completed, postponed (snoozed), and skipped breaks
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1 p-1 bg-[#EEF2F0] rounded-lg">
            {(['all', 'completed', 'postponed', 'skipped'] as const).map((status) => (
              <button
                key={status}
                type="button"
                onClick={() => setOutcomeFilter(status)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer capitalize ${
                  outcomeFilter === status
                    ? 'bg-white text-[#141F1A] shadow-xs'
                    : 'text-[#526059] hover:text-[#141F1A]'
                }`}
              >
                {status}
              </button>
            ))}
          </div>
        </div>

        {visibleRecords.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={History}
              title="No break records match this filter"
              description="Take, snooze, or dismiss a break reminder above to record an event."
              actionLabel={outcomeFilter !== 'all' ? 'Show All Records' : undefined}
              onAction={outcomeFilter !== 'all' ? () => setOutcomeFilter('all') : undefined}
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E3E9E5] bg-[#FAFBF9] text-xs font-medium text-[#5A6861]">
                  <th className="py-3 px-5">Outcome</th>
                  <th className="py-3 px-4">Reason</th>
                  <th className="py-3 px-4">Suggested Activity</th>
                  <th className="py-3 px-4 text-right">Duration</th>
                  <th className="py-3 px-4">Origin</th>
                  <th className="py-3 px-4">Timestamp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF2F0] text-sm">
                {visibleRecords.map((rec) => {
                  const outcomeTone =
                    rec.outcome === 'completed'
                      ? 'text-[#236347] font-semibold'
                      : rec.outcome === 'postponed'
                        ? 'text-[#B45309] font-medium'
                        : 'text-[#6B7770] font-medium';
                  const OutcomeIcon =
                    rec.outcome === 'completed'
                      ? CheckCircle2
                      : rec.outcome === 'postponed'
                        ? Clock
                        : XCircle;
                  return (
                    <tr key={rec.id} className="hover:bg-[#FAFBF9]">
                      <td className={`py-3.5 px-5 text-xs whitespace-nowrap ${outcomeTone}`}>
                        <span className="inline-flex items-center gap-1.5">
                          <OutcomeIcon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          {OUTCOME_LABELS[rec.outcome]}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-xs text-[#24312B]">{rec.reason}</td>
                      <td className="py-3.5 px-4 text-xs text-[#43524A]">
                        {rec.suggestedActivityTitle}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums text-xs text-[#141F1A] whitespace-nowrap">
                        {rec.actualDurationMinutes
                          ? `${rec.actualDurationMinutes} min`
                          : `${rec.suggestedDurationMinutes} min goal`}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <DataOriginTag origin={rec.origin} />
                      </td>
                      <td className="py-3.5 px-4 text-xs text-[#6B7770] font-mono tabular-nums whitespace-nowrap">
                        {rec.timestamp}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

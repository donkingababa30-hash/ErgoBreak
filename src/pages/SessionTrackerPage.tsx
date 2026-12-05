import { useState } from 'react';
import {
  Activity,
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Clock,
  History,
  Info,
  Pause,
  Play,
  Square,
  Trash2,
} from 'lucide-react';
import { DataOriginTag } from '../components/DataOriginTag';
import { EmptyState } from '../components/EmptyState';
import { MetricCard } from '../components/MetricCard';
import { PageHeader } from '../components/PageHeader';
import {
  ActiveTimerState,
  CompletedSessionRecord,
  SessionCategory,
  UserRole,
} from '../types/ergobreak';
import { formatMinutesReadable, formatSecondsClock } from '../utils/sound';

interface SessionTrackerPageProps {
  role: UserRole;
  timerState: ActiveTimerState;
  elapsedSeconds: number;
  estimatedActiveDeskSeconds: number;
  idleSeconds: number;
  idleThresholdMinutes: number;
  completedSessions: CompletedSessionRecord[];
  onStartSession: (category: SessionCategory, subcategory: string, title: string) => void;
  onPauseSession: () => void;
  onResumeSession: () => void;
  onEndSession: () => { ok: boolean; message: string };
  onDiscardSession: () => void;
  onUpdateDraftMeta: (patch: { category?: SessionCategory; subcategory?: string; title?: string }) => void;
  onChangeIdleThreshold: (mins: number) => void;
  onAcknowledgeInactivity: () => void;
}

const SUBCATEGORIES: Record<SessionCategory, string[]> = {
  study: ['Course Study', 'Assignment Writing', 'Coding / Lab Work', 'Exam Review'],
  work: ['Lecture Preparation', 'Student Grading', 'Academic Research', 'Virtual Advising'],
};

export function SessionTrackerPage({
  role,
  timerState,
  elapsedSeconds,
  estimatedActiveDeskSeconds,
  idleSeconds,
  idleThresholdMinutes,
  completedSessions,
  onStartSession,
  onPauseSession,
  onResumeSession,
  onEndSession,
  onDiscardSession,
  onUpdateDraftMeta,
  onChangeIdleThreshold,
  onAcknowledgeInactivity,
}: SessionTrackerPageProps) {
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const isActive = timerState.status !== 'idle';
  const isRunning = timerState.status === 'running';
  const isPaused = timerState.status === 'paused';

  const currentCategory = timerState.category;
  const availableSubcategories = SUBCATEGORIES[currentCategory];
  const activeSubcategory = availableSubcategories.includes(timerState.subcategory)
    ? timerState.subcategory
    : availableSubcategories[0];

  const idleMinutes = Math.floor(idleSeconds / 60);
  const inactivityReached = idleSeconds >= idleThresholdMinutes * 60;
  const estimatedDeskMinutes = Math.floor(estimatedActiveDeskSeconds / 60);

  const roleSessions = completedSessions.filter((s) => s.role === role);

  const handleCategorySwitch = (nextCategory: SessionCategory) => {
    const defaultSub = SUBCATEGORIES[nextCategory][0];
    onUpdateDraftMeta({
      category: nextCategory,
      subcategory: defaultSub,
    });
  };

  const handleStart = () => {
    if (isActive) {
      setFeedback({
        type: 'error',
        text: 'An active or paused session is already open. End or discard it before starting another.',
      });
      return;
    }
    setFeedback(null);
    setConfirmDiscard(false);
    const cleanTitle = timerState.title.trim() || `${activeSubcategory} Session`;
    onStartSession(currentCategory, activeSubcategory, cleanTitle);
  };

  const handleEnd = () => {
    setConfirmDiscard(false);
    const result = onEndSession();
    setFeedback({
      type: result.ok ? 'success' : 'error',
      text: result.message,
    });
  };

  const handleDiscard = () => {
    setConfirmDiscard(false);
    onDiscardSession();
    setFeedback({
      type: 'success',
      text: 'Discarded active timer without saving a duplicate record.',
    });
  };

  return (
    <div className="space-y-7">
      <PageHeader
        title="Study & Work Session Tracker"
        description="Track study or work blocks with wall-clock accuracy, review previous sessions, and monitor browser-based inactivity estimates."
      />

      {feedback && (
        <div
          role={feedback.type === 'error' ? 'alert' : 'status'}
          className={`px-4 py-3 rounded-xl text-sm flex items-center justify-between gap-3 border ${
            feedback.type === 'error'
              ? 'bg-[#FEF2F2] border-[#FECACA] text-[#991B1B]'
              : 'bg-[#EAF4EF] border-[#C5E0D2] text-[#174631]'
          }`}
        >
          <span>{feedback.text}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-xs font-medium underline cursor-pointer shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Main Session Timer */}
        <div className="lg:col-span-7 surface-card p-6 sm:p-8 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs font-medium text-[#5A6861]">
              <span
                className={`inline-flex items-center gap-1.5 ${
                  isRunning
                    ? 'text-[#236347] font-semibold'
                    : isPaused
                      ? 'text-[#B45309] font-semibold'
                      : 'text-[#5A6861]'
                }`}
              >
                {isRunning ? (
                  <Play className="w-3.5 h-3.5" aria-hidden="true" />
                ) : isPaused ? (
                  <Pause className="w-3.5 h-3.5" aria-hidden="true" />
                ) : (
                  <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                )}
                {isRunning
                  ? 'Session running'
                  : isPaused
                    ? 'Session paused'
                    : 'Ready to start'}
              </span>
              <span aria-hidden="true">·</span>
              <span className="capitalize">{currentCategory}</span>
              <span aria-hidden="true">·</span>
              <span>{activeSubcategory}</span>
            </div>

            <span className="text-xs text-[#6B7770]">
              State recovers automatically after refresh
            </span>
          </div>

          <div className="py-6 px-5 bg-[#F6F8F7] border border-[#E3E9E5] rounded-xl text-center space-y-2">
            <div className="text-5xl sm:text-6xl font-semibold tracking-tight text-[#141F1A] font-mono tabular-nums">
              {formatSecondsClock(elapsedSeconds)}
            </div>
            <p className="text-xs text-[#5A6861]">
              {isRunning
                ? 'Calculated from wall-clock start timestamp — continues accurately across navigation and page reloads.'
                : isPaused
                  ? 'Timer paused. Elapsed time is preserved until you resume or end the session.'
                  : 'Select Study or Work below and press Start Session.'}
            </p>
          </div>

          {/* Category Toggle: Study vs Work */}
          <div className="space-y-1.5">
            <span className="text-xs font-medium text-[#37433D]">Session category</span>
            <div className="grid grid-cols-2 gap-2 p-1 bg-[#EEF2F0] rounded-xl">
              {(['study', 'work'] as SessionCategory[]).map((cat) => {
                const selected = currentCategory === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => handleCategorySwitch(cat)}
                    className={`py-2 px-3 text-sm font-medium rounded-lg transition-all cursor-pointer capitalize ${
                      selected
                        ? 'bg-white text-[#141F1A] shadow-xs'
                        : 'text-[#526059] hover:text-[#141F1A]'
                    }`}
                  >
                    {cat === 'study' ? 'Study Session' : 'Work Session'}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-[#37433D]">
                Session title (Optional)
              </span>
              <input
                type="text"
                value={timerState.title}
                onChange={(e) => onUpdateDraftMeta({ title: e.target.value })}
                maxLength={80}
                placeholder={
                  currentCategory === 'work'
                    ? 'e.g. CS204 Lecture Slides'
                    : 'e.g. Algorithms Problem Set'
                }
                className="input-field px-3.5 py-2.5"
              />
            </label>

            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-[#37433D]">Focus subcategory</span>
              <select
                value={activeSubcategory}
                onChange={(e) => onUpdateDraftMeta({ subcategory: e.target.value })}
                className="input-field px-3.5 py-2.5"
              >
                {availableSubcategories.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {/* Controls */}
          <div className="flex flex-wrap items-center gap-3 pt-1">
            {!isActive && (
              <button
                type="button"
                onClick={handleStart}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-[#2E7D5B] hover:bg-[#24664A] rounded-lg transition-colors cursor-pointer whitespace-nowrap"
              >
                <Play className="w-4 h-4" />
                Start Session
              </button>
            )}

            {isRunning && (
              <button
                type="button"
                onClick={onPauseSession}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-[#2E7D5B] hover:bg-[#24664A] rounded-lg transition-colors cursor-pointer whitespace-nowrap"
              >
                <Pause className="w-4 h-4" />
                Pause Session
              </button>
            )}

            {isPaused && (
              <button
                type="button"
                onClick={onResumeSession}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-[#2E7D5B] hover:bg-[#24664A] rounded-lg transition-colors cursor-pointer whitespace-nowrap"
              >
                <Play className="w-4 h-4" />
                Resume Session
              </button>
            )}

            {isActive && (
              <button
                type="button"
                onClick={handleEnd}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-[#236347] bg-[#EAF4EF] hover:bg-[#DCECE4] rounded-lg transition-colors cursor-pointer whitespace-nowrap"
              >
                <Square className="w-4 h-4" />
                End &amp; Save Session
              </button>
            )}

            {isActive && !confirmDiscard && (
              <button
                type="button"
                onClick={() => setConfirmDiscard(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium text-[#37433D] bg-white border border-[#D4DDD8] hover:bg-[#F1F5F3] rounded-lg transition-colors cursor-pointer whitespace-nowrap"
              >
                <Trash2 className="w-4 h-4" />
                Discard
              </button>
            )}
          </div>

          {confirmDiscard && (
            <div className="p-3.5 rounded-xl bg-[#FEF2F2] border border-[#FECACA] flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs font-medium text-[#991B1B]">
                Discard {formatSecondsClock(elapsedSeconds)} of tracked time without saving?
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleDiscard}
                  className="px-3 py-1.5 text-xs font-medium text-white bg-[#B91C1C] hover:bg-[#991B1B] rounded-lg cursor-pointer"
                >
                  Confirm Discard
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDiscard(false)}
                  className="px-3 py-1.5 text-xs font-medium text-[#37433D] bg-white border border-[#D4DDD8] rounded-lg cursor-pointer"
                >
                  Keep Timer
                </button>
              </div>
            </div>
          )}

          {isActive && (
            <p className="text-xs text-[#6B7770] flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-[#2E7D5B] shrink-0" />
              Single active session lock enabled to prevent duplicate parallel timers.
            </p>
          )}
        </div>

        {/* Right: Estimated Sitting Time & Browser Inactivity */}
        <div className="lg:col-span-5 space-y-5">
          <MetricCard
            label="Estimated Sitting / Active Desk Time"
            value={formatMinutesReadable(estimatedDeskMinutes)}
            detail="Counts only active engaged session minutes; resets after a completed break."
            icon={Activity}
            accentTone={estimatedDeskMinutes >= 90 ? 'amber' : 'sage'}
          />

          <div className="surface-card p-6 space-y-4">
            <div className="space-y-1">
              <h2 className="text-base font-semibold text-[#141F1A]">
                Estimated Browser Inactivity
              </h2>
              <p className="text-xs text-[#5A6861] leading-relaxed">
                Measures elapsed time since your last mouse, keyboard, click, or scroll interaction in this browser tab.
              </p>
            </div>

            <div className="p-4 rounded-lg bg-[#F6F8F7] border border-[#E3E9E5] flex items-center justify-between gap-4">
              <div>
                <span className="text-xs text-[#5A6861]">Idle since last browser input</span>
                <div className="text-2xl font-semibold font-mono tabular-nums text-[#141F1A]">
                  {formatSecondsClock(idleSeconds)}
                </div>
              </div>
              <span
                className={`inline-flex items-center gap-1.5 text-xs font-medium ${
                  inactivityReached ? 'text-[#B45309]' : 'text-[#2E7D5B]'
                }`}
              >
                {inactivityReached ? (
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                ) : (
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                )}
                {inactivityReached ? 'Inactivity threshold reached' : 'Browser activity detected'}
              </span>
            </div>

            {inactivityReached && (
              <div className="p-3.5 rounded-lg bg-[#FEF3C7] border border-[#FDE68A] text-[#92400E] text-xs flex items-start justify-between gap-3">
                <div className="flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>
                    No browser input detected for {idleMinutes} minute(s). Inactive time is not counted as verified sitting time—pause your session if you stepped away.
                  </span>
                </div>
                <button
                  type="button"
                  onClick={onAcknowledgeInactivity}
                  className="font-semibold underline shrink-0 cursor-pointer"
                >
                  Confirm Active
                </button>
              </div>
            )}

            <label
              className="block space-y-1.5"
              title="Controls how many idle minutes pass before ErgoBreak flags possible away-from-keyboard time."
            >
              <span className="text-xs font-medium text-[#37433D]">
                Inactivity notice threshold ({idleThresholdMinutes} min)
              </span>
              <input
                type="range"
                min={1}
                max={30}
                value={idleThresholdMinutes}
                onChange={(e) => onChangeIdleThreshold(Number(e.target.value))}
                className="w-full accent-[#2E7D5B]"
              />
            </label>

            <div className="p-3.5 rounded-lg bg-[#FAFBF9] border border-[#E3E9E5] flex items-start gap-2.5 text-xs text-[#526059]">
              <Info className="w-4 h-4 text-[#2E7D5B] shrink-0 mt-0.5" />
              <p className="leading-relaxed">
                <strong>Estimation boundary:</strong> Browser activity cannot physically detect whether you are sitting, standing, or away. Inactive browser time is displayed separately and never treated as verified sitting time.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Previous Session Records */}
      <section className="surface-card overflow-hidden">
        <div className="px-6 py-4 border-b border-[#E3E9E5] flex items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-[#141F1A]">Previous Session Records</h2>
            <p className="text-xs text-[#5A6861]">
              Completed study and work sessions recorded for your {role} workspace
            </p>
          </div>
          <span className="text-xs text-[#6B7770] font-mono tabular-nums">
            {roleSessions.length} record{roleSessions.length === 1 ? '' : 's'}
          </span>
        </div>

        {roleSessions.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={History}
              title="No completed sessions recorded yet"
              description="Start and complete a study or work session above to save your first record."
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E3E9E5] bg-[#FAFBF9] text-xs font-medium text-[#5A6861]">
                  <th className="py-3 px-5">Session Title</th>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-4 text-right">Duration</th>
                  <th className="py-3 px-4 text-right">Est. Sitting</th>
                  <th className="py-3 px-4">Data Origin</th>
                  <th className="py-3 px-4">Completed</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF2F0] text-sm">
                {roleSessions.map((sess) => (
                  <tr key={sess.id} className="hover:bg-[#FAFBF9]">
                    <td className="py-3.5 px-5">
                      <div className="font-medium text-[#141F1A]">{sess.title}</div>
                      <div className="text-xs text-[#5A6861]">{sess.subcategory}</div>
                    </td>
                    <td className="py-3.5 px-4 text-xs capitalize text-[#43524A] whitespace-nowrap">
                      {sess.category}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums text-xs text-[#141F1A] whitespace-nowrap">
                      {formatSecondsClock(sess.elapsedSeconds)}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums text-xs text-[#43524A] whitespace-nowrap">
                      {formatMinutesReadable(sess.estimatedSittingMinutes)}
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <DataOriginTag origin={sess.origin} />
                    </td>
                    <td className="py-3.5 px-4 text-xs text-[#6B7770] font-mono tabular-nums whitespace-nowrap">
                      {new Date(sess.endedAtIso).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

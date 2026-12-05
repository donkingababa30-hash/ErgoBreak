import { useEffect, useState } from 'react';
import { CheckCircle2, Pause, Play, RotateCcw, Sparkles, X } from 'lucide-react';
import { WellnessActivity } from '../types/ergobreak';
import { formatSecondsClock } from '../utils/sound';

interface GuidedActivityModalProps {
  activity: WellnessActivity | null;
  onClose: () => void;
  onComplete: (
    activity: WellnessActivity,
    options: { usedTimer: boolean; notes?: string }
  ) => void;
}

export function GuidedActivityModal({
  activity,
  onClose,
  onComplete,
}: GuidedActivityModalProps) {
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [running, setRunning] = useState(false);
  const [usedTimer, setUsedTimer] = useState(false);
  const [currentStep, setCurrentStep] = useState(0);
  const [notes, setNotes] = useState('');
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    if (activity) {
      setSecondsLeft(activity.durationMinutes * 60);
      setRunning(false);
      setUsedTimer(false);
      setCurrentStep(0);
      setNotes('');
      setImgFailed(false);
    }
  }, [activity]);

  useEffect(() => {
    if (!activity) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activity, onClose]);

  useEffect(() => {
    if (!running || secondsLeft <= 0) return;
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setRunning(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [running, secondsLeft]);

  if (!activity) return null;

  const totalSeconds = Math.max(60, activity.durationMinutes * 60);
  const progressPct = Math.min(100, Math.round(((totalSeconds - secondsLeft) / totalSeconds) * 100));

  const handleToggleTimer = () => {
    if (!running) {
      setUsedTimer(true);
    }
    setRunning((prev) => !prev);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#141F1A]/40 backdrop-blur-[2px] flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="guided-activity-title"
    >
      <div className="bg-white border border-[#E3E9E5] rounded-2xl w-full max-w-2xl overflow-hidden shadow-lg">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#E3E9E5]">
          <div className="space-y-0.5 pr-4">
            <p className="text-xs text-[#5A6861]">
              {activity.category} · {activity.durationMinutes} min · {activity.difficulty}
            </p>
            <h2 id="guided-activity-title" className="text-lg font-semibold text-[#141F1A]">
              {activity.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close guided activity"
            className="w-10 h-10 rounded-lg flex items-center justify-center text-[#526059] hover:bg-[#F1F5F3] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5 max-h-[78vh] overflow-y-auto">
          <div className="grid grid-cols-1 md:grid-cols-5 gap-5 items-stretch">
            <div className="md:col-span-2 rounded-xl overflow-hidden border border-[#E3E9E5] bg-[#EAF4EF] min-h-[168px] flex items-center justify-center">
              {!imgFailed && activity.imagePath ? (
                <img
                  src={activity.imagePath}
                  alt={activity.title}
                  referrerPolicy="no-referrer"
                  onError={() => setImgFailed(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="p-6 text-center space-y-2 text-[#236347]">
                  <Sparkles className="w-6 h-6 mx-auto" />
                  <p className="text-xs font-medium">{activity.category}</p>
                </div>
              )}
            </div>

            <div className="md:col-span-3 flex flex-col justify-between gap-4 bg-[#F6F8F7] border border-[#E3E9E5] rounded-xl p-5">
              <div className="space-y-1">
                <span className="text-xs font-medium text-[#526059]">
                  Optional Activity Timer ({activity.durationMinutes} min suggested)
                </span>
                <div className="text-4xl font-semibold text-[#141F1A] font-mono tabular-nums">
                  {formatSecondsClock(secondsLeft)}
                </div>
                <p className="text-xs text-[#5A6861] leading-relaxed">{activity.ergonomicBenefit}</p>
              </div>

              <div className="space-y-2">
                <div className="h-2 w-full bg-[#E3E9E5] rounded-full overflow-hidden">
                  <div
                    className="h-full bg-[#2E7D5B] transition-all duration-200"
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleToggleTimer}
                    className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#2E7D5B] hover:bg-[#24664A] rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                  >
                    {running ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                    {running ? 'Pause' : secondsLeft === totalSeconds ? 'Start Timer' : 'Resume'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setRunning(false);
                      setSecondsLeft(totalSeconds);
                      setCurrentStep(0);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium text-[#37433D] bg-white border border-[#D4DDD8] hover:bg-[#F1F5F3] rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <RotateCcw className="w-4 h-4" />
                    Reset
                  </button>
                </div>
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-[#141F1A]">Step-by-step instructions</h3>
              <span className="text-xs text-[#6B7770]">Target area: {activity.targetArea}</span>
            </div>
            <div className="divide-y divide-[#E3E9E5] border border-[#E3E9E5] rounded-xl bg-white">
              {activity.steps.map((step, idx) => {
                const active = currentStep === idx;
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setCurrentStep(idx)}
                    className={`w-full text-left px-4 py-3 flex items-start gap-3 transition-colors cursor-pointer ${
                      active ? 'bg-[#F2F8F5]' : 'hover:bg-[#FAFBF9]'
                    }`}
                  >
                    <span
                      className={`w-6 h-6 rounded-md text-xs font-mono tabular-nums flex items-center justify-center shrink-0 mt-0.5 ${
                        active
                          ? 'bg-[#2E7D5B] text-white font-semibold'
                          : 'bg-[#EEF2F0] text-[#526059]'
                      }`}
                    >
                      {idx + 1}
                    </span>
                    <span className="text-sm text-[#24312B] leading-relaxed">{step}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-[#37433D]">
              Optional personal note (saved with your completion record)
            </span>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              maxLength={120}
              placeholder="e.g. Felt helpful between lecture notes..."
              className="input-field px-3.5 py-2"
            />
          </label>
        </div>

        <div className="px-6 py-4 bg-[#FAFBF9] border-t border-[#E3E9E5] flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs text-[#5A6861]">
            General wellness guidance only — pause if any motion feels uncomfortable.
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-[#37433D] bg-white border border-[#D4DDD8] hover:bg-[#F1F5F3] rounded-lg transition-colors cursor-pointer"
            >
              Close
            </button>
            <button
              type="button"
              onClick={() =>
                onComplete(activity, {
                  usedTimer,
                  notes: notes.trim() || undefined,
                })
              }
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#2E7D5B] hover:bg-[#24664A] rounded-lg transition-colors cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4" />
              Mark as Completed
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

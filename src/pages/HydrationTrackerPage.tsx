import { useEffect, useState } from 'react';
import { Check, Droplets, Plus, Trash2 } from 'lucide-react';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { DataOriginTag } from '../components/DataOriginTag';
import { EmptyState } from '../components/EmptyState';
import { PageHeader } from '../components/PageHeader';
import { DataOrigin, HydrationEntry } from '../types/ergobreak';

interface HydrationTrackerPageProps {
  displayName: string;
  entries: HydrationEntry[];
  goalMl: number;
  onChangeGoal: (goalMl: number, silent?: boolean) => void;
  onAddWater: (amountMl: number, label: string) => void;
  onDeleteEntry: (id: string) => void;
}

export function HydrationTrackerPage({
  displayName,
  entries,
  goalMl,
  onChangeGoal,
  onAddWater,
  onDeleteEntry,
}: HydrationTrackerPageProps) {
  const [customMl, setCustomMl] = useState('250');
  const [customLabel, setCustomLabel] = useState('Desk water glass');
  const [goalInput, setGoalInput] = useState(String(goalMl));
  const [goalSavedNotice, setGoalSavedNotice] = useState(false);
  const [goalError, setGoalError] = useState<string | null>(null);
  const [originFilter, setOriginFilter] = useState<'all' | DataOrigin>('all');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<HydrationEntry | null>(null);

  useEffect(() => {
    setGoalInput(String(goalMl));
  }, [goalMl]);

  const totalMl = entries.reduce((sum, item) => sum + item.amountMl, 0);
  const pct = Math.min(100, Math.round((totalMl / Math.max(1, goalMl)) * 100));
  const remainingMl = Math.max(0, goalMl - totalMl);

  const visibleEntries = entries.filter(
    (item) => originFilter === 'all' || item.origin === originFilter
  );

  const handleCustomSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = Number(customMl);
    if (!Number.isFinite(parsed) || parsed < 25 || parsed > 2000) {
      setErrorMsg('Enter a water amount between 25 ml and 2,000 ml.');
      return;
    }
    setErrorMsg(null);
    onAddWater(Math.round(parsed), customLabel.trim() || 'Water intake');
  };

  const handleSavePersonalGoal = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = Number(goalInput);
    if (!Number.isFinite(parsed) || parsed < 500 || parsed > 5000) {
      setGoalError('Enter a personal daily target between 500 ml and 5,000 ml.');
      return;
    }
    setGoalError(null);
    onChangeGoal(Math.round(parsed));
    setGoalSavedNotice(true);
    window.setTimeout(() => setGoalSavedNotice(false), 2500);
  };

  return (
    <div className="space-y-7">
      <PageHeader
        title="Hydration Tracker"
        description={`Record daily water intake and manage a personal hydration goal for ${displayName}. General wellness tracking only, not medical guidance.`}
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Progress, Quick Log & Personal Goal */}
        <div className="lg:col-span-5 space-y-5">
          <div className="surface-card p-6 space-y-5">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-medium text-[#5A6861]">
                  Today&apos;s recorded consumption
                </p>
                <div className="text-3xl font-semibold font-mono tabular-nums text-[#141F1A] mt-1">
                  {totalMl}{' '}
                  <span className="text-base font-normal text-[#5A6861]">/ {goalMl} ml</span>
                </div>
              </div>
              <span className="text-lg font-semibold font-mono tabular-nums text-[#2E7D5B]">
                {pct}%
              </span>
            </div>

            <div className="h-3 w-full bg-[#EEF2F0] rounded-full overflow-hidden">
              <div
                className="h-full bg-[#2E7D5B] transition-all duration-200"
                style={{ width: `${pct}%` }}
              />
            </div>

            <p className="text-xs text-[#5A6861]">
              {remainingMl === 0
                ? 'Your personal daily hydration target has been reached.'
                : `${remainingMl} ml remaining toward your personal daily target.`}
            </p>

            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-2 gap-2.5 pt-1">
              {[
                { ml: 150, label: 'Small cup' },
                { ml: 250, label: 'Water glass' },
                { ml: 350, label: 'Desk tumbler' },
                { ml: 500, label: 'Refill bottle' },
              ].map((preset) => (
                <button
                  key={preset.ml}
                  type="button"
                  onClick={() => onAddWater(preset.ml, preset.label)}
                  className="px-3 py-2.5 rounded-lg border border-[#D4DDD8] bg-[#FAFBF9] hover:bg-[#EAF4EF] hover:border-[#2E7D5B] text-center transition-colors cursor-pointer"
                >
                  <div className="text-sm font-semibold font-mono tabular-nums text-[#141F1A]">
                    +{preset.ml} ml
                  </div>
                  <div className="text-xs text-[#5A6861]">{preset.label}</div>
                </button>
              ))}
            </div>
          </div>

          {/* Custom Intake Entry */}
          <form onSubmit={handleCustomSubmit} className="surface-card p-6 space-y-4">
            <h2 className="text-base font-semibold text-[#141F1A]">Record Custom Amount</h2>

            {errorMsg && (
              <p className="text-xs text-[#B91C1C] bg-[#FEE2E2] px-3 py-2 rounded-lg">
                {errorMsg}
              </p>
            )}

            <div className="grid grid-cols-2 gap-3">
              <label className="block space-y-1">
                <span className="text-xs font-medium text-[#37433D]">
                  Amount (ml) <span className="text-[#B91C1C]" aria-hidden="true">*</span>
                </span>
                <input
                  type="number"
                  min={25}
                  max={2000}
                  required
                  value={customMl}
                  onChange={(e) => setCustomMl(e.target.value)}
                  className="input-field px-3 py-2 font-mono tabular-nums"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs font-medium text-[#37433D]">Beverage note (Optional)</span>
                <input
                  type="text"
                  value={customLabel}
                  onChange={(e) => setCustomLabel(e.target.value)}
                  maxLength={50}
                  placeholder="e.g. Water glass"
                  className="input-field px-3 py-2"
                />
              </label>
            </div>

            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-[#2E7D5B] hover:bg-[#24664A] rounded-lg transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Log Water Intake
            </button>
          </form>

          {/* Personal Hydration Goal */}
          <form onSubmit={handleSavePersonalGoal} className="surface-card p-6 space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-[#141F1A]">Personal Hydration Goal</h2>
              <span className="text-xs font-mono tabular-nums font-medium text-[#2E7D5B]">
                {goalMl} ml / day
              </span>
            </div>

            <p className="text-xs text-[#5A6861] leading-relaxed">
              Set a daily target tailored to your own routine and climate. ErgoBreak stores this goal individually for your account rather than applying one universal target to every user.
            </p>

            {goalError && (
              <p className="text-xs text-[#B91C1C] bg-[#FEE2E2] px-3 py-2 rounded-lg">
                {goalError}
              </p>
            )}

            <input
              type="range"
              min={1000}
              max={4000}
              step={100}
              value={Math.min(4000, Math.max(1000, goalMl))}
              onChange={(e) => {
                const next = Number(e.target.value);
                setGoalInput(String(next));
                onChangeGoal(next, true);
              }}
              aria-label="Personal daily hydration goal slider"
              className="w-full accent-[#2E7D5B]"
            />

            <div className="flex items-center gap-2">
              <input
                type="number"
                min={500}
                max={5000}
                step={50}
                value={goalInput}
                onChange={(e) => setGoalInput(e.target.value)}
                aria-label="Personal daily hydration goal in milliliters"
                className="input-field px-3 py-2 font-mono tabular-nums"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-[#236347] bg-[#EAF4EF] hover:bg-[#DCECE4] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {goalSavedNotice && <Check className="w-4 h-4" />}
                {goalSavedNotice ? 'Saved' : 'Set Goal'}
              </button>
            </div>
          </form>
        </div>

        {/* Hydration Log */}
        <div className="lg:col-span-7 surface-card overflow-hidden">
          <div className="px-6 py-4 border-b border-[#E3E9E5] flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-[#141F1A]">
                Personal Hydration Records
              </h2>
              <p className="text-xs text-[#5A6861]">
                Water intake records saved for {displayName}
              </p>
            </div>

            <div className="flex items-center gap-1 p-1 bg-[#EEF2F0] rounded-lg">
              {(['all', 'session', 'sample'] as const).map((filter) => (
                <button
                  key={filter}
                  type="button"
                  onClick={() => setOriginFilter(filter)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                    originFilter === filter
                      ? 'bg-white text-[#141F1A] shadow-xs'
                      : 'text-[#526059] hover:text-[#141F1A]'
                  }`}
                >
                  {filter === 'all' ? 'All' : filter === 'session' ? 'Session' : 'Sample'}
                </button>
              ))}
            </div>
          </div>

          {visibleEntries.length === 0 ? (
            <div className="p-6">
              <EmptyState
                icon={Droplets}
                title="No hydration records in this view"
                description="Use the quick-add presets or custom amount form to record your water intake."
                actionLabel="Add +250 ml Glass"
                onAction={() => onAddWater(250, 'Desk glass of water')}
              />
            </div>
          ) : (
            <div className="divide-y divide-[#EEF2F0]">
              {visibleEntries.map((item) => (
                <div
                  key={item.id}
                  className="px-6 py-3.5 flex items-center justify-between gap-4 hover:bg-[#FAFBF9]"
                >
                  <div className="space-y-0.5 min-w-0">
                    <p className="text-sm font-medium text-[#141F1A] truncate">{item.label}</p>
                    <p className="text-xs text-[#6B7770] font-mono tabular-nums">
                      {item.dateLabel} · {item.timestamp}
                    </p>
                  </div>

                  <div className="flex items-center gap-4 shrink-0">
                    <DataOriginTag origin={item.origin} />
                    <span className="text-sm font-semibold font-mono tabular-nums text-[#236347]">
                      +{item.amountMl} ml
                    </span>
                    <button
                      type="button"
                      onClick={() => setPendingDelete(item)}
                      aria-label={`Remove ${item.label}`}
                      title="Remove hydration entry"
                      className="w-8 h-8 rounded-lg flex items-center justify-center text-[#6B7770] hover:text-[#B91C1C] hover:bg-[#FEE2E2] transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={pendingDelete !== null}
        title="Remove hydration entry?"
        description={
          pendingDelete
            ? `Delete "${pendingDelete.label}" (+${pendingDelete.amountMl} ml at ${pendingDelete.timestamp}) from your hydration log?`
            : ''
        }
        confirmLabel="Remove Entry"
        tone="danger"
        onConfirm={() => {
          if (pendingDelete) {
            onDeleteEntry(pendingDelete.id);
            setPendingDelete(null);
          }
        }}
        onCancel={() => setPendingDelete(null)}
      />
    </div>
  );
}

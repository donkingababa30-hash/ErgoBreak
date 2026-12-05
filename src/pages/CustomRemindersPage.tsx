import { useState } from 'react';
import {
  Bell,
  BellRing,
  CheckCircle2,
  PauseCircle,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { DataOriginTag } from '../components/DataOriginTag';
import { EmptyState } from '../components/EmptyState';
import { PageHeader } from '../components/PageHeader';
import {
  CustomReminder,
  ReminderCategory,
  ReminderRecurrence,
  WeekdayKey,
} from '../types/ergobreak';
import { playGentleChime } from '../utils/sound';

interface CustomRemindersPageProps {
  displayName: string;
  reminders: CustomReminder[];
  soundEnabled: boolean;
  onAddReminder: (reminder: Omit<CustomReminder, 'id' | 'origin' | 'userKey'>) => void;
  onUpdateReminder: (id: string, patch: Partial<CustomReminder>) => void;
  onDeleteReminder: (id: string) => void;
}

const CATEGORIES: ReminderCategory[] = [
  'Drinking Water',
  'Eating Meals',
  'Taking Breaks',
  'Stretching Activities',
  'Other Wellness',
];

const RECURRENCES: ReminderRecurrence[] = [
  'Daily',
  'Weekdays',
  'Every 45 min',
  'Every 2 hours',
  'Custom Days',
];

const WEEKDAYS: WeekdayKey[] = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const WORKDAYS: WeekdayKey[] = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'];

function formatScheduleDays(days: WeekdayKey[]): string {
  if (days.length === 7) return 'Every day';
  if (
    days.length === 5 &&
    WORKDAYS.every((d) => days.includes(d)) &&
    !days.includes('Sat') &&
    !days.includes('Sun')
  ) {
    return 'Mon–Fri';
  }
  return days.join(', ');
}

export function CustomRemindersPage({
  displayName,
  reminders,
  soundEnabled,
  onAddReminder,
  onUpdateReminder,
  onDeleteReminder,
}: CustomRemindersPageProps) {
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<ReminderCategory>('Drinking Water');
  const [scheduledTime, setScheduledTime] = useState('14:00');
  const [recurrence, setRecurrence] = useState<ReminderRecurrence>('Daily');
  const [daysOfWeek, setDaysOfWeek] = useState<WeekdayKey[]>(WEEKDAYS);
  const [notes, setNotes] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [previewBanner, setPreviewBanner] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<CustomReminder | null>(null);

  const resetForm = () => {
    setTitle('');
    setCategory('Drinking Water');
    setScheduledTime('14:00');
    setRecurrence('Daily');
    setDaysOfWeek(WEEKDAYS);
    setNotes('');
    setEditingId(null);
    setFormError(null);
  };

  const handleRecurrenceChange = (nextRec: ReminderRecurrence) => {
    setRecurrence(nextRec);
    if (nextRec === 'Daily') {
      setDaysOfWeek(WEEKDAYS);
    } else if (nextRec === 'Weekdays') {
      setDaysOfWeek(WORKDAYS);
    }
  };

  const toggleDay = (day: WeekdayKey) => {
    setDaysOfWeek((prev) => {
      const exists = prev.includes(day);
      const updated = exists ? prev.filter((d) => d !== day) : [...prev, day];
      const ordered = WEEKDAYS.filter((d) => updated.includes(d));
      if (ordered.length === 7) setRecurrence('Daily');
      else if (ordered.length === 5 && WORKDAYS.every((d) => ordered.includes(d))) {
        setRecurrence('Weekdays');
      } else {
        setRecurrence('Custom Days');
      }
      return ordered;
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setFormError('Please enter a reminder title.');
      return;
    }
    if (!scheduledTime) {
      setFormError('Please select a reminder time.');
      return;
    }
    if (daysOfWeek.length === 0) {
      setFormError('Select at least one day of the week for this reminder.');
      return;
    }
    setFormError(null);

    if (editingId) {
      onUpdateReminder(editingId, {
        title: title.trim(),
        category,
        scheduledTime,
        recurrence,
        daysOfWeek,
        notes: notes.trim() || 'Pause briefly for your scheduled wellness check-in.',
      });
      resetForm();
      return;
    }

    onAddReminder({
      title: title.trim(),
      category,
      scheduledTime,
      recurrence,
      daysOfWeek,
      notes: notes.trim() || 'Pause briefly for your scheduled wellness check-in.',
      enabled: true,
    });
    resetForm();
  };

  const startEdit = (rem: CustomReminder) => {
    setEditingId(rem.id);
    setTitle(rem.title);
    setCategory(rem.category);
    setScheduledTime(rem.scheduledTime);
    setRecurrence(rem.recurrence);
    setDaysOfWeek(rem.daysOfWeek?.length ? rem.daysOfWeek : WEEKDAYS);
    setNotes(rem.notes);
    setFormError(null);
  };

  const triggerPreview = (rem: CustomReminder) => {
    if (soundEnabled) playGentleChime();
    setPreviewBanner(`${rem.category} · ${rem.title}: ${rem.notes}`);
    window.setTimeout(() => setPreviewBanner(null), 5000);
  };

  return (
    <div className="space-y-7">
      <PageHeader
        title="Custom Wellness Reminders"
        description={`Organize personal schedules for drinking water, eating meals, taking breaks, stretching activities, and other wellness habits for ${displayName}.`}
      />

      {previewBanner && (
        <div
          role="status"
          className="bg-[#EAF4EF] border border-[#C5E0D2] text-[#174631] px-4 py-3 rounded-xl text-sm flex items-center justify-between gap-3"
        >
          <div className="flex items-center gap-2">
            <BellRing className="w-4 h-4 shrink-0" />
            <span>{previewBanner}</span>
          </div>
          <button
            type="button"
            onClick={() => setPreviewBanner(null)}
            className="text-xs font-medium underline cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Create / Edit Form */}
        <form onSubmit={handleSubmit} className="lg:col-span-5 surface-card p-6 space-y-4">
          <h2 className="text-base font-semibold text-[#141F1A]">
            {editingId ? 'Edit Custom Reminder' : 'Create Custom Reminder'}
          </h2>

          {formError && (
            <p className="text-xs text-[#B91C1C] bg-[#FEE2E2] px-3 py-2 rounded-lg">
              {formError}
            </p>
          )}

          <label className="block space-y-1">
            <span className="text-xs font-medium text-[#37433D]">
              Reminder title <span className="text-[#B91C1C]" aria-hidden="true">*</span>
            </span>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={60}
              placeholder="e.g. Mid-afternoon water & stretch"
              className="input-field px-3.5 py-2"
            />
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block space-y-1">
              <span className="text-xs font-medium text-[#37433D]">Wellness category</span>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as ReminderCategory)}
                className="input-field px-3 py-2"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-medium text-[#37433D]">
                Reminder time <span className="text-[#B91C1C]" aria-hidden="true">*</span>
              </span>
              <input
                type="time"
                value={scheduledTime}
                onChange={(e) => setScheduledTime(e.target.value)}
                className="input-field px-3 py-2 font-mono"
              />
            </label>
          </div>

          <label className="block space-y-1">
            <span className="text-xs font-medium text-[#37433D]">Schedule / cadence</span>
            <select
              value={recurrence}
              onChange={(e) => handleRecurrenceChange(e.target.value as ReminderRecurrence)}
              className="input-field px-3 py-2"
            >
              {RECURRENCES.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </label>

          <div className="space-y-1.5">
            <span className="text-xs font-medium text-[#37433D]">Active days</span>
            <div className="grid grid-cols-7 gap-1.5">
              {WEEKDAYS.map((day) => {
                const selected = daysOfWeek.includes(day);
                return (
                  <button
                    key={day}
                    type="button"
                    onClick={() => toggleDay(day)}
                    aria-pressed={selected}
                    className={`py-1.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                      selected
                        ? 'bg-[#EAF4EF] border-[#2E7D5B] text-[#174631]'
                        : 'bg-white border-[#E3E9E5] text-[#6B7770] hover:bg-[#F6F8F7]'
                    }`}
                  >
                    {day}
                  </button>
                );
              })}
            </div>
          </div>

          <label className="block space-y-1">
            <span className="text-xs font-medium text-[#37433D]">
              Personal reminder note (Optional)
            </span>
            <textarea
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              maxLength={160}
              placeholder="Brief helpful prompt when this reminder triggers..."
              className="input-field px-3.5 py-2"
            />
          </label>

          <div className="flex items-center gap-2 pt-1">
            <button
              type="submit"
              className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-[#2E7D5B] hover:bg-[#24664A] rounded-lg transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              {editingId ? 'Save Changes' : 'Add Reminder'}
            </button>
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="px-4 py-2.5 text-sm font-medium text-[#37433D] bg-white border border-[#D4DDD8] hover:bg-[#F1F5F3] rounded-lg transition-colors cursor-pointer"
              >
                Cancel
              </button>
            )}
          </div>
        </form>

        {/* Reminders List */}
        <div className="lg:col-span-7 space-y-3">
          {reminders.length === 0 ? (
            <EmptyState
              icon={Bell}
              title="No custom reminders configured"
              description="Add a reminder for drinking water, eating meals, taking breaks, stretching activities, or other personal wellness routines."
            />
          ) : (
            reminders.map((rem) => (
              <div
                key={rem.id}
                className="surface-card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-colors hover:border-[#C9D6CE]"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#5A6861]">
                    <span className="font-medium text-[#236347]">{rem.category}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">{rem.scheduledTime}</span>
                    <span aria-hidden="true">·</span>
                    <span>{rem.recurrence}</span>
                    <span aria-hidden="true">·</span>
                    <span>{formatScheduleDays(rem.daysOfWeek ?? WEEKDAYS)}</span>
                    <span aria-hidden="true">·</span>
                    <DataOriginTag origin={rem.origin} />
                  </div>
                  <h3 className="text-base font-semibold text-[#141F1A]">{rem.title}</h3>
                  <p className="text-xs text-[#526059] leading-relaxed">{rem.notes}</p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => triggerPreview(rem)}
                    className="px-3 py-1.5 text-xs font-medium text-[#236347] bg-[#EAF4EF] hover:bg-[#DCECE4] rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                  >
                    Test Cue
                  </button>
                  <button
                    type="button"
                    onClick={() => onUpdateReminder(rem.id, { enabled: !rem.enabled })}
                    title={rem.enabled ? 'Pause this reminder' : 'Activate this reminder'}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer whitespace-nowrap ${
                      rem.enabled
                        ? 'bg-white border-[#2E7D5B] text-[#236347]'
                        : 'bg-[#F6F8F7] border-[#D4DDD8] text-[#6B7770]'
                    }`}
                  >
                    {rem.enabled ? (
                      <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                    ) : (
                      <PauseCircle className="w-3.5 h-3.5" aria-hidden="true" />
                    )}
                    {rem.enabled ? 'Active' : 'Paused'}
                  </button>
                  <button
                    type="button"
                    onClick={() => startEdit(rem)}
                    aria-label={`Edit ${rem.title}`}
                    title="Edit reminder"
                    className="w-8 h-8 rounded-lg flex items-center justify-center text-[#526059] hover:bg-[#F1F5F3] cursor-pointer"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setPendingDelete(rem)}
                    aria-label={`Delete ${rem.title}`}
                    title="Delete reminder"
                    className="w-8 h-8 rounded-lg flex items-center justify-center text-[#6B7770] hover:text-[#B91C1C] hover:bg-[#FEE2E2] cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      <ConfirmDialog
        open={pendingDelete !== null}
        title={`Delete "${pendingDelete?.title ?? 'reminder'}"?`}
        description={
          pendingDelete
            ? `This removes the ${pendingDelete.scheduledTime} (${pendingDelete.category}) reminder from your schedule.`
            : ''
        }
        confirmLabel="Delete Reminder"
        tone="danger"
        onConfirm={() => {
          if (pendingDelete) {
            onDeleteReminder(pendingDelete.id);
            setPendingDelete(null);
          }
        }}
        onCancel={() => setPendingDelete(null)}
      />
    </div>
  );
}

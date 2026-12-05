import { useEffect, useState } from 'react';
import { Dumbbell, Loader2, Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { DataOriginTag } from '../components/DataOriginTag';
import { EmptyState } from '../components/EmptyState';
import { PageHeader } from '../components/PageHeader';
import { STRETCH_CATEGORIES } from '../data/sampleData';
import { StretchCategory, WellnessActivity } from '../types/ergobreak';

interface WellnessManagementPageProps {
  activities: WellnessActivity[];
  onAddActivity: (
    activity: Omit<WellnessActivity, 'id' | 'origin' | 'imagePath'>
  ) => Promise<void>;
  onUpdateActivity: (
    id: string,
    patch: Partial<Omit<WellnessActivity, 'id' | 'origin' | 'imagePath'>>
  ) => Promise<void>;
  onDeleteActivity: (id: string) => Promise<void>;
}

const CATEGORIES: StretchCategory[] = STRETCH_CATEGORIES;

export function WellnessManagementPage({
  activities,
  onAddActivity,
  onUpdateActivity,
  onDeleteActivity,
}: WellnessManagementPageProps) {
  const [categoryFilter, setCategoryFilter] = useState<'all' | StretchCategory>('all');
  const [visibilityFilter, setVisibilityFilter] = useState<'all' | 'published' | 'archived'>('all');
  const [search, setSearch] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<WellnessActivity | null>(null);

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<StretchCategory>('Neck Stretches');
  const [durationMinutes, setDurationMinutes] = useState(2);
  const [difficulty, setDifficulty] = useState<'Gentle' | 'Moderate'>('Gentle');
  const [targetArea, setTargetArea] = useState('');
  const [ergonomicBenefit, setErgonomicBenefit] = useState('');
  const [stepsText, setStepsText] = useState('');
  const [published, setPublished] = useState(true);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [confirmDeleteItem, setConfirmDeleteItem] = useState<WellnessActivity | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  useEffect(() => {
    if (!modalOpen || saving || confirmDeleteItem) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setModalOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [modalOpen, saving, confirmDeleteItem]);

  const filtered = activities.filter((act) => {
    const matchesCat = categoryFilter === 'all' || act.category === categoryFilter;
    const matchesVis =
      visibilityFilter === 'all' ||
      (visibilityFilter === 'published' ? act.published : !act.published);
    const q = search.trim().toLowerCase();
    const matchesSearch =
      !q ||
      act.title.toLowerCase().includes(q) ||
      act.targetArea.toLowerCase().includes(q) ||
      act.ergonomicBenefit.toLowerCase().includes(q) ||
      act.category.toLowerCase().includes(q);
    return matchesCat && matchesVis && matchesSearch;
  });

  const openCreateModal = () => {
    setEditingItem(null);
    setTitle('');
    setCategory(categoryFilter === 'all' ? 'Neck Stretches' : categoryFilter);
    setDurationMinutes(2);
    setDifficulty('Gentle');
    setTargetArea('');
    setErgonomicBenefit('');
    setStepsText('');
    setPublished(true);
    setFormError(null);
    setModalOpen(true);
  };

  const openEditModal = (act: WellnessActivity) => {
    setEditingItem(act);
    setTitle(act.title);
    setCategory(act.category);
    setDurationMinutes(act.durationMinutes);
    setDifficulty(act.difficulty);
    setTargetArea(act.targetArea);
    setErgonomicBenefit(act.ergonomicBenefit);
    setStepsText(act.steps.join('\n'));
    setPublished(act.published);
    setFormError(null);
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const steps = stepsText
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);

    if (!title.trim() || !targetArea.trim() || !ergonomicBenefit.trim() || steps.length === 0) {
      setFormError('Title, target area, description, and at least one guided step are required.');
      return;
    }

    const payload = {
      title: title.trim(),
      category,
      durationMinutes: Math.max(1, Math.min(30, Number(durationMinutes) || 2)),
      difficulty,
      targetArea: targetArea.trim(),
      ergonomicBenefit: ergonomicBenefit.trim(),
      steps,
      published,
    };

    setSaving(true);
    try {
      if (editingItem) {
        await onUpdateActivity(editingItem.id, payload);
      } else {
        await onAddActivity(payload);
      }
      setModalOpen(false);
    } catch (err: unknown) {
      setFormError(
        err instanceof Error ? err.message : 'Unable to save wellness activity.'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!confirmDeleteItem) return;
    setDeleteBusy(true);
    setDeleteError(null);
    try {
      await onDeleteActivity(confirmDeleteItem.id);
      setConfirmDeleteItem(null);
    } catch (err: unknown) {
      setDeleteError(
        err instanceof Error ? err.message : 'Unable to delete wellness activity.'
      );
    } finally {
      setDeleteBusy(false);
    }
  };

  return (
    <div className="space-y-7">
      <PageHeader
        title="Wellness Activity Management"
        description="Add, edit, organize by category, publish, or remove stretching and movement activities shown in the Student and Faculty library."
        actions={
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#2E7D5B] hover:bg-[#24664A] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Add Stretch / Activity
          </button>
        }
      />

      {/* Category & Search Filters */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-1.5 p-1.5 bg-[#EEF2F0] rounded-xl">
          <button
            type="button"
            onClick={() => setCategoryFilter('all')}
            className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors cursor-pointer ${
              categoryFilter === 'all'
                ? 'bg-white text-[#141F1A] shadow-xs'
                : 'text-[#526059] hover:text-[#141F1A]'
            }`}
          >
            All Categories ({activities.length})
          </button>
          {CATEGORIES.map((cat) => {
            const count = activities.filter((a) => a.category === cat).length;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors cursor-pointer ${
                  categoryFilter === cat
                    ? 'bg-white text-[#141F1A] shadow-xs'
                    : 'text-[#526059] hover:text-[#141F1A]'
                }`}
              >
                {cat} ({count})
              </button>
            );
          })}
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="inline-flex items-center gap-1 p-1 bg-[#EEF2F0] rounded-lg self-start">
            {(['all', 'published', 'archived'] as const).map((vis) => (
              <button
                key={vis}
                type="button"
                onClick={() => setVisibilityFilter(vis)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer capitalize ${
                  visibilityFilter === vis
                    ? 'bg-white text-[#141F1A] shadow-xs'
                    : 'text-[#526059] hover:text-[#141F1A]'
                }`}
              >
                {vis === 'all' ? 'All Visibility' : vis}
              </button>
            ))}
          </div>

          <label className="relative block w-full sm:w-72">
            <Search className="w-4 h-4 text-[#6B7770] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search title, target area, or benefit..."
              className="input-field pl-10 pr-4 py-2"
            />
          </label>
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={Dumbbell}
          title="No matching wellness activities"
          description="Adjust your category or search filter, or add a new activity for students and faculty."
          actionLabel={
            search.trim() || categoryFilter !== 'all' || visibilityFilter !== 'all'
              ? 'Clear Filters'
              : 'Add Stretch / Activity'
          }
          onAction={() => {
            if (search.trim() || categoryFilter !== 'all' || visibilityFilter !== 'all') {
              setSearch('');
              setCategoryFilter('all');
              setVisibilityFilter('all');
            } else {
              openCreateModal();
            }
          }}
        />
      ) : (
        <div className="surface-card overflow-hidden">
          <div className="px-5 py-3 border-b border-[#E3E9E5] bg-[#FAFBF9] flex items-center justify-between text-xs text-[#5A6861]">
            <span>
              Showing <strong className="text-[#141F1A] font-mono tabular-nums">{filtered.length}</strong> of{' '}
              <span className="font-mono tabular-nums">{activities.length}</span> library activities
            </span>
            <span>
              {activities.filter((a) => a.published).length} published to student &amp; faculty library
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E3E9E5] bg-[#FAFBF9] text-xs font-medium text-[#5A6861]">
                  <th className="py-3 px-5">Exercise / Activity</th>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-4 text-right">Duration</th>
                  <th className="py-3 px-4">Visibility</th>
                  <th className="py-3 px-4">Origin</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF2F0] text-sm">
                {filtered.map((act) => (
                  <tr key={act.id} className="hover:bg-[#FAFBF9]">
                    <td className="py-3.5 px-5 max-w-md">
                      <div className="font-medium text-[#141F1A]">{act.title}</div>
                      <div className="text-xs text-[#5A6861] mt-0.5">
                        {act.targetArea} · {act.difficulty} · {act.steps.length} guided steps
                      </div>
                      <div className="text-xs text-[#6B7770] line-clamp-1 mt-0.5">
                        {act.ergonomicBenefit}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-[#43524A] whitespace-nowrap">
                      {act.category}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums text-xs text-[#141F1A] whitespace-nowrap">
                      {act.durationMinutes} min
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateActivity(act.id, { published: !act.published })
                        }
                        title={act.published ? 'Archive from student & faculty library' : 'Publish to student & faculty library'}
                        className={`text-xs font-medium cursor-pointer ${
                          act.published
                            ? 'text-[#2E7D5B] hover:text-[#236347]'
                            : 'text-[#6B7770] hover:text-[#141F1A]'
                        }`}
                      >
                        {act.published ? 'Published' : 'Archived'}
                      </button>
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <DataOriginTag origin={act.origin} />
                    </td>
                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEditModal(act)}
                          aria-label={`Edit ${act.title}`}
                          title="Edit activity"
                          className="w-8 h-8 rounded-lg inline-flex items-center justify-center text-[#526059] hover:bg-[#F1F5F3] cursor-pointer"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setDeleteError(null);
                            setConfirmDeleteItem(act);
                          }}
                          aria-label={`Delete ${act.title}`}
                          title="Delete activity"
                          className="w-8 h-8 rounded-lg inline-flex items-center justify-center text-[#6B7770] hover:text-[#B91C1C] hover:bg-[#FEE2E2] cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {modalOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#141F1A]/40 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleSave}
            className="bg-white border border-[#E3E9E5] rounded-2xl w-full max-w-xl overflow-hidden shadow-lg"
          >
            <div className="px-6 py-4 border-b border-[#E3E9E5] flex items-center justify-between">
              <h2 className="text-base font-semibold text-[#141F1A]">
                {editingItem ? 'Edit Wellness Activity' : 'Add Wellness Activity'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                disabled={saving}
                className="w-9 h-9 rounded-lg flex items-center justify-center text-[#526059] hover:bg-[#F1F5F3] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-4 max-h-[75vh] overflow-y-auto">
              {formError && (
                <p className="text-xs text-[#B91C1C] bg-[#FEE2E2] px-3 py-2 rounded-lg">
                  {formError}
                </p>
              )}

              <label className="block space-y-1">
                <span className="text-xs font-medium text-[#37433D]">
                  Activity title <span className="text-[#B91C1C]" aria-hidden="true">*</span>
                </span>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  maxLength={80}
                  placeholder="e.g. Seated Shoulder Blade Reset"
                  className="input-field px-3.5 py-2"
                />
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-[#37433D]">Category</span>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as StretchCategory)}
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
                  <span className="text-xs font-medium text-[#37433D]">Duration (min)</span>
                  <input
                    type="number"
                    min={1}
                    max={30}
                    value={durationMinutes}
                    onChange={(e) => setDurationMinutes(Number(e.target.value))}
                    className="input-field px-3 py-2 font-mono"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-medium text-[#37433D]">Intensity</span>
                  <select
                    value={difficulty}
                    onChange={(e) => setDifficulty(e.target.value as 'Gentle' | 'Moderate')}
                    className="input-field px-3 py-2"
                  >
                    <option value="Gentle">Gentle</option>
                    <option value="Moderate">Moderate</option>
                  </select>
                </label>
              </div>

              <label className="block space-y-1">
                <span className="text-xs font-medium text-[#37433D]">
                  Target area <span className="text-[#B91C1C]" aria-hidden="true">*</span>
                </span>
                <input
                  type="text"
                  value={targetArea}
                  onChange={(e) => setTargetArea(e.target.value)}
                  maxLength={70}
                  placeholder="e.g. Neck, shoulders & upper spine"
                  className="input-field px-3.5 py-2"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-medium text-[#37433D]">
                  Description / Ergonomic benefit{' '}
                  <span className="text-[#B91C1C]" aria-hidden="true">*</span>
                </span>
                <textarea
                  rows={2}
                  value={ergonomicBenefit}
                  onChange={(e) => setErgonomicBenefit(e.target.value)}
                  maxLength={200}
                  placeholder="Concise summary of how this helps during study or work sessions..."
                  className="input-field px-3.5 py-2"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-medium text-[#37433D]">
                  Step-by-step instructions (one step per line){' '}
                  <span className="text-[#B91C1C]" aria-hidden="true">*</span>
                </span>
                <textarea
                  rows={4}
                  value={stepsText}
                  onChange={(e) => setStepsText(e.target.value)}
                  placeholder="Sit tall with feet flat on the floor.&#10;Gently lower shoulders away from ears..."
                  className="input-field px-3.5 py-2"
                />
              </label>

              <label className="inline-flex items-center gap-2 text-xs font-medium text-[#24312B] cursor-pointer">
                <input
                  type="checkbox"
                  checked={published}
                  onChange={(e) => setPublished(e.target.checked)}
                  className="accent-[#2E7D5B]"
                />
                Publish immediately to Student &amp; Faculty Wellness Library
              </label>
            </div>

            <div className="px-6 py-4 bg-[#FAFBF9] border-t border-[#E3E9E5] flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                disabled={saving}
                className="px-4 py-2 text-sm font-medium text-[#37433D] bg-white border border-[#D4DDD8] hover:bg-[#F1F5F3] rounded-lg cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-[#2E7D5B] hover:bg-[#24664A] rounded-lg cursor-pointer disabled:opacity-60"
              >
                {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                {editingItem ? 'Save Changes' : 'Add Activity'}
              </button>
            </div>
          </form>
        </div>
      )}

      <ConfirmDialog
        open={confirmDeleteItem !== null}
        title={`Delete "${confirmDeleteItem?.title ?? 'activity'}"?`}
        description={`This removes "${confirmDeleteItem?.title}" from the wellness library for all students, faculty, and administrators.`}
        confirmLabel="Delete Activity"
        tone="danger"
        busy={deleteBusy}
        errorMessage={deleteError}
        onConfirm={handleConfirmDelete}
        onCancel={() => {
          setConfirmDeleteItem(null);
          setDeleteError(null);
        }}
      />
    </div>
  );
}

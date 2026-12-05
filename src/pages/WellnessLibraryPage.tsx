import { useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Dumbbell,
  Play,
  RotateCw,
  Search,
} from 'lucide-react';
import { DataOriginTag } from '../components/DataOriginTag';
import { EmptyState } from '../components/EmptyState';
import { PageHeader } from '../components/PageHeader';
import { STRETCH_CATEGORIES } from '../data/sampleData';
import {
  CompletedActivityRecord,
  DataOrigin,
  StretchCategory,
  WellnessActivity,
} from '../types/ergobreak';

interface WellnessLibraryPageProps {
  displayName: string;
  activities: WellnessActivity[];
  completedActivities: CompletedActivityRecord[];
  onStartActivity: (activity: WellnessActivity) => void;
}

const CATEGORIES: Array<'All' | StretchCategory> = ['All', ...STRETCH_CATEGORIES];

export function WellnessLibraryPage({
  displayName,
  activities,
  completedActivities,
  onStartActivity,
}: WellnessLibraryPageProps) {
  const [selectedCategory, setSelectedCategory] = useState<'All' | StretchCategory>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [completedOriginFilter, setCompletedOriginFilter] = useState<'all' | DataOrigin>('all');
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const [showCompletedHistory, setShowCompletedHistory] = useState(true);

  const publishedActivities = activities.filter((act) => act.published);
  const filtered = publishedActivities.filter((act) => {
    const matchesCat = selectedCategory === 'All' || act.category === selectedCategory;
    const q = searchQuery.trim().toLowerCase();
    const matchesSearch =
      !q ||
      act.title.toLowerCase().includes(q) ||
      act.category.toLowerCase().includes(q) ||
      act.targetArea.toLowerCase().includes(q) ||
      act.ergonomicBenefit.toLowerCase().includes(q);
    return matchesCat && matchesSearch;
  });

  const visibleCompleted = completedActivities.filter(
    (item) => completedOriginFilter === 'all' || item.origin === completedOriginFilter
  );

  const findActivityById = (id: string) =>
    activities.find((a) => a.id === id && a.published) ?? null;

  return (
    <div className="space-y-8">
      <PageHeader
        title="Stretching & Wellness Activity Library"
        description="Browse gentle neck, shoulder, wrist, back, standing, eye-rest, and short walking routines designed for academic breaks. General wellness guidance only."
      />

      {/* Category Filters & Search */}
      <div className="space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-1.5 p-1 bg-[#EEF2F0] rounded-xl">
            {CATEGORIES.map((category) => {
              const active = selectedCategory === category;
              return (
                <button
                  key={category}
                  type="button"
                  onClick={() => setSelectedCategory(category)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-all duration-150 whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-white text-[#141F1A] shadow-xs'
                      : 'text-[#526059] hover:text-[#141F1A]'
                  }`}
                >
                  {category}
                </button>
              );
            })}
          </div>

          <label className="relative block w-full lg:w-72 shrink-0">
            <Search className="w-4 h-4 text-[#6B7770] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search activity, area, or benefit..."
              className="input-field pl-10 pr-4 py-2"
            />
          </label>
        </div>

        <p className="text-xs text-[#6B7770]">
          Showing {filtered.length} of {publishedActivities.length} published activities across 7 wellness categories
        </p>
      </div>

      {/* Activity Cards */}
      {filtered.length === 0 ? (
        <EmptyState
          icon={Dumbbell}
          title="No matching wellness activities"
          description="Try clearing your search or selecting a different category to view available exercises."
          actionLabel="Show All Activities"
          onAction={() => {
            setSelectedCategory('All');
            setSearchQuery('');
          }}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {filtered.map((activity) => {
            const imgFailed = Boolean(failedImages[activity.id]);
            return (
              <article
                key={activity.id}
                className="group surface-card overflow-hidden flex flex-col justify-between transition-all duration-150 hover:border-[#C5D5CC] hover:-translate-y-0.5"
              >
                <div>
                  <div className="aspect-[4/3] w-full bg-[#EAF4EF] overflow-hidden border-b border-[#EEF2F0]">
                    {!imgFailed && activity.imagePath ? (
                      <img
                        src={activity.imagePath}
                        alt={activity.title}
                        referrerPolicy="no-referrer"
                        onError={() =>
                          setFailedImages((prev) => ({ ...prev, [activity.id]: true }))
                        }
                        className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                      />
                    ) : (
                      <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center text-[#236347] gap-2">
                        <Dumbbell className="w-6 h-6" />
                        <span className="text-xs font-medium">{activity.category}</span>
                      </div>
                    )}
                  </div>

                  <div className="p-5 space-y-2.5">
                    <div className="flex items-center justify-between gap-2 text-xs text-[#5A6861]">
                      <span>
                        {activity.category} · {activity.durationMinutes} min · {activity.difficulty}
                      </span>
                      <DataOriginTag origin={activity.origin} />
                    </div>
                    <h2 className="text-base font-semibold text-[#141F1A] leading-snug">
                      {activity.title}
                    </h2>
                    <p className="text-xs text-[#526059] leading-relaxed">
                      {activity.ergonomicBenefit}
                    </p>
                  </div>
                </div>

                <div className="px-5 py-3.5 bg-[#FAFBF9] border-t border-[#EEF2F0] flex items-center justify-between gap-3">
                  <span className="text-xs text-[#6B7770] truncate">
                    {activity.steps.length} steps · {activity.targetArea}
                  </span>
                  <button
                    type="button"
                    onClick={() => onStartActivity(activity)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-white bg-[#2E7D5B] hover:bg-[#24664A] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Play className="w-3.5 h-3.5" />
                    Open Guide
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Previously Completed Activities for Current User */}
      <section className="surface-card overflow-hidden">
        <div className="px-6 py-4 border-b border-[#E3E9E5] flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-0.5">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#2E7D5B]" />
              <h2 className="text-base font-semibold text-[#141F1A]">
                Previously Completed Activities
              </h2>
            </div>
            <p className="text-xs text-[#5A6861]">
              Personal completion log saved for {displayName}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1 p-1 bg-[#EEF2F0] rounded-lg">
              {(['all', 'session', 'sample'] as const).map((filter) => (
                <button
                  key={filter}
                  type="button"
                  onClick={() => setCompletedOriginFilter(filter)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                    completedOriginFilter === filter
                      ? 'bg-white text-[#141F1A] shadow-xs'
                      : 'text-[#526059] hover:text-[#141F1A]'
                  }`}
                >
                  {filter === 'all' ? 'All' : filter === 'session' ? 'Saved in Session' : 'Sample Preview'}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setShowCompletedHistory((prev) => !prev)}
              aria-expanded={showCompletedHistory}
              aria-label={showCompletedHistory ? 'Collapse completed activities' : 'Expand completed activities'}
              title={showCompletedHistory ? 'Collapse completed activities' : 'Expand completed activities'}
              className="w-8 h-8 rounded-lg flex items-center justify-center text-[#526059] hover:bg-[#F1F5F3] cursor-pointer"
            >
              {showCompletedHistory ? (
                <ChevronUp className="w-4 h-4" />
              ) : (
                <ChevronDown className="w-4 h-4" />
              )}
            </button>
          </div>
        </div>

        {!showCompletedHistory ? (
          <div className="px-6 py-4 text-xs text-[#5A6861] flex items-center justify-between gap-4">
            <span>{visibleCompleted.length} completed activity record{visibleCompleted.length === 1 ? '' : 's'} collapsed.</span>
            <button
              type="button"
              onClick={() => setShowCompletedHistory(true)}
              className="font-medium text-[#2E7D5B] hover:text-[#236347] cursor-pointer"
            >
              Show History
            </button>
          </div>
        ) : visibleCompleted.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={Clock}
              title="No completed activities yet"
              description="Open any stretch, eye-rest, or walking activity above, follow the steps, and mark it as completed to save it to your personal record."
            />
          </div>
        ) : (
          <div className="divide-y divide-[#EEF2F0]">
            {visibleCompleted.map((item) => {
              const linkedActivity = findActivityById(item.activityId);
              return (
                <div
                  key={item.id}
                  className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[#FAFBF9] transition-colors"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[#5A6861]">
                      <span>{item.category}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">{item.durationMinutes} min</span>
                      <span aria-hidden="true">·</span>
                      <span>{item.usedTimer ? 'Timed session' : 'Self-paced completion'}</span>
                      <span aria-hidden="true">·</span>
                      <DataOriginTag origin={item.origin} />
                    </div>
                    <h3 className="text-sm font-semibold text-[#141F1A]">{item.activityTitle}</h3>
                    {item.notes && (
                      <p className="text-xs text-[#526059]">Note: {item.notes}</p>
                    )}
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <span className="text-xs text-[#6B7770] font-mono tabular-nums">
                      {item.timestamp}
                    </span>
                    {linkedActivity && (
                      <button
                        type="button"
                        onClick={() => onStartActivity(linkedActivity)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#236347] bg-[#EAF4EF] hover:bg-[#DCECE4] rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <RotateCw className="w-3.5 h-3.5" />
                        Repeat
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}

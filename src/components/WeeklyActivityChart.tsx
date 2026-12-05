import { useState } from 'react';
import { UserRole } from '../types/ergobreak';

interface WeeklyActivityChartProps {
  role: UserRole;
  todayFocusMinutes: number;
  todayRecoveryCount: number;
}

interface DayPoint {
  day: string;
  focusMinutes: number;
  recoveryCount: number;
  isToday?: boolean;
}

const SAMPLE_WEEK_BASE: Record<'student' | 'faculty', Omit<DayPoint, 'isToday'>[]> = {
  student: [
    { day: 'Mon', focusMinutes: 145, recoveryCount: 4 },
    { day: 'Tue', focusMinutes: 180, recoveryCount: 5 },
    { day: 'Wed', focusMinutes: 120, recoveryCount: 3 },
    { day: 'Thu', focusMinutes: 205, recoveryCount: 6 },
    { day: 'Fri', focusMinutes: 165, recoveryCount: 4 },
    { day: 'Sat', focusMinutes: 90, recoveryCount: 3 },
  ],
  faculty: [
    { day: 'Mon', focusMinutes: 190, recoveryCount: 5 },
    { day: 'Tue', focusMinutes: 220, recoveryCount: 6 },
    { day: 'Wed', focusMinutes: 175, recoveryCount: 4 },
    { day: 'Thu', focusMinutes: 210, recoveryCount: 6 },
    { day: 'Fri', focusMinutes: 155, recoveryCount: 4 },
    { day: 'Sat', focusMinutes: 60, recoveryCount: 2 },
  ],
};

export function WeeklyActivityChart({
  role,
  todayFocusMinutes,
  todayRecoveryCount,
}: WeeklyActivityChartProps) {
  const [metric, setMetric] = useState<'focus' | 'recovery'>('focus');
  const [selectedDay, setSelectedDay] = useState<string>('Today');
  const [hoveredDay, setHoveredDay] = useState<string | null>(null);

  const baseDays = role === 'faculty' ? SAMPLE_WEEK_BASE.faculty : SAMPLE_WEEK_BASE.student;
  const days: DayPoint[] = [
    ...baseDays.map((d) => ({ ...d, isToday: false })),
    {
      day: 'Today',
      focusMinutes: todayFocusMinutes,
      recoveryCount: todayRecoveryCount,
      isToday: true,
    },
  ];

  const maxValue =
    metric === 'focus'
      ? Math.max(240, ...days.map((d) => d.focusMinutes))
      : Math.max(8, ...days.map((d) => d.recoveryCount));

  const inspectedKey = hoveredDay ?? selectedDay;
  const activePoint = days.find((d) => d.day === inspectedKey) ?? days[days.length - 1];

  return (
    <div className="surface-card p-6 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-0.5">
          <h2 className="text-base font-semibold text-[#141F1A]">Weekly Activity Overview</h2>
          <p className="text-xs text-[#5A6861]">
            Mon–Sat sample baseline · Select any day to compare with Today&apos;s live logs
          </p>
        </div>

        <div className="inline-flex items-center gap-1 p-1 bg-[#EEF2F0] rounded-lg self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setMetric('focus')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
              metric === 'focus'
                ? 'bg-white text-[#141F1A] shadow-xs'
                : 'text-[#526059] hover:text-[#141F1A]'
            }`}
          >
            {role === 'faculty' ? 'Work Minutes' : 'Study Minutes'}
          </button>
          <button
            type="button"
            onClick={() => setMetric('recovery')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
              metric === 'recovery'
                ? 'bg-white text-[#141F1A] shadow-xs'
                : 'text-[#526059] hover:text-[#141F1A]'
            }`}
          >
            Breaks &amp; Stretches
          </button>
        </div>
      </div>

      {/* Selected / Hovered Summary Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 bg-[#F6F8F7] border border-[#E3E9E5] rounded-lg text-xs">
        <span className="font-medium text-[#24312B]">
          {activePoint.isToday ? 'Today (Live session)' : `${activePoint.day} (Sample baseline)`}
        </span>
        <div className="flex items-center gap-4 font-mono tabular-nums text-[#37433D]">
          <span>{activePoint.focusMinutes} min focus</span>
          <span aria-hidden="true" className="text-[#B8C4BD]">
            ·
          </span>
          <span className="text-[#236347] font-medium">
            {activePoint.recoveryCount} breaks/stretches
          </span>
        </div>
      </div>

      {/* Clean Responsive Bar Chart (supports click/tap, hover, and keyboard focus) */}
      <div className="pt-2">
        <div className="grid grid-cols-7 gap-2 sm:gap-3 items-end h-44 border-b border-[#E3E9E5] pb-2">
          {days.map((item) => {
            const val = metric === 'focus' ? item.focusMinutes : item.recoveryCount;
            const heightPct = Math.max(8, Math.round((val / maxValue) * 100));
            const isSelected = inspectedKey === item.day;

            return (
              <button
                key={item.day}
                type="button"
                onClick={() => setSelectedDay(item.day)}
                onMouseEnter={() => setHoveredDay(item.day)}
                onMouseLeave={() => setHoveredDay(null)}
                onFocus={() => setHoveredDay(item.day)}
                onBlur={() => setHoveredDay(null)}
                aria-pressed={selectedDay === item.day}
                className="h-full flex flex-col items-center justify-end gap-1.5 group cursor-pointer rounded-md"
                aria-label={`${item.day}: ${val} ${metric === 'focus' ? 'minutes' : 'breaks and stretches'}`}
              >
                <span
                  className={`text-[11px] font-mono tabular-nums transition-colors ${
                    isSelected ? 'text-[#141F1A] font-semibold' : 'text-[#5A6861] group-hover:text-[#141F1A]'
                  }`}
                >
                  {metric === 'focus' ? `${val}m` : val}
                </span>
                <div className="w-full max-w-[36px] flex-1 flex items-end">
                  <div
                    className={`w-full rounded-t-md transition-all duration-200 ${
                      item.isToday
                        ? 'bg-[#2E7D5B] group-hover:bg-[#236347]'
                        : isSelected
                          ? 'bg-[#6FA98D]'
                          : 'bg-[#C4DFD0] group-hover:bg-[#86B89E]'
                    }`}
                    style={{ height: `${heightPct}%` }}
                  />
                </div>
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-7 gap-2 sm:gap-3 pt-2 text-center">
          {days.map((item) => (
            <button
              key={item.day}
              type="button"
              onClick={() => setSelectedDay(item.day)}
              className={`text-xs cursor-pointer rounded py-0.5 transition-colors ${
                inspectedKey === item.day
                  ? 'font-semibold text-[#236347]'
                  : item.isToday
                    ? 'font-medium text-[#236347]'
                    : 'text-[#5A6861] hover:text-[#141F1A]'
              }`}
            >
              {item.day}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

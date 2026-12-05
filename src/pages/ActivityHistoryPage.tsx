import { useState } from 'react';
import { Download, History, Search, Trash2 } from 'lucide-react';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { DataOriginTag } from '../components/DataOriginTag';
import { EmptyState } from '../components/EmptyState';
import { PageHeader } from '../components/PageHeader';
import { ActivityLogEntry, ActivityLogType, DataOrigin, UserRole } from '../types/ergobreak';

interface ActivityHistoryPageProps {
  role: UserRole;
  logs: ActivityLogEntry[];
  onDeleteLog: (id: string) => void;
}

const TYPE_LABELS: Record<ActivityLogType, string> = {
  study_session: 'Study Session',
  work_session: 'Work Session',
  movement_break: 'Movement Break',
  stretch_activity: 'Stretch / Reset',
  hydration: 'Hydration',
  ai_checkin: 'AI Check-in',
};

export function ActivityHistoryPage({
  role,
  logs,
  onDeleteLog,
}: ActivityHistoryPageProps) {
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | ActivityLogType>('all');
  const [originFilter, setOriginFilter] = useState<'all' | DataOrigin>('all');
  const [pendingDelete, setPendingDelete] = useState<ActivityLogEntry | null>(null);

  const scopedLogs = role === 'administrator' ? logs : logs.filter((l) => l.role === role);

  const filtered = scopedLogs.filter((entry) => {
    const matchesType = typeFilter === 'all' || entry.type === typeFilter;
    const matchesOrigin = originFilter === 'all' || entry.origin === originFilter;
    const q = search.trim().toLowerCase();
    const matchesSearch =
      !q ||
      entry.title.toLowerCase().includes(q) ||
      entry.details.toLowerCase().includes(q);
    return matchesType && matchesOrigin && matchesSearch;
  });

  const escapeCsvCell = (raw: string | number): string => {
    const str = String(raw);
    const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
    return `"${safe.replace(/"/g, '""')}"`;
  };

  const handleExportCsv = () => {
    const header = ['ID', 'Role', 'Type', 'Title', 'Details', 'DurationMinutes', 'AmountMl', 'Timestamp', 'Origin'];
    const rows = filtered.map((item) => [
      escapeCsvCell(item.id),
      escapeCsvCell(item.role),
      escapeCsvCell(TYPE_LABELS[item.type]),
      escapeCsvCell(item.title),
      escapeCsvCell(item.details),
      item.durationMinutes ?? '',
      item.amountMl ?? '',
      escapeCsvCell(item.timestamp),
      escapeCsvCell(item.origin),
    ]);
    const csv = [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `ergobreak-activity-history-${role}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-7">
      <PageHeader
        title={role === 'administrator' ? 'System Activity History' : 'Personal Activity History'}
        description="Inspect completed study/work sessions, breaks, stretches, hydration logs, and Gemini check-ins."
        actions={
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={filtered.length === 0}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-[#236347] bg-[#EAF4EF] hover:bg-[#DCECE4] disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            Export CSV
          </button>
        }
      />

      {/* Filter Toolbar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1 p-1 bg-[#EEF2F0] rounded-lg">
            {(['all', 'session', 'sample'] as const).map((origin) => (
              <button
                key={origin}
                type="button"
                onClick={() => setOriginFilter(origin)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                  originFilter === origin
                    ? 'bg-white text-[#141F1A] shadow-xs'
                    : 'text-[#526059] hover:text-[#141F1A]'
                }`}
              >
                {origin === 'all' ? 'All Records' : origin === 'session' ? 'Saved in Session' : 'Sample Preview'}
              </button>
            ))}
          </div>

          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value as 'all' | ActivityLogType)}
            aria-label="Filter by activity type"
            className="input-field w-auto px-3 py-2 text-xs font-medium"
          >
            <option value="all">All Activity Types</option>
            {Object.entries(TYPE_LABELS).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>
        </div>

        <label className="relative block w-full lg:w-72">
          <Search className="w-4 h-4 text-[#6B7770] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search activity title or note..."
            className="input-field pl-10 pr-4 py-2"
          />
        </label>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={History}
          title="No matching activity logs"
          description="Try resetting your filters or logging a new session, break, stretch, or hydration entry."
          actionLabel="Clear Filters"
          onAction={() => {
            setSearch('');
            setTypeFilter('all');
            setOriginFilter('all');
          }}
        />
      ) : (
        <div className="surface-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E3E9E5] bg-[#FAFBF9] text-xs font-medium text-[#5A6861]">
                  <th className="py-3 px-5">Activity</th>
                  <th className="py-3 px-4">Type</th>
                  <th className="py-3 px-4 text-right">Metric</th>
                  <th className="py-3 px-4">Data Origin</th>
                  <th className="py-3 px-4">Timestamp</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EEF2F0] text-sm">
                {filtered.map((entry) => (
                  <tr key={entry.id} className="hover:bg-[#FAFBF9]">
                    <td className="py-3.5 px-5">
                      <div className="font-medium text-[#141F1A]">{entry.title}</div>
                      <div className="text-xs text-[#5A6861]">{entry.details}</div>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-[#43524A] whitespace-nowrap">
                      {TYPE_LABELS[entry.type]}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums text-xs text-[#141F1A] whitespace-nowrap">
                      {entry.durationMinutes
                        ? `${entry.durationMinutes} min`
                        : entry.amountMl
                          ? `${entry.amountMl} ml`
                          : '—'}
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <DataOriginTag origin={entry.origin} />
                    </td>
                    <td className="py-3.5 px-4 text-xs text-[#6B7770] font-mono tabular-nums whitespace-nowrap">
                      {entry.timestamp}
                    </td>
                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => setPendingDelete(entry)}
                        aria-label={`Delete ${entry.title}`}
                        title="Delete log entry"
                        className="inline-flex items-center justify-center w-8 h-8 rounded-lg text-[#6B7770] hover:text-[#B91C1C] hover:bg-[#FEE2E2] transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={pendingDelete !== null}
        title={`Delete "${pendingDelete?.title ?? 'activity record'}"?`}
        description={
          pendingDelete
            ? `This removes "${pendingDelete.title}" (${pendingDelete.timestamp}) from your activity history.`
            : ''
        }
        confirmLabel="Delete Record"
        tone="danger"
        onConfirm={() => {
          if (pendingDelete) {
            onDeleteLog(pendingDelete.id);
            setPendingDelete(null);
          }
        }}
        onCancel={() => setPendingDelete(null)}
      />
    </div>
  );
}

import { ArrowUpRight, LucideIcon } from 'lucide-react';

interface MetricCardProps {
  label: string;
  value: string;
  detail: string;
  icon: LucideIcon;
  accentTone?: 'default' | 'sage' | 'amber';
  onClick?: () => void;
  actionLabel?: string;
}

export function MetricCard({
  label,
  value,
  detail,
  icon: Icon,
  accentTone = 'default',
  onClick,
  actionLabel,
}: MetricCardProps) {
  const iconWrapClass =
    accentTone === 'sage'
      ? 'bg-[#EAF4EF] text-[#236347]'
      : accentTone === 'amber'
        ? 'bg-[#FEF3C7] text-[#B45309]'
        : 'bg-[#F1F5F3] text-[#43524A]';

  const content = (
    <>
      <div className="flex items-start justify-between gap-3">
        <span className="text-xs font-medium text-[#526059] leading-snug">{label}</span>
        <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${iconWrapClass}`}>
          <Icon className="w-4 h-4" aria-hidden="true" />
        </div>
      </div>
      <div className="space-y-1">
        <div className="flex items-baseline justify-between gap-2">
          <div className="text-2xl font-semibold tracking-tight text-[#141F1A] font-mono tabular-nums">
            {value}
          </div>
          {onClick && (
            <span className="inline-flex items-center gap-0.5 text-[11px] font-medium text-[#2E7D5B] opacity-80 group-hover:opacity-100 transition-opacity">
              {actionLabel ?? 'Open'}
              <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
            </span>
          )}
        </div>
        <p className="text-xs text-[#5A6861] leading-normal">{detail}</p>
      </div>
    </>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className="surface-interactive group w-full text-left p-5 flex flex-col justify-between gap-3.5 cursor-pointer hover:bg-[#FAFDFB]"
      >
        {content}
      </button>
    );
  }

  return (
    <div className="surface-card p-5 flex flex-col justify-between gap-3.5">
      {content}
    </div>
  );
}

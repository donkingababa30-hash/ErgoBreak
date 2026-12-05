import { ReactNode } from 'react';

interface PageHeaderProps {
  title: string;
  description: string;
  actions?: ReactNode;
}

export function PageHeader({ title, description, actions }: PageHeaderProps) {
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between pb-6 border-b border-[#E3E9E5]">
      <div className="space-y-1 max-w-2xl">
        <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[#141F1A] text-balance">
          {title}
        </h1>
        <p className="text-sm sm:text-base text-[#526059] leading-relaxed">
          {description}
        </p>
      </div>
      {actions && (
        <div className="flex items-center gap-3 shrink-0">
          {actions}
        </div>
      )}
    </div>
  );
}

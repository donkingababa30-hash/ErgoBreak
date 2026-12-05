import { DataOrigin } from '../types/ergobreak';

interface DataOriginTagProps {
  origin: DataOrigin;
}

export function DataOriginTag({ origin }: DataOriginTagProps) {
  if (origin === 'session') {
    return (
      <span className="text-xs font-medium text-[#2E7D5B] whitespace-nowrap shrink-0">
        Saved in session
      </span>
    );
  }
  return (
    <span className="text-xs font-normal text-[#6B7770] whitespace-nowrap shrink-0">
      Sample preview
    </span>
  );
}

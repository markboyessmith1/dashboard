import { format } from 'date-fns';

interface TopBarProps {
  className?: string;
}

export function TopBar({ className }: TopBarProps) {
  const today = new Date();
  const formattedDate = format(today, 'EEEE, MMMM d, yyyy');

  return (
    <div className={`h-14 border-b border-gray-200 bg-white flex items-center justify-between px-6 ${className}`}>
      <div className="flex items-center gap-2">
        <h1 className="text-base font-medium text-gray-900">Dashboard</h1>
      </div>
      <div className="flex items-center gap-4">
        <span className="text-sm text-gray-500 font-medium">{formattedDate}</span>
      </div>
    </div>
  );
}


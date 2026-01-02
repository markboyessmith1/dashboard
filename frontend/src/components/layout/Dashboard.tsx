import { ReactNode } from 'react';
import { cn } from '@/lib/utils';

interface DashboardProps {
  children?: ReactNode;
  className?: string;
}

export function Dashboard({ children, className }: DashboardProps) {
  return (
    <div className={cn(
      "flex-1 overflow-auto bg-white p-6",
      className
    )}>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
        {children}
      </div>
    </div>
  );
}


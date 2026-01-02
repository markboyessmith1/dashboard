import { ReactNode } from 'react';
import { Loader2, AlertCircle } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface WidgetProps {
  title: string;
  loading?: boolean;
  error?: Error | null;
  children?: ReactNode;
  className?: string;
}

export function Widget({ title, loading, error, children, className }: WidgetProps) {
  return (
    <div className={cn(
      "bg-white rounded-md border border-gray-200 p-5 hover:border-gray-300 transition-colors",
      className
    )}>
      <div className="mb-4 pb-3 border-b border-gray-100">
        <h3 className="text-sm font-medium text-gray-900">{title}</h3>
      </div>
      
      <div className="min-h-[100px]">
        {loading && (
          <div className="flex items-center justify-center h-32">
            <Loader2 className="w-5 h-5 text-gray-400 animate-spin" />
          </div>
        )}
        
        {error && (
          <div className="flex items-center gap-2 text-red-600 text-sm py-2">
            <AlertCircle className="w-4 h-4" />
            <span className="text-gray-600">{error.message || 'Failed to load data'}</span>
          </div>
        )}
        
        {!loading && !error && children}
      </div>
    </div>
  );
}


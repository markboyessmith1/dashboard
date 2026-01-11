import type { ReactNode } from 'react';
import { useState, useRef, useEffect } from 'react';
import { Loader2, AlertCircle, ChevronDown } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface WidgetAction {
  label: string;
  onClick: () => void;
  icon?: ReactNode;
  variant?: 'primary' | 'secondary';
}

export interface WidgetProps {
  title?: string | ReactNode;
  loading?: boolean;
  error?: Error | null;
  children?: ReactNode;
  className?: string;
  actions?: WidgetAction[];
}

function SplitButton({ primaryAction, otherActions }: { primaryAction: WidgetAction; otherActions: WidgetAction[] }) {
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };

    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
      return () => document.removeEventListener('mousedown', handleClickOutside);
    }
  }, [isOpen]);

  return (
    <div className="relative flex" ref={dropdownRef}>
      <button
        onClick={primaryAction.onClick}
        className={cn(
          "px-3 py-1.5 text-xs font-medium rounded-l-lg transition-colors",
          "flex items-center gap-1.5",
          "bg-blue-600 dark:bg-blue-500 text-white",
          "hover:bg-blue-700 dark:hover:bg-blue-600",
          "focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-1"
        )}
      >
        {primaryAction.icon}
        {primaryAction.label}
      </button>
      <button
        onClick={() => setIsOpen(!isOpen)}
        className={cn(
          "px-1.5 py-1.5 text-xs font-medium rounded-r-lg border-l border-blue-700 dark:border-blue-600 transition-colors",
          "bg-blue-600 dark:bg-blue-500 text-white",
          "hover:bg-blue-700 dark:hover:bg-blue-600",
          "focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-1"
        )}
        aria-label="More actions"
      >
        <ChevronDown className={cn("w-3 h-3 transition-transform", isOpen && "rotate-180")} />
      </button>
      {isOpen && (
        <div className="absolute right-0 top-full mt-1 w-48 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-md shadow-lg z-10 py-1">
          {otherActions.map((action, index) => (
            <button
              key={index}
              onClick={() => {
                action.onClick();
                setIsOpen(false);
              }}
              className={cn(
                "w-full px-3 py-2 text-xs text-left transition-colors",
                "flex items-center gap-2",
                "text-gray-700 dark:text-gray-300",
                "hover:bg-gray-100 dark:hover:bg-gray-700"
              )}
            >
              {action.icon}
              {action.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export function Widget({ title, loading, error, children, className, actions }: WidgetProps) {
  const primaryActionIndex = actions?.findIndex(a => a.variant === 'primary' || !a.variant) ?? (actions && actions.length > 0 ? 0 : -1);
  const primaryAction = primaryActionIndex >= 0 ? actions![primaryActionIndex] : undefined;
  const otherActions = actions?.filter((_, index) => index !== primaryActionIndex) || [];

  const hasHeader = !!title;

  return (
    <div className={cn(
      "bg-card/80 backdrop-blur-[24px] rounded-3xl shadow-[0_1px_1px_rgba(0,0,0,0.15),0_0_16px_rgba(0,0,0,0.075),0_0_0_1.5px_#fff_inset]",
      "h-full max-h-full flex flex-col overflow-hidden relative",
      className
    )}>
      {/* Header bar with title and actions */}
      {hasHeader && (
        <div className="flex items-center justify-between px-5 py-4 border-gray-200 dark:border-gray-700">
          {typeof title === 'string' ? (
            <h3 className="text-sm font-semibold text-gray-900 dark:text-gray-100 flex items-center gap-2">
              {title}
            </h3>
          ) : (
            <div className="text-sm font-semibold text-gray-900 dark:text-gray-100 flex items-center gap-2">
              {title}
            </div>
          )}
          {actions && actions.length > 0 && (
            <div className="flex items-center gap-2">
              {otherActions.length > 0 ? (
                <SplitButton primaryAction={primaryAction!} otherActions={otherActions} />
              ) : (
                <button
                  onClick={primaryAction!.onClick}
                  className={cn(
                    "px-3 py-1.5 text-xs font-medium rounded-lg transition-colors",
                    "flex items-center gap-1.5",
                    "bg-blue-600 dark:bg-blue-500 text-white",
                    "hover:bg-blue-700 dark:hover:bg-blue-600",
                    "focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-1"
                  )}
                >
                  {primaryAction!.icon}
                  {primaryAction!.label}
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {/* Floating action buttons top right (when no header) */}
      {!hasHeader && actions && actions.length > 0 && (
        <div className="absolute top-4 right-4 z-10 flex items-center gap-2">
          {otherActions.length > 0 ? (
            <SplitButton primaryAction={primaryAction!} otherActions={otherActions} />
          ) : (
            <button
              onClick={primaryAction!.onClick}
              className={cn(
                "px-3 py-1.5 text-xs font-medium rounded-lg transition-colors",
                "flex items-center gap-1.5",
                "bg-blue-600 dark:bg-blue-500 text-white",
                "hover:bg-blue-700 dark:hover:bg-blue-600",
                "focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-1"
              )}
            >
              {primaryAction!.icon}
              {primaryAction!.label}
            </button>
          )}
        </div>
      )}
      
      {/* Body: flex-1 with overflow scroll */}
      <div className={cn(
        "flex-1 min-h-0 overflow-y-auto p-5 ",
        !hasHeader && actions && actions.length > 0 && "pt-12",
        hasHeader && "pt-0"
      )}>
        {loading && (
          <div className="flex items-center justify-center h-32">
            <Loader2 className="w-5 h-5 text-gray-400 dark:text-gray-500 animate-spin" />
          </div>
        )}
        
        {error && (
          <div className="flex items-center gap-2 text-red-600 dark:text-red-400 text-sm py-2">
            <AlertCircle className="w-4 h-4" />
            <span className="text-gray-600 dark:text-gray-400">{error.message || 'Failed to load data'}</span>
          </div>
        )}
        
        {!loading && !error && children}
      </div>
    </div>
  );
}


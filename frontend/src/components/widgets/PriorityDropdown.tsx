import { useState, useRef, useEffect } from 'react';
import { Circle } from 'lucide-react';
import { cn } from '@/lib/utils';

interface PriorityDropdownProps {
  currentPriority: number;
  onPriorityChange: (priority: number) => void;
  disabled?: boolean;
}

const priorityOptions = [
  { value: 1, label: 'Normal', color: 'text-gray-400 dark:text-gray-500' },
  { value: 2, label: 'High', color: 'text-yellow-600 dark:text-yellow-400' },
  { value: 3, label: 'Urgent', color: 'text-orange-600 dark:text-orange-400' },
  { value: 4, label: 'Critical', color: 'text-red-600 dark:text-red-400' },
];

export function PriorityDropdown({ currentPriority, onPriorityChange, disabled }: PriorityDropdownProps) {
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

  const handlePriorityClick = (priority: number) => {
    if (priority !== currentPriority) {
      onPriorityChange(priority);
    }
    setIsOpen(false);
  };

  const currentOption = priorityOptions.find(opt => opt.value === currentPriority) || priorityOptions[0];

  return (
    <div className="relative" ref={dropdownRef}>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          if (!disabled) {
            setIsOpen(!isOpen);
          }
        }}
        disabled={disabled}
        className={cn(
          "opacity-0 group-hover:opacity-100 transition-opacity duration-200",
          "flex items-center justify-center w-5 h-5 rounded",
          "hover:bg-gray-100 dark:hover:bg-gray-800",
          disabled && "opacity-0 cursor-not-allowed"
        )}
        title="Set priority"
      >
        <Circle className={cn("w-3.5 h-3.5", currentOption.color)} />
      </button>

      {isOpen && (
        <div
          className="absolute right-0 top-6 z-50 bg-white dark:bg-gray-800 rounded-lg shadow-lg border border-gray-200 dark:border-gray-700 py-1 min-w-[120px]"
          onClick={(e) => e.stopPropagation()}
        >
          {priorityOptions.map((option) => (
            <button
              key={option.value}
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                handlePriorityClick(option.value);
              }}
              className={cn(
                "w-full px-3 py-2 text-left text-xs transition-colors",
                "flex items-center gap-2",
                "hover:bg-gray-100 dark:hover:bg-gray-700",
                option.value === currentPriority && "bg-blue-50 dark:bg-blue-900/20"
              )}
            >
              <Circle className={cn("w-3.5 h-3.5", option.color)} />
              <span className={cn(
                "text-gray-700 dark:text-gray-300",
                option.value === currentPriority && "font-medium"
              )}>
                {option.label}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}




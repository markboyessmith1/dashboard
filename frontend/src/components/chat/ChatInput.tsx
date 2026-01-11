import type { KeyboardEvent } from 'react';
import { ArrowUp } from 'lucide-react';
import { cn } from '@/lib/utils';

interface ChatInputProps {
  value: string;
  onChange: (value: string) => void;
  onSubmit: () => void;
  disabled?: boolean;
  placeholder?: string;
}

export function ChatInput({ value, onChange, onSubmit, disabled = false, placeholder = 'What\'s on your mind' }: ChatInputProps) {
  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && !e.shiftKey && !disabled && value.trim()) {
      e.preventDefault();
      onSubmit();
    }
  };

  return (
    <div className="w-full flex justify-center">
      <div className="relative w-full max-w-[600px]">
        <input
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={handleKeyDown}
          disabled={disabled}
          placeholder={placeholder}
          className={cn(
            "w-full px-4 py-2 pr-12",
            "bg-card/80 backdrop-blur-[24px] text-foreground",
            "rounded-full",
            "shadow-[0_1px_1px_rgba(0,0,0,0.15),0_0_16px_rgba(0,0,0,0.075),0_0_0_1.5px_#fff_inset]",
            "focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2 focus:ring-offset-subtle",
            "disabled:opacity-50 disabled:cursor-not-allowed",
            "placeholder:text-muted-foreground",
            "transition-all"
          )}
        />
        <button
          onClick={onSubmit}
          disabled={disabled || !value.trim()}
          className={cn(
            "absolute right-1.5 top-1/2 -translate-y-1/2",
            "p-1.5 rounded-full",
            "transition-colors",
            "focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2",
            value.trim() && !disabled
              ? "bg-primary text-primary-foreground hover:bg-primary/90"
              : "bg-neutral-200 dark:bg-neutral-700 text-neutral-600 dark:text-neutral-400",
            "disabled:opacity-50 disabled:cursor-not-allowed"
          )}
          aria-label="Send message"
        >
          <ArrowUp className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}


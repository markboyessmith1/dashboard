import { useRef } from 'react';
import { X } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { ChatMessage } from '@/lib/api';

interface ChatPopoverProps {
  isOpen: boolean;
  onClose: () => void;
  conversationHistory: ChatMessage[];
  currentResponse: string;
  isLoading?: boolean;
}

export function ChatPopover({ isOpen, onClose, conversationHistory, currentResponse, isLoading = false }: ChatPopoverProps) {
  const popoverRef = useRef<HTMLDivElement>(null);

  // Check if currentResponse is already in conversationHistory (to avoid duplication)
  const lastMessage = conversationHistory[conversationHistory.length - 1];
  const showCurrentResponse = currentResponse && 
    (!lastMessage || lastMessage.content !== currentResponse || lastMessage.role !== 'assistant');

  if (!isOpen && conversationHistory.length === 0 && !showCurrentResponse && !isLoading) {
    return null;
  }

  return (
    <div
      ref={popoverRef}
      className={cn(
        "absolute top-full left-1/2 -translate-x-1/2 mt-2 w-full max-w-[600px] z-50",
        "transition-all duration-200",
        isOpen ? "opacity-100 translate-y-0" : "opacity-0 -translate-y-2 pointer-events-none"
      )}
    >
      <div
        className={cn(
          "bg-popover text-popover-foreground",
          "rounded-lg",
          "border border-border",
          "shadow-lg",
          "p-4",
          "max-h-[400px] overflow-y-auto",
          "flex flex-col gap-3"
        )}
      >
        {conversationHistory.length > 0 && (
          <div className="flex flex-col gap-3">
            {conversationHistory.map((msg, idx) => (
              <div
                key={idx}
                className={cn(
                  "flex flex-col gap-1",
                  msg.role === 'user' ? "items-end" : "items-start"
                )}
              >
                <div
                  className={cn(
                    "text-xs font-medium text-muted-foreground px-2",
                    msg.role === 'user' ? "text-right" : "text-left"
                  )}
                >
                  {msg.role === 'user' ? 'You' : 'Assistant'}
                </div>
                <div
                  className={cn(
                    "rounded-lg px-3 py-2 text-sm whitespace-pre-wrap break-words",
                    msg.role === 'user'
                      ? "bg-primary text-primary-foreground"
                      : "bg-muted text-foreground"
                  )}
                >
                  {msg.content}
                </div>
              </div>
            ))}
          </div>
        )}
        
        {isLoading && (
          <div className="flex items-center gap-2 text-muted-foreground px-3 py-2">
            <div className="w-2 h-2 bg-current rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
            <div className="w-2 h-2 bg-current rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
            <div className="w-2 h-2 bg-current rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
          </div>
        )}
        
        {showCurrentResponse && !isLoading && (
          <div className="flex flex-col gap-1 items-start">
            <div className="text-xs font-medium text-muted-foreground px-2">Assistant</div>
            <div className="bg-muted text-foreground rounded-lg px-3 py-2 text-sm whitespace-pre-wrap break-words">
              {currentResponse}
            </div>
          </div>
        )}
        
        {(conversationHistory.length > 0 || showCurrentResponse) && (
          <button
            onClick={onClose}
            className={cn(
              "self-end flex-shrink-0 p-1 rounded-full",
              "text-muted-foreground hover:text-foreground",
              "hover:bg-muted",
              "transition-colors",
              "focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2"
            )}
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>
    </div>
  );
}


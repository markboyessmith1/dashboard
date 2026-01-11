import { useState } from 'react';
import { ChatInput } from './ChatInput';
import { ChatPopover } from './ChatPopover';
import { chatApi, type ChatMessage } from '@/lib/api';
import { AlertCircle } from 'lucide-react';
import { cn } from '@/lib/utils';

export function ChatInterface() {
  const [inputValue, setInputValue] = useState('');
  const [conversationHistory, setConversationHistory] = useState<ChatMessage[]>([]);
  const [currentResponse, setCurrentResponse] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPopoverOpen, setIsPopoverOpen] = useState(false);

  const handleSubmit = async () => {
    if (!inputValue.trim() || isLoading) {
      return;
    }

    const userMessage = inputValue.trim();
    setInputValue('');
    setError(null);
    setIsLoading(true);
    setIsPopoverOpen(true);

    // Add user message to conversation history
    const updatedHistory: ChatMessage[] = [
      ...conversationHistory,
      { role: 'user', content: userMessage },
    ];

    try {
      const response = await chatApi.sendMessage(userMessage, conversationHistory);

      if (response.data.error) {
        setError(response.data.error);
        setCurrentResponse('');
      } else {
        const assistantMessage: ChatMessage = {
          role: 'assistant',
          content: response.data.response,
        };
        setCurrentResponse(response.data.response);
        setConversationHistory([...updatedHistory, assistantMessage]);
      }
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to send message';
      setError(errorMessage);
      setCurrentResponse('');
    } finally {
      setIsLoading(false);
    }
  };

  const handleClosePopover = () => {
    setIsPopoverOpen(false);
  };

  return (
    <div className="relative w-full flex flex-col items-center">
      {error && (
        <div className={cn(
          "absolute bottom-full left-1/2 -translate-x-1/2 mb-2 w-full max-w-[600px] z-50",
          "flex items-center gap-2",
          "px-4 py-3 rounded-full",
          "bg-destructive/10 text-destructive",
          "border border-destructive/20"
        )}>
          <AlertCircle className="w-4 h-4 flex-shrink-0" />
          <span className="text-sm">{error}</span>
        </div>
      )}

      <ChatInput
        value={inputValue}
        onChange={setInputValue}
        onSubmit={handleSubmit}
        disabled={isLoading}
      />
      
      <ChatPopover
        isOpen={isPopoverOpen}
        onClose={handleClosePopover}
        conversationHistory={conversationHistory}
        currentResponse={currentResponse}
        isLoading={isLoading}
      />
    </div>
  );
}



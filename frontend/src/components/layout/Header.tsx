import { ChatInterface } from '@/components/chat/ChatInterface';
import { Monocle24Widget } from '@/components/widgets/Monocle24Widget';
import { useMonocle24 } from '@/context/Monocle24Context';

export function Header() {
  const { monocle24Widget } = useMonocle24();
  return (
    <div className="relative flex-shrink-0 pb-2 h-[50px] flex items-center justify-between gap-4 px-6">
      <div className="flex-1 flex items-center">
        <ChatInterface />
      </div>
      {monocle24Widget && (
        <div className="flex-shrink-0 flex items-center">
          <Monocle24Widget widget={monocle24Widget} compact={true} />
        </div>
      )}
    </div>
  );
}


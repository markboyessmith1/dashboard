import { createContext, useContext, useState, type ReactNode } from 'react';
import type { Widget } from '@/lib/api';

interface Monocle24ContextType {
  monocle24Widget: Widget | undefined;
  setMonocle24Widget: (widget: Widget | undefined) => void;
}

const Monocle24Context = createContext<Monocle24ContextType | undefined>(undefined);

export function Monocle24Provider({ children }: { children: ReactNode }) {
  const [monocle24Widget, setMonocle24Widget] = useState<Widget | undefined>(undefined);

  return (
    <Monocle24Context.Provider value={{ monocle24Widget, setMonocle24Widget }}>
      {children}
    </Monocle24Context.Provider>
  );
}

export function useMonocle24() {
  const context = useContext(Monocle24Context);
  if (context === undefined) {
    throw new Error('useMonocle24 must be used within a Monocle24Provider');
  }
  return context;
}


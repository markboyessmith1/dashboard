import { createContext, useContext, useState } from 'react';
import type { ReactNode } from 'react';
import { Drawer } from '@/components/layout/Drawer';

export type DrawerType = 'form' | 'detail' | 'metadata';

interface DrawerOptions {
  title: string;
  footer?: ReactNode;
  onClose?: () => void;
}

interface DrawerContextType {
  openDrawer: (type: DrawerType, content: ReactNode, options: DrawerOptions) => void;
  closeDrawer: () => void;
  isOpen: boolean;
  drawerType: DrawerType | null;
}

const DrawerContext = createContext<DrawerContextType | undefined>(undefined);

export function DrawerProvider({ children }: { children: ReactNode }) {
  const [isOpen, setIsOpen] = useState(false);
  const [drawerType, setDrawerType] = useState<DrawerType | null>(null);
  const [drawerContent, setDrawerContent] = useState<ReactNode>(null);
  const [drawerTitle, setDrawerTitle] = useState('');
  const [drawerFooter, setDrawerFooter] = useState<ReactNode>(undefined);
  const [onCloseCallback, setOnCloseCallback] = useState<(() => void) | undefined>(undefined);

  const openDrawer = (
    type: DrawerType,
    content: ReactNode,
    options: DrawerOptions
  ) => {
    setDrawerType(type);
    setDrawerContent(content);
    setDrawerTitle(options.title);
    setDrawerFooter(options.footer);
    setOnCloseCallback(() => options.onClose);
    setIsOpen(true);
  };

  const closeDrawer = () => {
    setIsOpen(false);
    // Call onClose callback if provided
    if (onCloseCallback) {
      onCloseCallback();
      setOnCloseCallback(undefined);
    }
    // Clear content after animation
    setTimeout(() => {
      setDrawerContent(null);
      setDrawerTitle('');
      setDrawerFooter(undefined);
      setDrawerType(null);
    }, 300);
  };

  return (
    <DrawerContext.Provider
      value={{
        openDrawer,
        closeDrawer,
        isOpen,
        drawerType,
      }}
    >
      {children}
      <Drawer
        isOpen={isOpen}
        onClose={closeDrawer}
        title={drawerTitle}
        footer={drawerFooter}
      >
        {drawerContent}
      </Drawer>
    </DrawerContext.Provider>
  );
}

export function useDrawer() {
  const context = useContext(DrawerContext);
  if (context === undefined) {
    throw new Error('useDrawer must be used within a DrawerProvider');
  }
  return context;
}


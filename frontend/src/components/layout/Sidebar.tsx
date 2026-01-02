import { useState } from 'react';
import { 
  LayoutDashboard, 
  Home, 
  Inbox, 
  User, 
  Folder, 
  MoreHorizontal,
  Star,
  ChevronLeft,
  ChevronRight,
  Settings,
  HelpCircle
} from 'lucide-react';
import { cn } from '@/lib/utils';

interface SidebarProps {
  className?: string;
}

export function Sidebar({ className }: SidebarProps) {
  const [isCollapsed, setIsCollapsed] = useState(false);

  return (
    <div className={cn(
      "relative flex h-screen bg-white border-r border-gray-200 transition-all duration-300",
      isCollapsed ? "w-16" : "w-64",
      className
    )}>
      {/* Icon Column */}
      <div className="flex flex-col items-center py-4 px-2 border-r border-gray-200 bg-gray-50">
        <div className="w-8 h-8 bg-blue-600 rounded flex items-center justify-center mb-6">
          <span className="text-white font-semibold text-sm">A</span>
        </div>
        
        <button
          className="w-10 h-10 flex items-center justify-center rounded hover:bg-gray-100 mb-2"
          title="Dashboard"
        >
          <LayoutDashboard className="w-5 h-5 text-gray-700" />
        </button>
        
        <button
          className="w-10 h-10 flex items-center justify-center rounded hover:bg-gray-100 mb-2"
          title="Wiki"
        >
          <Folder className="w-5 h-5 text-gray-700" />
        </button>
        
        <div className="flex-1" />
        
        <button
          className="w-10 h-10 flex items-center justify-center rounded hover:bg-gray-100 mb-2"
          title="Settings"
        >
          <Settings className="w-5 h-5 text-gray-700" />
        </button>
        
        <button
          className="w-10 h-10 flex items-center justify-center rounded hover:bg-gray-100 mb-2"
          title="Help"
        >
          <HelpCircle className="w-5 h-5 text-gray-700" />
        </button>
        
        <div className="w-8 h-8 rounded-full bg-gray-300 mb-2" />
      </div>

      {/* Navigation Column */}
      {!isCollapsed && (
        <div className="flex-1 flex flex-col py-4 px-4">
          <div className="mb-6">
            <h2 className="text-sm font-semibold text-gray-900 mb-3">Dashboard</h2>
            <div className="space-y-1">
              <button className="w-full flex items-center gap-3 px-3 py-2 rounded-md hover:bg-gray-100 text-left">
                <Home className="w-4 h-4 text-gray-600" />
                <span className="text-sm text-gray-700">Home</span>
              </button>
              <button className="w-full flex items-center gap-3 px-3 py-2 rounded-md hover:bg-gray-100 text-left">
                <Inbox className="w-4 h-4 text-gray-600" />
                <span className="text-sm text-gray-700">Inbox</span>
              </button>
              <button className="w-full flex items-center gap-3 px-3 py-2 rounded-md hover:bg-gray-100 text-left">
                <User className="w-4 h-4 text-gray-600" />
                <span className="text-sm text-gray-700">Your work</span>
              </button>
            </div>
          </div>

          <div className="mb-6">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-sm font-semibold text-gray-900">Workspace</h2>
              <MoreHorizontal className="w-4 h-4 text-gray-500" />
            </div>
            <div className="space-y-1">
              <button className="w-full flex items-center gap-3 px-3 py-2 rounded-md hover:bg-gray-100 text-left">
                <Folder className="w-4 h-4 text-gray-600" />
                <span className="text-sm text-gray-700">Projects</span>
              </button>
            </div>
          </div>

          <div className="mb-6">
            <h2 className="text-sm font-semibold text-gray-900 mb-3">Favorites</h2>
            <div className="space-y-1">
              <button className="w-full flex items-center gap-3 px-3 py-2 rounded-md hover:bg-gray-100 text-left">
                <Star className="w-4 h-4 text-gray-600 fill-yellow-400" />
                <span className="text-sm text-gray-700">Dashboard</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Collapse Button */}
      <button
        onClick={() => setIsCollapsed(!isCollapsed)}
        className="absolute top-4 -right-3 w-6 h-6 bg-white border border-gray-200 rounded-full flex items-center justify-center shadow-sm hover:shadow-md transition-shadow z-10"
      >
        {isCollapsed ? (
          <ChevronRight className="w-3 h-3 text-gray-600" />
        ) : (
          <ChevronLeft className="w-3 h-3 text-gray-600" />
        )}
      </button>
    </div>
  );
}


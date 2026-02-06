import { useState } from 'react';
import { NavLink } from 'react-router-dom';
import { 
  LayoutDashboard, 
  Home, 
  Bot,
  Folder, 
  MoreHorizontal,
  Star,
  ChevronLeft,
  ChevronRight,
  Settings,
  HelpCircle,
  LogOut
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useAuth } from '@/context/AuthContext';

interface SidebarProps {
  className?: string;
}

export function Sidebar({ className }: SidebarProps) {
  const [isCollapsed, setIsCollapsed] = useState(false);
  const { user, signOut } = useAuth();

  return (
    <div className={cn(
      "relative flex h-screen bg-subtle transition-all duration-300",
      isCollapsed ? "w-1.5" : "w-64",
      className
    )}>
      {/* Icon Column */}
      <div className="flex flex-col items-center py-4 px-2 border-r border-gray-200 dark:border-gray-800 bg-subtle hidden">
        <div className="w-8 h-8 bg-blue-600 rounded flex items-center justify-center mb-6">
          <span className="text-white font-semibold text-sm">A</span>
        </div>
        
        <button
          className="w-10 h-10 flex items-center justify-center rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 mb-2"
          title="Dashboard"
        >
          <LayoutDashboard className="w-5 h-5 text-gray-700 dark:text-gray-300" />
        </button>
        
        <button
          className="w-10 h-10 flex items-center justify-center rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 mb-2"
          title="Wiki"
        >
          <Folder className="w-5 h-5 text-gray-700 dark:text-gray-300" />
        </button>
        
        <div className="flex-1" />
        
        <button
          className="w-10 h-10 flex items-center justify-center rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 mb-2"
          title="Settings"
        >
          <Settings className="w-5 h-5 text-gray-700 dark:text-gray-300" />
        </button>
        
        <button
          className="w-10 h-10 flex items-center justify-center rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 mb-2"
          title="Help"
        >
          <HelpCircle className="w-5 h-5 text-gray-700 dark:text-gray-300" />
        </button>
        
        <div className="w-8 h-8 rounded-full bg-gray-300 dark:bg-gray-700 mb-2" />
      </div>

      {/* Navigation Column */}
      {!isCollapsed && (
        <div className="flex-1 flex flex-col py-4 px-4">
          <div className="mb-6">
            <h2 className="text-sm font-semibold text-gray-900 dark:text-gray-100 mb-3">Dashboard</h2>
            <div className="space-y-1">
              <NavLink
                to="/"
                end
                className={({ isActive }) =>
                  cn(
                    "w-full flex items-center gap-3 px-3 py-2 rounded-lg text-left transition-colors",
                    isActive
                      ? "bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300"
                      : "hover:bg-gray-100 dark:hover:bg-gray-800 text-gray-700 dark:text-gray-300"
                  )
                }
              >
                <Home className="w-4 h-4" />
                <span className="text-sm">Home</span>
              </NavLink>
              <NavLink
                to="/ai"
                className={({ isActive }) =>
                  cn(
                    "w-full flex items-center gap-3 px-3 py-2 rounded-lg text-left transition-colors",
                    isActive
                      ? "bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300"
                      : "hover:bg-gray-100 dark:hover:bg-gray-800 text-gray-700 dark:text-gray-300"
                  )
                }
              >
                <Bot className="w-4 h-4" />
                <span className="text-sm">AI</span>
              </NavLink>
            </div>
          </div>

          <div className="mb-6">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-sm font-semibold text-gray-900 dark:text-gray-100">Workspace</h2>
              <MoreHorizontal className="w-4 h-4 text-gray-500 dark:text-gray-400" />
            </div>
            <div className="space-y-1">
              <button className="w-full flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 text-left">
                <Folder className="w-4 h-4 text-gray-600 dark:text-gray-400" />
                <span className="text-sm text-gray-700 dark:text-gray-300">Projects</span>
              </button>
            </div>
          </div>

          <div className="mb-6">
            <h2 className="text-sm font-semibold text-gray-900 dark:text-gray-100 mb-3">Favorites</h2>
            <div className="space-y-1">
              <button className="w-full flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 text-left">
                <Star className="w-4 h-4 text-gray-600 dark:text-gray-400 fill-yellow-400 dark:fill-yellow-500" />
                <span className="text-sm text-gray-700 dark:text-gray-300">Dashboard</span>
              </button>
            </div>
          </div>

          {/* User section */}
          <div className="mt-auto pt-4 border-t border-gray-200 dark:border-gray-800">
            {user && (
              <div className="mb-3 px-3 py-2">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-full bg-blue-600 flex items-center justify-center">
                    <span className="text-white text-xs font-semibold">
                      {user.email?.charAt(0).toUpperCase() || 'U'}
                    </span>
                  </div>
                  {!isCollapsed && (
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-medium text-gray-900 dark:text-gray-100 truncate">
                        {user.email}
                      </p>
                    </div>
                  )}
                </div>
              </div>
            )}
            <button
              onClick={signOut}
              className={cn(
                "w-full flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 text-left transition-colors",
                "text-gray-700 dark:text-gray-300"
              )}
            >
              <LogOut className="w-4 h-4" />
              {!isCollapsed && <span className="text-sm">Sign out</span>}
            </button>
          </div>
        </div>
      )}

      {/* Collapse Button */}
      <button
        onClick={() => setIsCollapsed(!isCollapsed)}
        className="absolute top-6 -right-10 rounded-full w-6 h-6 bg-subtle/50 hover:bg-subtle/100 -rounded-full flex items-center justify-center shadow-sm hover:shadow-md transition-shadow z-10"
      >
        {isCollapsed ? (
          <ChevronRight className="w-3 h-3 text-gray-600 dark:text-gray-400" />
        ) : (
          <ChevronLeft className="w-3 h-3 text-gray-600 dark:text-gray-400" />
        )}
      </button>
    </div>
  );
}


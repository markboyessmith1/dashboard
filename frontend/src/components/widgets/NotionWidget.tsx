import { useEffect, useMemo, useState, useRef } from 'react';
import { Widget } from './Widget';
import { useWidgetData } from '@/hooks/useWidgetData';
import type { Widget as WidgetType } from '@/lib/api';
import { Clock, Plus } from 'lucide-react';
import type { WidgetAction } from './Widget';
import { SearchFilter } from './SearchFilter';
import { widgetApi } from '@/lib/api';

// Notion icon SVG
const NotionIcon = ({ className }: { className?: string }) => (
  <svg
    className={className}
    viewBox="0 0 24 24"
    fill="currentColor"
    xmlns="http://www.w3.org/2000/svg"
  >
    <path d="M4.459 4.208c.746.606 1.026.56 2.428.466l13.215-.793c.28 0 .047-.28-.046-.326L17.86 1.968c-.42-.326-.981-.7-2.055-.607L3.01 2.295c-.466.046-.56.28-.374.466zm.793 3.08v13.904c0 .747.373 1.027 1.214.98l14.523-.84c.841-.046.935-.56.935-1.167V6.354c0-.606-.233-.933-.748-.887l-15.177.887c-.56.047-.747.327-.747.933zm14.337.605c.093.42 0 .841-.42.888l-.7.14v10.264c-.608.327-1.168.514-1.635.514-.748 0-.935-.234-1.495-.933l-4.577-7.186v6.952L12.21 19s0 .841-1.168.841l-3.222.186c-.093-.186 0-.653.327-.746l.841-.233V9.854L7.822 9.76c-.094-.42.14-1.026.793-1.073l3.456-.233 4.764 7.279v-6.44l-1.215-.139c-.093-.514.28-.887.747-.933zM1.936 1.035l13.31-.98c1.634-.14 2.055-.047 3.082.7l4.249 2.986c.7.513.934.653.934 1.213v16.378c0 1.026-.373 1.634-1.68 1.726l-15.458.934c-.84.047-1.168-.186-1.168-.933V2.667c0-.839.374-1.54 1.447-1.632z"/>
  </svg>
);

interface NotionPage {
  id: string;
  title: string;
  icon?: string;
  url: string;
  lastEditedTime: string;
  parent?: {
    type: string;
    databaseId?: string;
    pageId?: string;
  };
}

export function NotionWidget({ widget }: { widget: WidgetType }) {
  const { data, loading, error, refetch } = useWidgetData<NotionPage[]>({
    widgetId: widget.id,
    refreshInterval: widget.refreshInterval || 600, // Default 10 minutes
  });
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedIndex, setSelectedIndex] = useState<number>(-1);
  const listContainerRef = useRef<HTMLDivElement>(null);
  const itemRefs = useRef<(HTMLDivElement | null)[]>([]);

  // Check if OAuth is needed
  const hasAuth = !!widget.dataSource.config?.accessToken;
  const needsAuth = !hasAuth && !loading;
  const authError = error?.message?.toLowerCase().includes('token') || 
                    error?.message?.toLowerCase().includes('authenticate');

  // Handle OAuth flow completion
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const notionAuth = params.get('notionAuth');
    const widgetId = params.get('widgetId');

    if (notionAuth === 'success' && widgetId === widget.id) {
      // Clear URL params
      window.history.replaceState({}, '', window.location.pathname);
      // Refetch data
      refetch();
    } else if (notionAuth === 'error' && widgetId === widget.id) {
      const errorMsg = params.get('error');
      console.error('Notion OAuth error:', errorMsg);
      // Clear URL params
      window.history.replaceState({}, '', window.location.pathname);
    }
  }, [widget.id, refetch]);

  const handleConnectNotion = () => {
    // Use full backend URL since window.location.href doesn't use Vite proxy
    const backendUrl = import.meta.env.VITE_API_URL || 'https://localhost:3001';
    window.location.href = `${backendUrl}/api/auth/notion?widgetId=${widget.id}`;
  };

  const handlePageClick = (page: NotionPage) => {
    // Ensure the Notion URL has the source=copy_link parameter
    // Format: https://www.notion.so/{workspace}/{title}-{id}?source=copy_link
    let notionUrl: string;
    try {
      const url = new URL(page.url);
      url.searchParams.set('source', 'copy_link');
      notionUrl = url.toString();
    } catch {
      // Fallback if URL parsing fails (shouldn't happen with Notion API)
      notionUrl = page.url.includes('?') 
        ? `${page.url}&source=copy_link`
        : `${page.url}?source=copy_link`;
    }
    
    // Open in new tab instead of drawer
    window.open(notionUrl, '_blank', 'noopener,noreferrer');
  };

  const handleCreatePage = async () => {
    try {
      const response = await widgetApi.createPage(widget.id);
      const newPage = response.data;
      if (newPage && newPage.url) {
        // Open the new page in a new tab
        window.open(newPage.url, '_blank', 'noopener,noreferrer');
        // Optionally refetch to show the new page in the list
        refetch();
      }
    } catch (error) {
      console.error('Failed to create Notion page:', error);
      // You could show a toast notification here if you have one
    }
  };

  const formatLastEdited = (lastEditedTime: string): string => {
    const date = new Date(lastEditedTime);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);

    if (diffMins < 1) return 'Just now';
    if (diffMins < 60) return `${diffMins}m ago`;
    if (diffHours < 24) return `${diffHours}h ago`;
    if (diffDays < 7) return `${diffDays}d ago`;
    
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  };

  const displayPages = useMemo(() => {
    if (!data) return [];
    
    // Filter pages based on search query (case-insensitive title matching)
    if (!searchQuery.trim()) {
      return data;
    }
    
    const query = searchQuery.toLowerCase().trim();
    return data.filter(page => 
      page.title?.toLowerCase().includes(query) ?? false
    );
  }, [data, searchQuery]);

  // Reset selected index when search query changes
  useEffect(() => {
    setSelectedIndex(-1);
  }, [searchQuery]);

  // Scroll selected item into view
  useEffect(() => {
    if (selectedIndex >= 0 && itemRefs.current[selectedIndex]) {
      itemRefs.current[selectedIndex]?.scrollIntoView({
        behavior: 'smooth',
        block: 'nearest',
      });
    }
  }, [selectedIndex]);

  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (displayPages.length === 0) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex(prev => {
        if (prev < displayPages.length - 1) {
          return prev + 1;
        }
        return prev; // Stop at bottom
      });
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex(prev => {
        if (prev > 0) {
          return prev - 1;
        } else if (prev === -1) {
          // If no selection, go to last item
          return displayPages.length - 1;
        }
        return prev; // Stop at top
      });
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const pageToOpen = selectedIndex >= 0 
        ? displayPages[selectedIndex] 
        : displayPages[0];
      if (pageToOpen) {
        handlePageClick(pageToOpen);
      }
    }
  };

  const renderPage = (page: NotionPage, index: number) => {
    const isSelected = selectedIndex === index;
    
    return (
      <div
        key={page.id}
        ref={(el) => {
          itemRefs.current[index] = el;
        }}
        className={`group flex items-start gap-3 py-2 border-b border-gray-100 dark:border-gray-800 last:border-b-0 transition-all cursor-pointer p-4 rounded-lg ${
          isSelected
            ? 'bg-blue-50 dark:bg-blue-900/20'
            : 'hover:bg-gray-50 dark:hover:bg-gray-800/50'
        }`}
        onClick={() => handlePageClick(page)}
      >
        <div className="flex-1 min-w-0">
          <div className="flex items-start gap-2">
            {page.icon && (
              <span className="text-base flex-shrink-0 mt-0.5">
                {page.icon.length === 1 ? page.icon : '📄'}
              </span>
            )}
            <span className={`text-sm flex-1 min-w-0 transition-colors ${
              isSelected
                ? 'text-blue-700 dark:text-blue-300'
                : 'text-gray-900 dark:text-gray-100 group-hover:text-blue-600 dark:group-hover:text-blue-400'
            }`}>
              <span className="truncate block">{page.title || 'Untitled'}</span>
            </span>
          </div>

          <div className="flex items-center gap-1.5 mt-1.5">
            <Clock className="w-3 h-3 text-gray-400" />
            <span className="text-xs text-gray-500 dark:text-gray-400">
              {formatLastEdited(page.lastEditedTime)}
            </span>
          </div>
        </div>
      </div>
    );
  };

  const actions: WidgetAction[] = hasAuth ? [{
    label: 'Add Note',
    onClick: handleCreatePage,
    icon: <Plus className="w-3 h-3" />,
    variant: 'primary',
  }] : [];

  if (needsAuth) {
    return (
      <Widget 
        title={
          <span className="flex items-center gap-2">
            <NotionIcon className="w-4 h-4" />
            <span>Notes</span>
          </span>
        } 
        loading={false} 
        error={null} 
        actions={actions}
      >
        <div className="text-center py-8">
          <p className="text-sm text-gray-500 dark:text-gray-400 mb-4">
            Connect your Notion account to view pages
          </p>
          <button
            onClick={handleConnectNotion}
            className="px-4 py-2 text-sm bg-blue-600 dark:bg-blue-500 text-white rounded-lg hover:bg-blue-700 dark:hover:bg-blue-600 transition-colors"
          >
            Connect Notion
          </button>
        </div>
      </Widget>
    );
  }

  if (authError) {
    return (
      <Widget 
        title={
          <span className="flex items-center gap-2">
            <NotionIcon className="w-4 h-4" />
            <span>Notes</span>
          </span>
        } 
        loading={false} 
        error={error} 
        actions={actions}
      >
        <div className="text-center py-8">
          <p className="text-sm text-gray-500 dark:text-gray-400 mb-4">
            Authentication failed. Please reconnect your Notion account.
          </p>
          <button
            onClick={handleConnectNotion}
            className="px-4 py-2 text-sm bg-blue-600 dark:bg-blue-500 text-white rounded-lg hover:bg-blue-700 dark:hover:bg-blue-600 transition-colors"
          >
            Reconnect Notion
          </button>
        </div>
      </Widget>
    );
  }

  return (
    <Widget 
      title={
        <span className="flex items-center gap-2">
          <NotionIcon className="w-4 h-4" />
          <span>Notes</span>
        </span>
      } 
      loading={loading} 
      error={error} 
      actions={actions}
    >
      {displayPages && (
        <div className="flex flex-col gap-2">
          {/* Sticky search input */}
          <SearchFilter
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            onKeyDown={handleSearchKeyDown}
            placeholder="Search pages..."
          />

          {/* Page list */}
          <div ref={listContainerRef} className="flex-1 overflow-y-auto">
            {displayPages.length === 0 ? (
              <div className="text-center py-8">
                <p className="text-sm text-gray-500 dark:text-gray-400">
                  {searchQuery.trim() ? 'No pages found matching your search' : 'No pages found'}
                </p>
              </div>
            ) : (
              <div className="space-y-0">
                {displayPages.map((page, index) => renderPage(page, index))}
              </div>
            )}
          </div>
        </div>
      )}
    </Widget>
  );
}


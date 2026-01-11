import { useWidgetData } from '@/hooks/useWidgetData';
import type { Widget as WidgetType } from '@/lib/api';
import { Loader2 } from 'lucide-react';

interface StreamData {
  streamUrl: string;
  embedUrl: string;
  title: string;
}

export function SkyNewsWidget({ widget }: { widget: WidgetType }) {
  const { data, loading, error } = useWidgetData<StreamData>({
    widgetId: widget.id,
    refreshInterval: widget.refreshInterval || 3600, // Default 1 hour (streams don't need frequent refresh)
    enabled: true,
  });

  // #region agent log
  if (typeof window !== 'undefined') {
    fetch('http://127.0.0.1:7243/ingest/002b75fd-daf8-4504-98ae-f508ca729efa',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'SkyNewsWidget.tsx:12',message:'SkyNewsWidget render',data:{widgetId:widget.id,loading,hasError:!!error,errorMessage:error?.message,hasData:!!data,embedUrl:data?.embedUrl,streamUrl:data?.streamUrl},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'C'})}).catch(()=>{});
  }
  // #endregion

  // Add autoplay parameter to YouTube URL
  const embedUrlWithAutoplay = data?.embedUrl 
    ? `${data.embedUrl}${data.embedUrl.includes('?') ? '&' : '?'}autoplay=1&mute=1`
    : null;

  return (
    <div className="bg-card rounded-3xl shadow-[0_2px_8px_rgba(0,0,0,0.08),0_1px_2px_rgba(0,0,0,0.04)] dark:shadow-[0_2px_8px_rgba(0,0,0,0.25),0_1px_2px_rgba(0,0,0,0.15)] h-full max-h-full flex flex-col overflow-hidden">
      {loading && (
        <div className="flex items-center justify-center h-full">
          <Loader2 className="w-5 h-5 text-gray-400 dark:text-gray-500 animate-spin" />
        </div>
      )}
      
      {error && (
        <div className="flex items-center gap-2 text-red-600 dark:text-red-400 text-sm p-4">
          <span>{error.message || 'Failed to load data'}</span>
        </div>
      )}
      
      {!loading && !error && data && embedUrlWithAutoplay && (
        <div className="w-full h-full min-h-0 bg-black rounded-3xl overflow-hidden">
          {/* YouTube embed - fills entire widget space */}
          <iframe
            src={embedUrlWithAutoplay}
            title={data.title || 'Sky News Live'}
            className="w-full h-full border-0"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            referrerPolicy="strict-origin-when-cross-origin"
            allowFullScreen
            onLoad={() => {
              // #region agent log
              fetch('http://127.0.0.1:7243/ingest/002b75fd-daf8-4504-98ae-f508ca729efa',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'SkyNewsWidget.tsx:32',message:'iframe onLoad event',data:{embedUrl:embedUrlWithAutoplay},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'D'})}).catch(()=>{});
              // #endregion
            }}
            onError={() => {
              // #region agent log
              fetch('http://127.0.0.1:7243/ingest/002b75fd-daf8-4504-98ae-f508ca729efa',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'SkyNewsWidget.tsx:37',message:'iframe onError event',data:{embedUrl:embedUrlWithAutoplay},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'D'})}).catch(()=>{});
              // #endregion
            }}
          />
        </div>
      )}
      
      {!loading && !error && data && !embedUrlWithAutoplay && (
        <div className="text-sm text-gray-500 dark:text-gray-400 text-center py-4">
          No stream URL available.
        </div>
      )}
    </div>
  );
}


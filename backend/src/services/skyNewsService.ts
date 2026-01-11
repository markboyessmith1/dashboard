export interface SkyNewsConfig {
  streamUrl?: string; // Optional custom stream URL override
}

export interface StreamData {
  streamUrl: string;
  embedUrl: string;
  title: string;
}

export class SkyNewsService {
  /**
   * Get Sky News live stream data
   * Returns the embed URL for Sky News live stream
   * Supports custom stream URLs or attempts to fetch from Sky News website
   */
  async getStreamData(config: SkyNewsConfig): Promise<{ data: StreamData | null; error?: string }> {
    // #region agent log
    fetch('http://127.0.0.1:7243/ingest/002b75fd-daf8-4504-98ae-f508ca729efa',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'skyNewsService.ts:17',message:'getStreamData entry',data:{hasCustomUrl:!!config.streamUrl,customUrl:config.streamUrl},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'A'})}).catch(()=>{});
    // #endregion
    try {
      // If a custom stream URL is provided, use it
      if (config.streamUrl) {
        // #region agent log
        fetch('http://127.0.0.1:7243/ingest/002b75fd-daf8-4504-98ae-f508ca729efa',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'skyNewsService.ts:21',message:'using custom stream URL',data:{streamUrl:config.streamUrl},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'A'})}).catch(()=>{});
        // #endregion
        
        // Handle blob URLs - they need special handling
        let embedUrl = config.streamUrl;
        if (config.streamUrl.startsWith('blob:')) {
          // Blob URLs can't be used directly in iframes from different origins
          // Fall back to YouTube live stream
          embedUrl = 'https://www.youtube.com/embed/YDvsBbKfLPA';
        }
        
        return {
          data: {
            streamUrl: config.streamUrl,
            embedUrl: embedUrl,
            title: 'Sky News Live',
          },
        };
      }

      // Use Sky News official YouTube live stream
      // Sky News YouTube live stream video ID: YDvsBbKfLPA
      // This is the official Sky News 24/7 live stream
      const defaultEmbedUrl = 'https://www.youtube.com/embed/YDvsBbKfLPA';
      
      // #region agent log
      fetch('http://127.0.0.1:7243/ingest/002b75fd-daf8-4504-98ae-f508ca729efa',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'skyNewsService.ts:48',message:'using Sky News YouTube live stream embed',data:{defaultEmbedUrl,videoId:'YDvsBbKfLPA'},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'B'})}).catch(()=>{});
      // #endregion
      
      const result = {
        data: {
          streamUrl: defaultEmbedUrl,
          embedUrl: defaultEmbedUrl,
          title: 'Sky News Live',
        },
      };
      
      // #region agent log
      fetch('http://127.0.0.1:7243/ingest/002b75fd-daf8-4504-98ae-f508ca729efa',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'skyNewsService.ts:58',message:'returning stream data',data:{embedUrl:result.data.embedUrl,streamUrl:result.data.streamUrl},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'B'})}).catch(()=>{});
      // #endregion
      
      return result;
    } catch (error) {
      // #region agent log
      fetch('http://127.0.0.1:7243/ingest/002b75fd-daf8-4504-98ae-f508ca729efa',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'skyNewsService.ts:62',message:'error in getStreamData',data:{errorMessage:error instanceof Error ? error.message : String(error)},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'E'})}).catch(()=>{});
      // #endregion
      return {
        data: null,
        error: error instanceof Error ? error.message : 'Failed to fetch Sky News stream data',
      };
    }
  }
}

export const skyNewsService = new SkyNewsService();


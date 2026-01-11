import { useState, useEffect } from 'react';
import { widgetApi } from '@/lib/api';

interface UseWidgetDataOptions {
  widgetId: string;
  refreshInterval?: number;
  enabled?: boolean;
}

export function useWidgetData<T = any>({ 
  widgetId, 
  refreshInterval,
  enabled = true 
}: UseWidgetDataOptions) {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  const fetchData = async (silent = false) => {
    if (!enabled) return;
    
    try {
      if (!silent) {
        setLoading(true);
        setError(null);
      }
      const response = await widgetApi.getData(widgetId);
      setData(response.data);
    } catch (err) {
      if (!silent) {
        setError(err instanceof Error ? err : new Error('Failed to fetch widget data'));
      } else {
        // Silent failures should still log for debugging
        console.error('Silent refetch failed:', err);
      }
    } finally {
      if (!silent) {
        setLoading(false);
      }
    }
  };

  const silentRefetch = async () => {
    await fetchData(true);
  };

  useEffect(() => {
    if (!enabled) return;
    
    // Initial fetch with loading state
    fetchData(false);

    // Subsequent updates should be silent (no loading state, just update data)
    if (refreshInterval && refreshInterval > 0) {
      const interval = setInterval(() => fetchData(true), refreshInterval * 1000);
      return () => clearInterval(interval);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [widgetId, refreshInterval, enabled]);

  return { data, loading, error, refetch: fetchData, silentRefetch };
}


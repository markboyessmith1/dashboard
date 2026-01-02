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

  const fetchData = async () => {
    if (!enabled) return;
    
    try {
      setLoading(true);
      setError(null);
      const response = await widgetApi.getData(widgetId);
      setData(response.data);
    } catch (err) {
      setError(err instanceof Error ? err : new Error('Failed to fetch widget data'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!enabled) return;
    
    fetchData();

    if (refreshInterval && refreshInterval > 0) {
      const interval = setInterval(fetchData, refreshInterval * 1000);
      return () => clearInterval(interval);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [widgetId, refreshInterval, enabled]);

  return { data, loading, error, refetch: fetchData };
}


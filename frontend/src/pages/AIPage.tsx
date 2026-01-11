import { useEffect, useState } from 'react';
import { Dashboard } from '@/components/layout/Dashboard';
import { WidgetRegistry } from '@/components/widgets/WidgetRegistry';
import { widgetApi, dashboardApi } from '@/lib/api';
import type { Widget } from '@/lib/api';

export function AIPage() {
  const [widgets, setWidgets] = useState<Widget[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    fetchWidgets();
  }, []);

  const fetchWidgets = async () => {
    try {
      setLoading(true);
      setError(null);
      
      // First, ensure "Top LLMs by News Volume" widget exists and is in 'ai' dashboard
      const allWidgetsResponse = await widgetApi.getAll();
      const allWidgets = allWidgetsResponse.data;
      const llmRankingWidget = allWidgets.find(w => w.title === 'Top LLMs by News Volume' && w.type === 'llmranking');
      
      // Get or create 'ai' dashboard
      let dashboardResponse;
      try {
        dashboardResponse = await dashboardApi.getByName('ai');
      } catch {
        // Dashboard doesn't exist, create it
        dashboardResponse = await dashboardApi.update(
          { layout: { columns: 4, rows: 4 }, widgets: [] },
          { name: 'ai' }
        );
      }
      
      const dashboard = dashboardResponse.data;
      let aiWidgetIds = dashboard?.widgets || [];
      
      // Create "Top LLMs by News Volume" widget if it doesn't exist
      let llmRankingWidgetId = llmRankingWidget?.id;
      if (!llmRankingWidget) {
        try {
          const newWidget = await widgetApi.create({
            type: 'llmranking',
            title: 'Top LLMs by News Volume',
            position: { x: 0, y: 1 },
            size: { width: 1, height: 1 },
            dataSource: {
              type: 'llmranking',
              config: {},
            },
            refreshInterval: 3600,
          });
          llmRankingWidgetId = newWidget.data.id;
        } catch (createErr) {
          console.error('Failed to create Top LLMs by News Volume widget:', createErr);
        }
      }
      
      // Ensure "Top LLMs by News Volume" is in 'ai' dashboard
      if (llmRankingWidgetId && !aiWidgetIds.includes(llmRankingWidgetId)) {
        aiWidgetIds = [...aiWidgetIds, llmRankingWidgetId];
      }
      
      // Ensure "Top LLMs by News Volume" is NOT in 'home' dashboard
      try {
        const homeDashboardResponse = await dashboardApi.getByName('home');
        const homeDashboard = homeDashboardResponse.data;
        if (homeDashboard && llmRankingWidgetId) {
          const homeWidgetIds = homeDashboard.widgets || [];
          if (homeWidgetIds.includes(llmRankingWidgetId)) {
            const updatedHomeWidgetIds = homeWidgetIds.filter(id => id !== llmRankingWidgetId);
            await dashboardApi.update(
              { widgets: updatedHomeWidgetIds },
              { name: 'home' }
            );
          }
        }
      } catch (homeErr) {
        // Home dashboard might not exist yet, that's okay
        console.error('Failed to update home dashboard:', homeErr);
      }
      
      // Update 'ai' dashboard with current widget IDs
      if (dashboard) {
        await dashboardApi.update(
          { widgets: aiWidgetIds },
          { name: 'ai' }
        );
      }
      
      // Fetch widgets from 'ai' dashboard
      const response = await widgetApi.getAll({ dashboard: 'ai' });
      let widgetsList = response.data;
      
      // Sort widgets by position (y first, then x)
      widgetsList = [...widgetsList].sort((a, b) => {
        const aY = a.position.y ?? 0;
        const bY = b.position.y ?? 0;
        if (aY !== bY) return aY - bY;
        return (a.position.x ?? 0) - (b.position.x ?? 0);
      });
      
      setWidgets(widgetsList);
    } catch (err: any) {
      // Extract error message from axios response if available
      const errorMessage = err?.response?.data?.error || err?.message || 'Failed to fetch widgets';
      setError(new Error(errorMessage));
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dashboard
      firstRowWidgets={
        !loading && !error
          ? widgets.filter(w => (w.position.y ?? 0) === 0)
          : undefined
      }
      secondRowWidgets={
        !loading && !error
          ? widgets.filter(w => (w.position.y ?? 0) === 1)
          : undefined
      }
      renderWidget={(widget) => <WidgetRegistry key={widget.id} widget={widget} />}
      loading={loading}
      error={error}
      isEmpty={!loading && !error && widgets.length === 0}
    />
  );
}


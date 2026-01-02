import { useEffect, useState } from 'react';
import { Sidebar } from './components/layout/Sidebar';
import { TopBar } from './components/layout/TopBar';
import { Dashboard } from './components/layout/Dashboard';
import { WidgetRegistry } from './components/widgets/WidgetRegistry';
import { widgetApi, Widget } from './lib/api';
import './App.css';

function App() {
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
      const response = await widgetApi.getAll();
      setWidgets(response.data);
    } catch (err) {
      setError(err instanceof Error ? err : new Error('Failed to fetch widgets'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex h-screen bg-white">
      <Sidebar />
      <div className="flex-1 flex flex-col overflow-hidden bg-gray-50">
        <TopBar />
        <Dashboard>
          {loading && (
            <div className="col-span-full flex items-center justify-center py-12">
              <div className="text-gray-500">Loading widgets...</div>
            </div>
          )}
          {error && (
            <div className="col-span-full flex items-center justify-center py-12">
              <div className="text-red-600">Error: {error.message}</div>
            </div>
          )}
          {!loading && !error && widgets.length === 0 && (
            <div className="col-span-full flex items-center justify-center py-12">
              <div className="text-center">
                <p className="text-gray-500 mb-4">No widgets configured</p>
                <p className="text-sm text-gray-400">Add widgets to get started</p>
              </div>
            </div>
          )}
          {!loading && !error && widgets.map((widget) => (
            <WidgetRegistry key={widget.id} widget={widget} />
          ))}
        </Dashboard>
      </div>
    </div>
  );
}

export default App;

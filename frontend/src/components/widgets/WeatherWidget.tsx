import { Widget, WidgetProps } from './Widget';
import { useWidgetData } from '@/hooks/useWidgetData';
import { Widget as WidgetType } from '@/lib/api';
import { Cloud, Sun, CloudRain, Wind } from 'lucide-react';

interface WeatherData {
  temperature: number;
  condition: string;
  humidity: number;
  windSpeed: number;
  location: string;
}

export function WeatherWidget({ widget }: { widget: WidgetType }) {
  const { data, loading, error } = useWidgetData<WeatherData>({
    widgetId: widget.id,
    refreshInterval: widget.refreshInterval || 300, // Default 5 minutes
  });

  const getWeatherIcon = (condition: string) => {
    const lower = condition.toLowerCase();
    if (lower.includes('rain') || lower.includes('storm')) {
      return <CloudRain className="w-8 h-8 text-blue-500" />;
    } else if (lower.includes('cloud')) {
      return <Cloud className="w-8 h-8 text-gray-400" />;
    } else {
      return <Sun className="w-8 h-8 text-yellow-500" />;
    }
  };

  return (
    <Widget title={widget.title} loading={loading} error={error}>
      {data && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              {getWeatherIcon(data.condition)}
              <div>
                <div className="text-3xl font-medium text-gray-900">
                  {data.temperature}°
                </div>
                <div className="text-sm text-gray-500 mt-0.5">{data.condition}</div>
              </div>
            </div>
          </div>
          
          <div className="pt-4 border-t border-gray-100">
            <div className="text-xs font-medium text-gray-700 mb-3">{data.location}</div>
            <div className="grid grid-cols-2 gap-4 text-xs">
              <div className="flex items-center gap-2">
                <Wind className="w-4 h-4 text-gray-400" />
                <span className="text-gray-600">{data.windSpeed} km/h</span>
              </div>
              <div className="text-gray-600">
                Humidity: {data.humidity}%
              </div>
            </div>
          </div>
        </div>
      )}
    </Widget>
  );
}


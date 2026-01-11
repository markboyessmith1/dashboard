import { Widget } from './Widget';
import { useWidgetData } from '@/hooks/useWidgetData';
import type { Widget as WidgetType } from '@/lib/api';
import { Cloud, Sun, CloudRain, Wind } from 'lucide-react';

interface WeatherData {
  temperature: number;
  condition: string;
  humidity: number;
  windSpeed: number;
  location: string;
  error?: string;
}

export function WeatherWidget({ widget }: { widget: WidgetType }) {
  const { data, loading, error } = useWidgetData<WeatherData | WeatherData[]>({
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

  const renderLocationWeather = (weather: WeatherData) => {
    if (weather.error) {
      return (
        <div className="space-y-3">
          <div className="text-xs font-medium text-gray-700 dark:text-gray-300">{weather.location}</div>
          <div className="text-sm text-red-600 dark:text-red-400">{weather.error}</div>
        </div>
      );
    }

    return (
      <div className="space-y-3">
        <div className="flex items-center gap-3">
          {getWeatherIcon(weather.condition)}
          <div>
            <div className="text-2xl font-medium text-gray-900 dark:text-gray-100">
              {weather.temperature}°
            </div>
            <div className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">{weather.condition}</div>
          </div>
        </div>
        
        <div className="pt-2 border-t border-gray-100 dark:border-gray-800">
          <div className="text-xs font-medium text-gray-700 dark:text-gray-300 mb-2">{weather.location}</div>
          <div className="space-y-1.5 text-xs">
            <div className="flex items-center gap-2">
              <Wind className="w-3.5 h-3.5 text-gray-400 dark:text-gray-500" />
              <span className="text-gray-600 dark:text-gray-400">{weather.windSpeed} km/h</span>
            </div>
            <div className="text-gray-600 dark:text-gray-400">
              Humidity: {weather.humidity}%
            </div>
          </div>
        </div>
      </div>
    );
  };

  return (
    <Widget loading={loading} error={error}>
      {data && (
        <div>
          {Array.isArray(data) ? (
            // Multiple locations - two columns
            <div className="grid grid-cols-2 gap-4">
              {data.map((weather, index) => (
                <div key={index}>
                  {renderLocationWeather(weather)}
                </div>
              ))}
            </div>
          ) : (
            // Single location - backward compatibility
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-4">
                  {getWeatherIcon(data.condition)}
                  <div>
                    <div className="text-3xl font-medium text-gray-900 dark:text-gray-100">
                      {data.temperature}°
                    </div>
                    <div className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">{data.condition}</div>
                  </div>
                </div>
              </div>
              
              <div className="pt-4 border-t border-gray-100 dark:border-gray-800">
                <div className="text-xs font-medium text-gray-700 dark:text-gray-300 mb-3">{data.location}</div>
                <div className="grid grid-cols-2 gap-4 text-xs">
                  <div className="flex items-center gap-2">
                    <Wind className="w-4 h-4 text-gray-400 dark:text-gray-500" />
                    <span className="text-gray-600 dark:text-gray-400">{data.windSpeed} km/h</span>
                  </div>
                  <div className="text-gray-600 dark:text-gray-400">
                    Humidity: {data.humidity}%
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </Widget>
  );
}


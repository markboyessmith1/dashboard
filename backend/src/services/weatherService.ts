import dotenv from 'dotenv';

dotenv.config();

interface WeatherConfig {
  location?: string;
  locations?: string[];
  apiKey?: string;
}

interface WeatherData {
  temperature: number;
  condition: string;
  humidity: number;
  windSpeed: number;
  location: string;
}

interface OpenWeatherMapResponse {
  main: {
    temp: number;
    humidity: number;
  };
  weather: Array<{
    main: string;
    description: string;
  }>;
  wind: {
    speed: number; // in m/s
  };
  name: string;
}

export class WeatherService {
  private async fetchSingleLocation(location: string, apiKey: string): Promise<WeatherData> {
    const url = `https://api.openweathermap.org/data/2.5/weather?q=${encodeURIComponent(location)}&appid=${apiKey}&units=metric`;
    // #region agent log
    fetch('http://127.0.0.1:7243/ingest/002b75fd-daf8-4504-98ae-f508ca729efa',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'weatherService.ts:35',message:'fetching weather API',data:{location,urlLength:url.length},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'E'})}).catch(()=>{});
    // #endregion
    const response = await fetch(url);
    // #region agent log
    fetch('http://127.0.0.1:7243/ingest/002b75fd-daf8-4504-98ae-f508ca729efa',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'weatherService.ts:38',message:'weather API response',data:{location,status:response.status,statusText:response.statusText,ok:response.ok},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'E'})}).catch(()=>{});
    // #endregion
    if (!response.ok) {
      if (response.status === 401) {
        throw new Error('Invalid OpenWeatherMap API key');
      }
      if (response.status === 404) {
        throw new Error(`Location "${location}" not found`);
      }
      const errorText = await response.text();
      // #region agent log
      fetch('http://127.0.0.1:7243/ingest/002b75fd-daf8-4504-98ae-f508ca729efa',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'weatherService.ts:48',message:'weather API error response',data:{location,status:response.status,errorText},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'E'})}).catch(()=>{});
      // #endregion
      throw new Error(`Weather API error: ${response.status} ${errorText}`);
    }

    const apiData = await response.json() as OpenWeatherMapResponse;

    // Convert wind speed from m/s to km/h
    const windSpeedKmh = Math.round(apiData.wind.speed * 3.6);

    // Map weather condition to a more user-friendly format
    const conditionMap: Record<string, string> = {
      'Clear': 'Sunny',
      'Clouds': 'Cloudy',
      'Rain': 'Rainy',
      'Drizzle': 'Rainy',
      'Thunderstorm': 'Stormy',
      'Snow': 'Snowy',
      'Mist': 'Misty',
      'Fog': 'Foggy',
      'Haze': 'Hazy',
    };
    
    const condition = conditionMap[apiData.weather[0].main] || apiData.weather[0].main;

    return {
      temperature: Math.round(apiData.main.temp),
      condition,
      humidity: apiData.main.humidity,
      windSpeed: windSpeedKmh,
      location: apiData.name,
    };
  }

  async getWeatherData(config: WeatherConfig): Promise<{ data: WeatherData | WeatherData[] | null; error?: string }> {
    // #region agent log
    fetch('http://127.0.0.1:7243/ingest/002b75fd-daf8-4504-98ae-f508ca729efa',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'weatherService.ts:80',message:'getWeatherData entry',data:{hasConfigApiKey:!!config.apiKey,hasEnvApiKey:!!process.env.OPENWEATHERMAP_API_KEY,location:config.location,locations:config.locations},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'A'})}).catch(()=>{});
    // #endregion
    const apiKey = config.apiKey || process.env.OPENWEATHERMAP_API_KEY;

    if (!apiKey) {
      // #region agent log
      fetch('http://127.0.0.1:7243/ingest/002b75fd-daf8-4504-98ae-f508ca729efa',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'weatherService.ts:84',message:'missing API key',data:{},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'A'})}).catch(()=>{});
      // #endregion
      return {
        data: null,
        error: 'OpenWeatherMap API key is required. Please set OPENWEATHERMAP_API_KEY environment variable or provide it in the widget config.',
      };
    }

    // Handle multiple locations
    if (config.locations && Array.isArray(config.locations) && config.locations.length > 0) {
      try {
        // Fetch all locations in parallel
        const weatherPromises = config.locations.map(location => 
          this.fetchSingleLocation(location, apiKey).catch(error => {
            // Return error data for failed locations
            return {
              temperature: 0,
              condition: 'Error',
              humidity: 0,
              windSpeed: 0,
              location: location,
              error: error instanceof Error ? error.message : 'Failed to fetch weather',
            } as WeatherData & { error?: string };
          })
        );

        const results = await Promise.all(weatherPromises);
        
        // Filter out any errors if needed, or return all results
        return { data: results };
      } catch (error) {
        return {
          data: null,
          error: error instanceof Error ? error.message : 'Failed to fetch weather data',
        };
      }
    }

    // Handle single location (backward compatibility)
    const location = config.location || 'London';
    try {
      // #region agent log
      fetch('http://127.0.0.1:7243/ingest/002b75fd-daf8-4504-98ae-f508ca729efa',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'weatherService.ts:121',message:'fetching single location',data:{location,hasApiKey:!!apiKey},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'E'})}).catch(()=>{});
      // #endregion
      const weatherData = await this.fetchSingleLocation(location, apiKey);
      // #region agent log
      fetch('http://127.0.0.1:7243/ingest/002b75fd-daf8-4504-98ae-f508ca729efa',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'weatherService.ts:123',message:'fetchSingleLocation success',data:{location,hasData:!!weatherData},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'E'})}).catch(()=>{});
      // #endregion
      return { data: weatherData };
    } catch (error) {
      // #region agent log
      fetch('http://127.0.0.1:7243/ingest/002b75fd-daf8-4504-98ae-f508ca729efa',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'weatherService.ts:125',message:'fetchSingleLocation error',data:{location,errorMessage:error instanceof Error ? error.message : String(error),errorStack:error instanceof Error ? error.stack : undefined},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'E'})}).catch(()=>{});
      // #endregion
      return {
        data: null,
        error: error instanceof Error ? error.message : 'Failed to fetch weather data',
      };
    }
  }
}

export const weatherService = new WeatherService();



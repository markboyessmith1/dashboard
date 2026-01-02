interface WeatherConfig {
  location?: string;
  apiKey?: string;
}

interface WeatherData {
  temperature: number;
  condition: string;
  humidity: number;
  windSpeed: number;
  location: string;
}

export class WeatherService {
  async getWeatherData(config: WeatherConfig): Promise<{ data: WeatherData | null; error?: string }> {
    // Mock weather data for now
    // In production, this would call a real weather API like OpenWeatherMap
    const location = config.location || 'London';
    
    // Simulate API delay
    await new Promise(resolve => setTimeout(resolve, 500));
    
    // Mock weather data
    const mockData: WeatherData = {
      temperature: Math.floor(Math.random() * 15) + 15, // 15-30°C
      condition: ['Sunny', 'Cloudy', 'Partly Cloudy', 'Rainy'][Math.floor(Math.random() * 4)],
      humidity: Math.floor(Math.random() * 40) + 40, // 40-80%
      windSpeed: Math.floor(Math.random() * 20) + 5, // 5-25 km/h
      location,
    };

    return { data: mockData };
  }
}

export const weatherService = new WeatherService();


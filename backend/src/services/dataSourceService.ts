import { DataSourceConfig } from '../models/Widget';
import { weatherService } from './weatherService';

export interface DataSourceResult {
  data: any;
  error?: string;
}

export class DataSourceService {
  async fetchData(config: DataSourceConfig): Promise<DataSourceResult> {
    try {
      switch (config.type) {
        case 'weather':
          return await weatherService.getWeatherData(config.config);
        
        case 'rest':
          return await this.fetchRestApi(config.config);
        
        case 'database':
          return await this.fetchDatabase(config.config);
        
        case 'filesystem':
          return await this.fetchFilesystem(config.config);
        
        default:
          return {
            data: null,
            error: `Unknown data source type: ${config.type}`,
          };
      }
    } catch (error) {
      return {
        data: null,
        error: error instanceof Error ? error.message : 'Unknown error',
      };
    }
  }

  private async fetchRestApi(config: Record<string, any>): Promise<DataSourceResult> {
    const { url, method = 'GET', headers = {}, body } = config;
    
    if (!url) {
      return { data: null, error: 'REST API URL is required' };
    }

    try {
      const response = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          ...headers,
        },
        body: body ? JSON.stringify(body) : undefined,
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const data = await response.json();
      return { data };
    } catch (error) {
      return {
        data: null,
        error: error instanceof Error ? error.message : 'Failed to fetch REST API',
      };
    }
  }

  private async fetchDatabase(config: Record<string, any>): Promise<DataSourceResult> {
    // Placeholder for database queries
    // This would connect to MongoDB or another database based on config
    return {
      data: null,
      error: 'Database data source not yet implemented',
    };
  }

  private async fetchFilesystem(config: Record<string, any>): Promise<DataSourceResult> {
    // Placeholder for filesystem access
    // This would read files based on config
    return {
      data: null,
      error: 'Filesystem data source not yet implemented',
    };
  }
}

export const dataSourceService = new DataSourceService();


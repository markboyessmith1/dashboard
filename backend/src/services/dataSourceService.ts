import { DataSourceConfig } from '../models/Widget';
import { weatherService } from './weatherService';
import { todoistService } from './todoistService';
import { googleNewsService } from './googleNewsService';
import { stockService } from './stockService';
import { googleCalendarService } from './googleCalendarService';
import { icloudCalendarService } from './icloudCalendarService';
import { skyNewsService } from './skyNewsService';
import { monocle24Service } from './monocle24Service';
import { notionService } from './notionService';
import { llmRankingService } from './llmRankingService';

export interface DataSourceResult {
  data: any;
  error?: string;
}

export class DataSourceService {
  async fetchData(config: DataSourceConfig): Promise<DataSourceResult> {
    // #region agent log
    fetch('http://127.0.0.1:7243/ingest/002b75fd-daf8-4504-98ae-f508ca729efa',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'dataSourceService.ts:14',message:'fetchData entry',data:{dataSourceType:config.type,hasConfig:!!config.config,configKeys:config.config ? Object.keys(config.config) : []},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'C'})}).catch(()=>{});
    // #endregion
    try {
      switch (config.type) {
        case 'weather':
          // #region agent log
          fetch('http://127.0.0.1:7243/ingest/002b75fd-daf8-4504-98ae-f508ca729efa',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'dataSourceService.ts:18',message:'calling weatherService.getWeatherData',data:{hasApiKey:!!(config.config?.apiKey || process.env.OPENWEATHERMAP_API_KEY)},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'A'})}).catch(()=>{});
          // #endregion
          return await weatherService.getWeatherData(config.config as any);
        
        case 'todoist':
          // #region agent log
          fetch('http://127.0.0.1:7243/ingest/002b75fd-daf8-4504-98ae-f508ca729efa',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'dataSourceService.ts:21',message:'calling todoistService.getTasks',data:{hasApiToken:!!(config.config?.apiToken || process.env.TODOIST_API_TOKEN)},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'A'})}).catch(()=>{});
          // #endregion
          return await todoistService.getTasks(config.config as any);
        
        case 'googlenews':
          return await googleNewsService.getNewsData(config.config as any);
        
        case 'stock':
          // Handle multiple stocks overlay - expects symbols array in config
          if (config.config?.symbols && Array.isArray(config.config.symbols)) {
            return await stockService.getMultipleStockData(config.config.symbols);
          }
          // Fall back to single stock behavior for backward compatibility
          return await stockService.getStockData(config.config as any);
        
        case 'crypto':
          // Handle crypto composite chart - expects symbols array in config
          if (config.config?.symbols && Array.isArray(config.config.symbols)) {
            return await stockService.getMultipleStockData(config.config.symbols);
          }
          return {
            data: null,
            error: 'Crypto data source requires symbols array in config',
          };
        
        case 'googlecalendar':
          return await googleCalendarService.getEvents(config.config as any);
        
        case 'icloudcalendar':
          return await icloudCalendarService.getEvents(config.config as any);
        
        case 'skynews':
          return await skyNewsService.getStreamData(config.config as any);
        
        case 'monocle24':
          return await monocle24Service.getStreamData(config.config as any);
        
        case 'notion':
          return await notionService.searchPages(config.config as any);
        
        case 'llmranking':
          return await llmRankingService.getRankedLLMs();
        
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
      // #region agent log
      fetch('http://127.0.0.1:7243/ingest/002b75fd-daf8-4504-98ae-f508ca729efa',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'dataSourceService.ts:47',message:'fetchData catch block',data:{dataSourceType:config.type,errorMessage:error instanceof Error ? error.message : String(error),errorStack:error instanceof Error ? error.stack : undefined},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'D'})}).catch(()=>{});
      // #endregion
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



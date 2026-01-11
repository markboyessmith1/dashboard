import dotenv from 'dotenv';

dotenv.config();

interface StockConfig {
  symbol?: string;
  apiKey?: string; // No longer required, kept for backward compatibility
}

interface StockData {
  symbol: string;
  price: number;
  change: number;
  changePercent: number;
  volume: number;
  lastUpdated: string;
  chartData: Array<{ time: string; price: number }>;
}

interface YahooFinanceResponse {
  chart: {
    result: Array<{
      meta: {
        symbol: string;
        regularMarketPrice: number;
        previousClose: number;
        regularMarketVolume: number;
        regularMarketTime: number;
        chartPreviousClose?: number;
      };
      timestamp: number[];
      indicators: {
        quote: Array<{
          close: number[];
          open: number[];
          high: number[];
          low: number[];
          volume: number[];
        }>;
      };
    }>;
    error?: any;
  };
}

export class StockService {
  private async fetchYahooFinanceData(symbol: string, interval: string = '1m', range: string = '1d'): Promise<YahooFinanceResponse> {
    // Yahoo Finance API endpoint - no API key required
    const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?interval=${interval}&range=${range}`;
    
    try {
      const response = await fetch(url, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36',
        },
      });
      
      if (!response.ok) {
        throw new Error(`Yahoo Finance API error: ${response.status} ${response.statusText}`);
      }

      const data = await response.json() as YahooFinanceResponse;
      
      if (data.chart?.error) {
        throw new Error(`Yahoo Finance API error: ${JSON.stringify(data.chart.error)}`);
      }
      
      if (!data.chart?.result || data.chart.result.length === 0) {
        throw new Error(`No data returned from Yahoo Finance for symbol ${symbol}`);
      }

      return data;
    } catch (error) {
      if (error instanceof Error) {
        throw error;
      }
      throw new Error(`Failed to fetch Yahoo Finance data: ${String(error)}`);
    }
  }

  async getStockData(config: StockConfig): Promise<{ data: StockData | null; error?: string }> {
    const symbol = config.symbol || 'SPY';

    try {
      // Fetch current price with intraday data
      const yahooData = await this.fetchYahooFinanceData(symbol, '1m', '1d');
      const result = yahooData.chart.result[0];
      const meta = result.meta;
      
      if (!meta || meta.regularMarketPrice === undefined || meta.previousClose === undefined) {
        throw new Error('Invalid data received from Yahoo Finance API');
      }
      
      const price = meta.regularMarketPrice;
      const previousClose = meta.previousClose || meta.chartPreviousClose || price;
      const change = price - previousClose;
      const changePercent = previousClose !== 0 ? (change / previousClose) * 100 : 0;
      const volume = meta.regularMarketVolume || 0;
      
      // Convert timestamp to date string
      const lastUpdated = meta.regularMarketTime 
        ? new Date(meta.regularMarketTime * 1000).toISOString().split('T')[0]
        : new Date().toISOString().split('T')[0];

      // Fetch weekly chart data (5 days, daily intervals)
      let chartData: Array<{ time: string; price: number }> = [];
      try {
        const weeklyData = await this.fetchYahooFinanceData(symbol, '1d', '5d');
        const weeklyResult = weeklyData.chart.result[0];
        
        if (weeklyResult.timestamp && weeklyResult.indicators?.quote?.[0]?.close) {
          const timestamps = weeklyResult.timestamp;
          const closes = weeklyResult.indicators.quote[0].close;
          
          const chartEntries = timestamps.map((timestamp, idx) => {
            const closePrice = closes[idx];
            
            if (closePrice === null || closePrice === undefined || isNaN(closePrice)) {
              return null;
            }
            
            // Convert timestamp to date string (MM/DD format)
            const dateObj = new Date(timestamp * 1000);
            const month = dateObj.getMonth() + 1;
            const day = dateObj.getDate();
            const formattedTime = `${month}/${day}`;
            
            return {
              time: formattedTime,
              price: closePrice,
            };
          }).filter((entry): entry is { time: string; price: number } => entry !== null);
          
          chartData = chartEntries;
        }
      } catch (chartError) {
        // Chart data is optional, log error but don't fail
        console.error('Error processing weekly chart data:', chartError);
        chartData = [];
      }

      const stockData: StockData = {
        symbol: meta.symbol || symbol,
        price,
        change,
        changePercent,
        volume,
        lastUpdated,
        chartData,
      };

      return { data: stockData };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Failed to fetch stock data';
      console.error(`StockService.getStockData error for symbol ${symbol}:`, errorMessage, error);
      
      return {
        data: null,
        error: errorMessage,
      };
    }
  }

  async getMultipleStockData(symbols: string[]): Promise<{ data: StockData[] | null; error?: string }> {
    try {
      const results = await Promise.all(
        symbols.map(symbol => this.getStockData({ symbol }))
      );

      const data: StockData[] = [];
      const errors: string[] = [];

      for (let i = 0; i < results.length; i++) {
        if (results[i].data) {
          data.push(results[i].data!);
        } else if (results[i].error) {
          errors.push(`${symbols[i]}: ${results[i].error}`);
        }
      }

      if (data.length === 0) {
        return {
          data: null,
          error: `Failed to fetch data for all symbols: ${errors.join('; ')}`,
        };
      }

      return { data };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Failed to fetch multiple stock data';
      console.error('StockService.getMultipleStockData error:', errorMessage, error);
      
      return {
        data: null,
        error: errorMessage,
      };
    }
  }
}

export const stockService = new StockService();

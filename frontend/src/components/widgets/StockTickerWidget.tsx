import { Widget } from './Widget';
import { useWidgetData } from '@/hooks/useWidgetData';
import type { Widget as WidgetType } from '@/lib/api';
import { TrendingUp, TrendingDown } from 'lucide-react';
import { LineChart, Line, ResponsiveContainer, XAxis, YAxis, Tooltip } from 'recharts';
import { useMemo } from 'react';

interface StockData {
  symbol: string;
  price: number;
  change: number;
  changePercent: number;
  volume: number;
  lastUpdated: string;
  chartData: Array<{ time: string; price: number }>;
}


function calculatePercentageChange(chartData: Array<{ time: string; price: number }>): Array<{ time: string; price: number }> {
  if (chartData.length === 0) return [];
  
  // Get the first price as baseline (start of day)
  const baseline = chartData[0].price;
  if (baseline === 0) return chartData;
  
  // Calculate percentage change from baseline: ((currentPrice / baselinePrice) - 1) * 100
  return chartData.map(point => ({
    time: point.time,
    price: ((point.price / baseline) - 1) * 100, // Percentage change
  }));
}

function mergeChartData(stocks: StockData[]): {
  mergedData: Array<Record<string, any>>;
  baselines: Record<string, number>;
} {
  // Create a map of all unique timestamps
  const timeMap = new Map<string, Record<string, any>>();
  const baselines: Record<string, number> = {};
  
  stocks.forEach((stock) => {
    // Store baseline price for this stock
    const baseline = stock.chartData[0]?.price || stock.price;
    baselines[stock.symbol] = baseline;
    
    const percentageData = calculatePercentageChange(stock.chartData);
    percentageData.forEach(point => {
      if (!timeMap.has(point.time)) {
        timeMap.set(point.time, { time: point.time });
      }
      timeMap.get(point.time)![stock.symbol] = point.price;
    });
  });
  
  // Convert to array and sort by time
  const mergedData = Array.from(timeMap.values()).sort((a, b) => {
    const timeA = a.time.split(':').map(Number);
    const timeB = b.time.split(':').map(Number);
    const minutesA = timeA[0] * 60 + timeA[1];
    const minutesB = timeB[0] * 60 + timeB[1];
    return minutesA - minutesB;
  });
  
  return { mergedData, baselines };
}

export function StockTickerWidget({ widget }: { widget: WidgetType }) {
  const { data, loading, error } = useWidgetData<StockData | StockData[]>({
    widgetId: widget.id,
    refreshInterval: widget.refreshInterval || 60, // Default 60 seconds (1 minute) for stock data
  });

  const isMultipleStocks = Array.isArray(data);
  const stocks = isMultipleStocks ? data : (data ? [data] : []);

  // Merge and calculate percentage change chart data for multiple stocks
  const { mergedData: mergedChartData } = useMemo(() => {
    if (!isMultipleStocks || stocks.length === 0) return { mergedData: null };
    const result = mergeChartData(stocks);
    return { mergedData: result.mergedData };
  }, [isMultipleStocks, stocks]);

  if (!data || (isMultipleStocks && stocks.length === 0)) {
    return (
      <Widget loading={loading} error={error}>
        <div className="text-sm text-gray-500 dark:text-gray-400">No stock data available</div>
      </Widget>
    );
  }

  // Single stock display
  if (!isMultipleStocks && stocks.length === 1) {
    const stock = stocks[0];
    const isPositive = stock.change >= 0;
    const changeColor = isPositive ? 'text-green-600 dark:text-green-400' : 'text-red-600 dark:text-red-400';
    const bgColor = isPositive ? 'bg-green-50 dark:bg-green-900/20' : 'bg-red-50 dark:bg-red-900/20';
    const borderColor = isPositive ? 'border-green-200 dark:border-green-800' : 'border-red-200 dark:border-red-800';

    return (
      <Widget loading={loading} error={error}>
        <div className="h-full flex flex-col">
          {/* Symbol and Price */}
          <div className="flex items-start justify-between flex-shrink-0">
            <div>
              <div className="text-sm font-medium text-gray-700 dark:text-gray-300">{stock.symbol}</div>
              <div className="text-2xl font-bold text-gray-900 dark:text-gray-100 mt-1">
                ${stock.price.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </div>
            </div>
            <div className={`flex items-center gap-1 px-2 py-1 rounded-full ${bgColor} ${borderColor} border`}>
              {isPositive ? (
                <TrendingUp className="w-4 h-4 text-green-600 dark:text-green-400" />
              ) : (
                <TrendingDown className="w-4 h-4 text-red-600 dark:text-red-400" />
              )}
              <div className={`text-sm font-medium ${changeColor}`}>
                {isPositive ? '+' : ''}{stock.change.toFixed(2)} ({isPositive ? '+' : ''}{stock.changePercent.toFixed(2)}%)
              </div>
            </div>
          </div>

          {/* Chart */}
          {stock.chartData && stock.chartData.length > 0 && (
            <div className="flex-1 min-h-0 mt-4">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={stock.chartData}>
                  <XAxis 
                    dataKey="time" 
                    hide={true}
                  />
                  <YAxis 
                    hide={true}
                    domain={['dataMin - 0.5', 'dataMax + 0.5']}
                  />
                  <Tooltip 
                    contentStyle={{ 
                      backgroundColor: 'hsl(var(--popover))',
                      color: 'hsl(var(--popover-foreground))',
                      border: '1px solid hsl(var(--border))',
                      borderRadius: '6px',
                      fontSize: '12px'
                    }}
                    formatter={(value: number) => [`$${value.toFixed(2)}`, 'Price']}
                  />
                  <Line 
                    type="monotone" 
                    dataKey="price" 
                    stroke={isPositive ? '#10B981' : '#EF4444'} 
                    strokeWidth={2}
                    dot={false}
                    activeDot={{ r: 4 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </Widget>
    );
  }

  // Multiple stocks overlay display
  if (isMultipleStocks && mergedChartData && mergedChartData.length > 0) {
    return (
      <Widget loading={loading} error={error}>
        <div className="h-full flex flex-col">
          {/* Rows for each ticker */}
          <div className="flex flex-col gap-4 flex-1 min-h-0">
            {stocks.map((stock) => {
              const percentageData = calculatePercentageChange(stock.chartData);
              const currentPercentage = percentageData.length > 0 
                ? percentageData[percentageData.length - 1].price 
                : stock.changePercent;
              const isPositive = currentPercentage >= 0;
              
              // Determine currency symbol based on ticker
              const currencySymbol = stock.symbol === '^FTSE' ? '£' : '$';
              
              return (
                <div key={stock.symbol} className="flex items-center justify-between gap-4 flex-shrink-0">
                  {/* Left side: Symbol with price and percentage on same row */}
                  <div className="flex flex-col min-w-0">
                    <div className="text-sm font-medium text-gray-700 dark:text-gray-300 whitespace-nowrap">
                      {stock.symbol}
                    </div>
                    <div className="flex items-center gap-2 mt-1">
                      <div className="text-sm font-semibold text-gray-900 dark:text-gray-100 whitespace-nowrap">
                        {currencySymbol}{stock.price.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </div>
                      <div className={`flex items-center gap-1 px-1.5 py-0.5 rounded-full ${isPositive ? 'bg-green-50 dark:bg-green-900/20' : 'bg-red-50 dark:bg-red-900/20'} ${isPositive ? 'border-green-200 dark:border-green-800' : 'border-red-200 dark:border-red-800'} border`}>
                        {isPositive ? (
                          <TrendingUp className="w-3 h-3 text-green-600 dark:text-green-400" />
                        ) : (
                          <TrendingDown className="w-3 h-3 text-red-600 dark:text-red-400" />
                        )}
                        <div className={`text-xs font-medium ${isPositive ? 'text-green-600 dark:text-green-400' : 'text-red-600 dark:text-red-400'}`}>
                          {isPositive ? '+' : ''}{currentPercentage.toFixed(2)}%
                        </div>
                      </div>
                    </div>
                  </div>
                  
                  {/* Right side: Mini sparkline spanning full height */}
                  <div className="flex-1 min-w-0 self-stretch">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={percentageData}>
                        <XAxis dataKey="time" hide={true} />
                        <YAxis hide={true} domain={['dataMin - 0.5', 'dataMax + 0.5']} />
                        <Tooltip 
                          contentStyle={{ 
                            backgroundColor: 'hsl(var(--popover))',
                            color: 'hsl(var(--popover-foreground))',
                            border: '1px solid hsl(var(--border))',
                            borderRadius: '6px',
                            fontSize: '12px'
                          }}
                          formatter={(value: number) => [
                            `${(value as number) >= 0 ? '+' : ''}${(value as number).toFixed(2)}%`,
                            stock.symbol
                          ]}
                        />
                        <Line
                          type="monotone"
                          dataKey="price"
                          stroke={isPositive ? '#10B981' : '#EF4444'}
                          strokeWidth={2}
                          dot={false}
                          activeDot={{ r: 3 }}
                        />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </Widget>
    );
  }

  return (
    <Widget loading={loading} error={error}>
      <div className="text-sm text-gray-500 dark:text-gray-400">No chart data available</div>
    </Widget>
  );
}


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

export function CryptoWidget({ widget }: { widget: WidgetType }) {
  const { data, loading, error } = useWidgetData<StockData[]>({
    widgetId: widget.id,
    refreshInterval: widget.refreshInterval || 60, // Default 60 seconds for live data
  });

  // Filter to only include BTC and ETH, and sort BTC first
  // Must call useMemo before any conditional returns (Rules of Hooks)
  const cryptos = useMemo(() => {
    if (!data || data.length === 0) return [];
    const btc = data.find(c => c.symbol.includes('BTC'));
    const eth = data.find(c => c.symbol.includes('ETH'));
    const result: StockData[] = [];
    if (btc) result.push(btc);
    if (eth) result.push(eth);
    return result;
  }, [data]);

  if (!data || data.length === 0 || cryptos.length === 0) {
    return (
      <Widget loading={loading} error={error}>
        <div className="text-sm text-gray-500 dark:text-gray-400">No crypto data available</div>
      </Widget>
    );
  }

  return (
    <Widget loading={loading} error={error}>
      <div className="h-full flex flex-col">
        {/* Rows for each crypto */}
        <div className="flex flex-col gap-4 flex-1 min-h-0">
          {cryptos.map((crypto) => {
            const percentageData = calculatePercentageChange(crypto.chartData);
            const currentPercentage = percentageData.length > 0 
              ? percentageData[percentageData.length - 1].price 
              : crypto.changePercent;
            const isPositive = currentPercentage >= 0;
            
            // Get symbol display name
            const symbolDisplay = crypto.symbol.includes('BTC') ? 'BTC' : 'ETH';
            
              return (
                <div key={crypto.symbol} className="flex items-center justify-between gap-4 flex-shrink-0">
                  {/* Left side: Symbol with price and percentage on same row */}
                  <div className="flex flex-col min-w-0">
                    <div className="text-sm font-medium text-gray-700 dark:text-gray-300 whitespace-nowrap">
                      {symbolDisplay}
                    </div>
                    <div className="flex items-center gap-2 mt-1">
                      <div className="text-sm font-semibold text-gray-900 dark:text-gray-100 whitespace-nowrap">
                        ${crypto.price.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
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
                            symbolDisplay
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


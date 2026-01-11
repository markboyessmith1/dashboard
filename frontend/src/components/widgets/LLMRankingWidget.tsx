import React from 'react';
import { Widget } from './Widget';
import { useWidgetData } from '@/hooks/useWidgetData';
import type { Widget as WidgetType } from '@/lib/api';
import { ExternalLink, Award } from 'lucide-react';

interface RankedLLM {
  name: string;
  articleCount: number;
  homePageUrl: string;
}

export function LLMRankingWidget({ widget }: { widget: WidgetType }) {
  const { data, loading, error } = useWidgetData<RankedLLM[]>({
    widgetId: widget.id,
    refreshInterval: widget.refreshInterval || 3600, // Default 1 hour
  });

  return (
    <Widget 
      loading={loading} 
      error={error}
      title={
        <h3 className="text-sm font-semibold text-gray-900 dark:text-gray-100">
          {widget.title || 'Top LLMs by News Volume'}
        </h3>
      }
    >
      {!loading && !error && data && data.length > 0 ? (
        <div className="space-y-3">
          {data.map((llm, index) => (
            <div
              key={`${llm.name}-${index}`}
              className="flex items-center justify-between gap-3 p-3 rounded-lg bg-white dark:bg-gray-800/50 border border-gray-200 dark:border-gray-700 hover:border-blue-300 dark:hover:border-blue-600 transition-colors"
            >
              {/* Rank and Name */}
              <div className="flex items-center gap-3 flex-1 min-w-0">
                {/* Rank Badge */}
                <div className="flex-shrink-0 w-8 h-8 rounded-full bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center">
                  <span className="text-sm font-bold text-blue-700 dark:text-blue-400">
                    {index + 1}
                  </span>
                </div>

                {/* LLM Name */}
                <div className="flex-1 min-w-0">
                  {llm.homePageUrl ? (
                    <a
                      href={llm.homePageUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-sm font-medium text-gray-900 dark:text-gray-100 hover:text-blue-600 dark:hover:text-blue-400 transition-colors flex items-center gap-1.5 group"
                    >
                      <span className="truncate">{llm.name}</span>
                      <ExternalLink className="w-3 h-3 opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0" />
                    </a>
                  ) : (
                    <div className="text-sm font-medium text-gray-900 dark:text-gray-100 truncate">
                      {llm.name}
                    </div>
                  )}
                </div>
              </div>

              {/* Article Count Badge */}
              <div className="flex-shrink-0 flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-gray-100 dark:bg-gray-700/50 border border-gray-200 dark:border-gray-600">
                <Award className="w-3 h-3 text-gray-600 dark:text-gray-400" />
                <span className="text-xs font-medium text-gray-700 dark:text-gray-300">
                  {llm.articleCount} {llm.articleCount === 1 ? 'article' : 'articles'}
                </span>
              </div>
            </div>
          ))}
        </div>
      ) : !loading && !error && (!data || data.length === 0) ? (
        <div className="text-sm text-gray-500 dark:text-gray-400 text-center py-8">
          No LLM ranking data available
        </div>
      ) : null}
    </Widget>
  );
}


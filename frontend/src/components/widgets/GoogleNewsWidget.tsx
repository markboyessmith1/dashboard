import React, { useState, useMemo, useEffect, useCallback } from 'react';
import { Widget } from './Widget';
import { useWidgetData } from '@/hooks/useWidgetData';
import type { Widget as WidgetType } from '@/lib/api';
import { ExternalLink, Calendar, Tag, Loader2 } from 'lucide-react';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';

interface NewsStory {
  title: string;
  link: string;
  snippet: string;
  publishedAt: string;
  source: string;
  topic: string;
  imageUrl?: string;
}

const MAX_STORIES_DISPLAYED = 10;
const CATEGORIES = ['AI', 'Business', 'Crypto', 'Technology'] as const;
type Category = typeof CATEGORIES[number];

export function GoogleNewsWidget({ widget }: { widget: WidgetType }) {
  const { data, loading, error } = useWidgetData<NewsStory[]>({
    widgetId: widget.id,
    refreshInterval: widget.refreshInterval || 1800, // Default 30 minutes
  });

  const [showAll, setShowAll] = useState<Record<string, boolean>>({});
  const [summaries, setSummaries] = useState<Record<string, string>>({});
  const [summaryLoading, setSummaryLoading] = useState<Record<string, boolean>>({});
  
  // Check if this is a single-topic widget
  const isSingleTopic = useMemo(() => {
    const topics = widget.dataSource?.config?.topics;
    return Array.isArray(topics) && topics.length === 1;
  }, [widget.dataSource?.config?.topics]);

  // Get the single topic if in single-topic mode
  const singleTopic = useMemo(() => {
    if (!isSingleTopic) return null;
    const topics = widget.dataSource?.config?.topics;
    return Array.isArray(topics) && topics.length === 1 ? topics[0] : null;
  }, [isSingleTopic, widget.dataSource?.config?.topics]);
  
  // Get available categories from the data (case-insensitive matching)
  const availableCategories = useMemo(() => {
    if (!data) return CATEGORIES;
    const topicsLower = new Set(data.map(story => story.topic.toLowerCase()));
    return CATEGORIES.filter(cat => 
      topicsLower.has(cat.toLowerCase())
    );
  }, [data]);

  // Set default selected category to first available
  const [selectedCategory, setSelectedCategory] = useState<Category>(
    availableCategories.length > 0 ? availableCategories[0] : CATEGORIES[0]
  );

  // Update selected category when available categories change
  useEffect(() => {
    if (availableCategories.length > 0 && !availableCategories.includes(selectedCategory)) {
      setSelectedCategory(availableCategories[0]);
    }
  }, [availableCategories, selectedCategory]);

  const formatDate = (dateString: string) => {
    try {
      const date = new Date(dateString);
      const now = new Date();
      const diffMs = now.getTime() - date.getTime();
      const diffMins = Math.floor(diffMs / 60000);
      const diffHours = Math.floor(diffMs / 3600000);
      const diffDays = Math.floor(diffMs / 86400000);

      if (diffMins < 1) return 'Just now';
      if (diffMins < 60) return `${diffMins}m ago`;
      if (diffHours < 24) return `${diffHours}h ago`;
      if (diffDays < 7) return `${diffDays}d ago`;
      
      return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    } catch {
      return '';
    }
  };

  // Filter stories by category or topic (case-insensitive)
  const getCategoryStories = (category: Category | string): NewsStory[] => {
    if (!data) return [];
    return data.filter(story => 
      story.topic.toLowerCase() === category.toLowerCase()
    );
  };

  // Get stories for single-topic mode
  const singleTopicStories = useMemo(() => {
    if (!isSingleTopic || !singleTopic || !data) return [];
    return getCategoryStories(singleTopic);
  }, [isSingleTopic, singleTopic, data]);

  // Fetch summary for a category or topic
  const fetchSummary = useCallback(async (category: Category | string) => {
    // Skip if already loading or already have a non-empty summary
    if (summaryLoading[category] || (summaries[category] && summaries[category].trim().length > 0)) {
      return;
    }

    if (!data) return;
    
    // Filter stories by category (case-insensitive)
    const categoryStories = data.filter(story => 
      story.topic.toLowerCase() === category.toLowerCase()
    );
    
    if (categoryStories.length === 0) {
      return;
    }

    setSummaryLoading(prev => ({ ...prev, [category]: true }));

    try {
      const response = await fetch(`/api/widgets/${widget.id}/news-summary`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ category }),
      });

      if (!response.ok) {
        const errorText = await response.text();
        console.error(`Failed to fetch summary for ${category}:`, response.status, errorText);
        throw new Error('Failed to fetch summary');
      }

      const result = await response.json();
      if (result.summary && result.summary.trim().length > 0) {
        setSummaries(prev => ({ ...prev, [category]: result.summary }));
      } else if (result.error) {
        console.error(`Summary API error for ${category}:`, result.error);
      }
    } catch (error) {
      console.error(`Failed to fetch summary for ${category}:`, error);
      // Don't set error state, just fail silently
    } finally {
      setSummaryLoading(prev => ({ ...prev, [category]: false }));
    }
  }, [widget.id, data, summaryLoading, summaries]);

  // Fetch summary when category changes or data refreshes (multi-topic mode)
  useEffect(() => {
    if (!isSingleTopic && data && selectedCategory && availableCategories.includes(selectedCategory)) {
      fetchSummary(selectedCategory);
    }
  }, [data, selectedCategory, widget.id, isSingleTopic, availableCategories, fetchSummary]);

  // Fetch summary for single-topic mode
  useEffect(() => {
    if (isSingleTopic && singleTopic && data && singleTopicStories.length > 0) {
      fetchSummary(singleTopic);
    }
  }, [isSingleTopic, singleTopic, data, singleTopicStories.length, widget.id, fetchSummary]);

  // Parse summary text and link key concepts/products to source articles
  const parseSummaryWithLinks = (summary: string, stories: NewsStory[]): React.ReactElement[] => {
    if (!summary || stories.length === 0) {
      return [<span key="empty">{summary}</span>];
    }

    // Extract potential named entities (capitalized words/phrases)
    // Pattern: Capitalized words that are likely products/companies (2+ chars, not common words)
    const commonWords = new Set([
      'The', 'This', 'That', 'These', 'Those', 'A', 'An', 'And', 'Or', 'But', 
      'In', 'On', 'At', 'To', 'For', 'Of', 'With', 'From', 'By', 'As', 
      'Is', 'Are', 'Was', 'Were', 'Has', 'Have', 'Had', 'Will', 'Would', 
      'Could', 'Should', 'May', 'Might', 'Can', 'Must', 'Be', 'Been', 'Being',
      'Do', 'Does', 'Did', 'Done', 'Get', 'Got', 'Go', 'Went', 'Gone',
      'See', 'Saw', 'Seen', 'Know', 'Knew', 'Known', 'Think', 'Thought',
      'Say', 'Said', 'Tell', 'Told', 'Come', 'Came', 'Take', 'Took', 'Taken',
      'Make', 'Made', 'Give', 'Gave', 'Given', 'Find', 'Found', 'Use', 'Used',
      'Work', 'Worked', 'Call', 'Called', 'Try', 'Tried', 'Ask', 'Asked',
      'Need', 'Needed', 'Want', 'Wanted', 'Like', 'Liked', 'Look', 'Looked',
      'Turn', 'Turned', 'Move', 'Moved', 'Live', 'Lived', 'Feel', 'Felt',
      'Seem', 'Seemed', 'Leave', 'Left', 'Put', 'Show', 'Showed', 'Shown',
      'Play', 'Played', 'Run', 'Ran', 'Keep', 'Kept', 'Let', 'Set', 'Bring',
      'Brought', 'Begin', 'Began', 'Begun', 'Help', 'Helped', 'Hear', 'Heard',
      'Write', 'Wrote', 'Written', 'Sit', 'Sat', 'Stand', 'Stood', 'Lose', 'Lost',
      'Pay', 'Paid', 'Meet', 'Met', 'Include', 'Included', 'Continue', 'Continued',
      'Learn', 'Learned', 'Change', 'Changed', 'Lead', 'Led', 'Understand', 'Understood',
      'Watch', 'Watched', 'Follow', 'Followed', 'Stop', 'Stopped', 'Create', 'Created',
      'Speak', 'Spoke', 'Spoken', 'Read', 'Grow', 'Grew', 'Grown', 'Open', 'Opened',
      'Walk', 'Walked', 'Win', 'Won', 'Offer', 'Offered', 'Remember', 'Remembered',
      'Love', 'Loved', 'Consider', 'Considered', 'Appear', 'Appeared', 'Buy', 'Bought',
      'Wait', 'Waited', 'Serve', 'Served', 'Die', 'Died', 'Send', 'Sent', 'Build', 'Built',
      'Stay', 'Stayed', 'Fall', 'Fell', 'Fallen', 'Cut', 'Reach', 'Reached', 'Raise', 'Raised',
      'Pass', 'Passed', 'Sell', 'Sold', 'Decide', 'Decided', 'Return', 'Returned',
      'Explain', 'Explained', 'Develop', 'Developed', 'Carry', 'Carried', 'Break', 'Broke', 'Broken',
      'Receive', 'Received', 'Agree', 'Agreed', 'Support', 'Supported', 'Hit', 'Produce', 'Produced',
      'Cover', 'Covered', 'Catch', 'Caught', 'Draw', 'Drew', 'Drawn', 'Choose', 'Chose', 'Chosen',
      'Plan', 'Planned', 'Ring', 'Rang', 'Rung', 'Drive', 'Drove', 'Driven', 'Wear', 'Wore', 'Worn',
      'Throw', 'Threw', 'Thrown', 'Teach', 'Taught', 'Hold', 'Held', 'Provide', 'Provided'
    ]);
    
    // Find potential entities (capitalized words/phrases) - keep ALL occurrences
    const entityPattern = /\b([A-Z][a-z]+(?:\s+[A-Z][a-z]+)*)\b/g;
    const matches: Array<{ text: string; index: number; length: number }> = [];
    let match;
    
    while ((match = entityPattern.exec(summary)) !== null) {
      const text = match[1];
      // Skip if it's a common word or too short
      if (text.length >= 2 && !commonWords.has(text) && text.split(' ').length <= 3) {
        matches.push({ text, index: match.index, length: text.length });
      }
    }

    // Find matching stories for each unique entity text
    const entityLinks = new Map<string, string>();
    const uniqueEntityTexts = Array.from(new Set(matches.map(m => m.text)));
    
    for (const entityText of uniqueEntityTexts) {
      // Find the most relevant story (check title and snippet)
      const relevantStory = stories.find(story => {
        const searchText = `${story.title} ${story.snippet}`.toLowerCase();
        const entityLower = entityText.toLowerCase();
        return searchText.includes(entityLower);
      });
      
      if (relevantStory) {
        entityLinks.set(entityText, relevantStory.link);
      }
    }

    // Build React elements with links - process all matches in reverse order to build correctly
    const sortedMatches = [...matches].sort((a, b) => b.index - a.index);
    let lastIndex = summary.length;
    const elements: React.ReactElement[] = [];
    
    for (const match of sortedMatches) {
      const link = entityLinks.get(match.text);
      if (link && match.index < lastIndex) {
        // Add text after entity (before the entity in the final order)
        if (match.index + match.length < lastIndex) {
          elements.unshift(
            <span key={`text-${match.index}`}>
              {summary.substring(match.index + match.length, lastIndex)}
            </span>
          );
        }
        
        // Add linked entity (before the text we just added)
        elements.unshift(
          <a
            key={`link-${match.index}`}
            href={link}
            target="_blank"
            rel="noopener noreferrer"
            className="text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 underline font-medium"
          >
            {match.text}
          </a>
        );
        
        lastIndex = match.index;
      }
    }
    
    // Add remaining text at the beginning (before all entities)
    if (lastIndex > 0) {
      elements.unshift(
        <span key="text-start">{summary.substring(0, lastIndex)}</span>
      );
    }
    
    return elements.length > 0 ? elements : [<span key="summary">{summary}</span>];
  };

  // Render news stories for a category or topic
  const renderCategoryContent = (category: Category | string) => {
    const categoryStories = getCategoryStories(category);
    const showAllForCategory = showAll[category] || false;
    const storiesToDisplay = showAllForCategory 
      ? categoryStories 
      : categoryStories.slice(0, MAX_STORIES_DISPLAYED);
    const hasMoreStories = categoryStories.length > MAX_STORIES_DISPLAYED;

    return (
      <div className="space-y-3">
        {/* Summary Section */}
        {(summaryLoading[category] || (summaries[category] && summaries[category].trim().length > 0)) && (
          <div className="bg-white dark:bg-white rounded-lg p-6 mb-4">
            {summaryLoading[category] ? (
              <div className="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-700">
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Generating summary...</span>
              </div>
            ) : (summaries[category] && summaries[category].trim().length > 0) ? (
              <div className="text-gray-900 dark:text-gray-900" style={{ fontFamily: '"Noto Serif", serif', fontSize: '18px', lineHeight: '1.3' }}>
                <p>{parseSummaryWithLinks(summaries[category], categoryStories)}</p>
              </div>
            ) : null}
          </div>
        )}

        {/* News Stories */}
        {categoryStories.length > 0 ? (
          <>
            {storiesToDisplay.map((story, index) => (
              <div
                key={`${story.link}-${index}`}
                className="p-5 py-3"
              >
                <a
                  href={story.link}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group block"
                >
                  <div className="flex gap-3">
                    {story.imageUrl && (
                      <div className="flex-shrink-0">
                        <img
                          src={story.imageUrl}
                          alt={story.title}
                          className="w-20 h-20 object-cover rounded-md border border-gray-200 dark:border-gray-700"
                          onError={(e) => {
                            e.currentTarget.style.display = 'none';
                          }}
                        />
                      </div>
                    )}
                    <div className="flex-1 min-w-0">
                      <h4 className="text-sm font-medium text-gray-900 dark:text-gray-100 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors line-clamp-2 mb-1.5">
                        {story.title}
                      </h4>
                      {story.snippet && (
                        <p className="text-xs text-gray-600 dark:text-gray-400 line-clamp-2 mb-2">
                          {story.snippet}
                        </p>
                      )}
                      <div className="flex items-center gap-3 text-xs text-gray-500 dark:text-gray-400 flex-wrap">
                        <span className="flex items-center gap-1">
                          <Calendar className="w-3 h-3" />
                          {formatDate(story.publishedAt)}
                        </span>
                        <span className="text-gray-400 dark:text-gray-500">•</span>
                        <span>{story.source}</span>
                        {story.topic && (
                          <>
                            <span className="text-gray-400 dark:text-gray-500">•</span>
                            <span className="flex items-center gap-1">
                              <Tag className="w-3 h-3" />
                              {story.topic}
                            </span>
                          </>
                        )}
                        <ExternalLink className="w-3 h-3 ml-auto opacity-0 group-hover:opacity-100 transition-opacity" />
                      </div>
                    </div>
                  </div>
                </a>
              </div>
            ))}
            
            {hasMoreStories && (
              <button
                onClick={() => setShowAll(prev => ({ ...prev, [category]: !prev[category] }))}
                className="text-xs text-blue-600 dark:text-blue-400 hover:text-blue-700 dark:hover:text-blue-300 font-medium mt-2"
              >
                {showAllForCategory 
                  ? `Show less (${MAX_STORIES_DISPLAYED} stories)` 
                  : `Show all (${categoryStories.length} stories)`}
              </button>
            )}
          </>
        ) : (
          <div className="text-sm text-gray-500 dark:text-gray-400 text-center py-4">
            No news stories found for {category}.
          </div>
        )}
      </div>
    );
  };

  // Single-topic mode: render without tabs
  if (isSingleTopic && singleTopic) {
    return (
      <Widget 
        loading={loading} 
        error={error}
        title={
          <h3 className="text-sm font-semibold text-gray-900 dark:text-gray-100">
            {widget.title || 'News'}
          </h3>
        }
      >
        {renderCategoryContent(singleTopic)}
      </Widget>
    );
  }

  // Multi-topic mode: render with tabs
  return (
    <Tabs 
      value={selectedCategory} 
      onValueChange={(value) => setSelectedCategory(value as Category)} 
      className="h-full flex flex-col"
    >
      <Widget 
        loading={loading} 
        error={error}
        title={
          <div className="flex flex-col gap-2.5 w-full">
            <h3 className="text-sm font-semibold text-gray-900 dark:text-gray-100">
              {widget.title || 'News'}
            </h3>
            <TabsList className="h-7 w-full justify-start bg-transparent p-0 gap-1">
              {availableCategories.map((category) => (
                <TabsTrigger
                  key={category}
                  value={category}
                  className="h-7 px-2.5 text-xs rounded-md data-[state=active]:bg-blue-600 data-[state=active]:text-white data-[state=active]:shadow-sm data-[state=inactive]:bg-gray-100 data-[state=inactive]:dark:bg-gray-800 data-[state=inactive]:text-gray-600 data-[state=inactive]:dark:text-gray-400 hover:data-[state=inactive]:bg-gray-200 hover:data-[state=inactive]:dark:bg-gray-700"
                >
                  {category}
                </TabsTrigger>
              ))}
            </TabsList>
          </div>
        }
      >
        {availableCategories.map((category) => (
          <TabsContent key={category} value={category} className="mt-0">
            {renderCategoryContent(category)}
          </TabsContent>
        ))}
      </Widget>
    </Tabs>
  );
}

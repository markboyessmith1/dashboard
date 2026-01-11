import Parser from 'rss-parser';

interface GoogleNewsConfig {
  topics?: string[];
}

export interface NewsStory {
  title: string;
  link: string;
  snippet: string;
  publishedAt: string;
  source: string;
  topic: string;
  imageUrl?: string;
}

interface RSSItem {
  title?: string;
  link?: string;
  contentSnippet?: string;
  content?: string;
  pubDate?: string;
  creator?: string;
  'dc:creator'?: string;
  enclosure?: {
    url?: string;
    type?: string;
  };
  'media:content'?: {
    url?: string;
    type?: string;
  };
  'media:thumbnail'?: {
    url?: string;
  };
}

export class GoogleNewsService {
  private parser: Parser;

  constructor() {
    this.parser = new Parser({
      customFields: {
        item: ['dc:creator', 'media:content', 'media:thumbnail', 'enclosure'],
      },
    });
  }

  private extractImageUrl(item: RSSItem): string | undefined {
    // Try media:thumbnail first (most common in RSS feeds)
    if (item['media:thumbnail']?.url) {
      return item['media:thumbnail'].url;
    }

    // Try media:content
    if (item['media:content']?.url && item['media:content']?.type?.startsWith('image/')) {
      return item['media:content'].url;
    }

    // Try enclosure (if it's an image)
    if (item.enclosure?.url && item.enclosure?.type?.startsWith('image/')) {
      return item.enclosure.url;
    }

    // Try to extract image from content HTML
    if (item.content) {
      // Look for <img> tags
      const imgMatch = item.content.match(/<img[^>]+src=["']([^"']+)["'][^>]*>/i);
      if (imgMatch && imgMatch[1]) {
        return imgMatch[1];
      }

      // Look for og:image meta tag
      const ogImageMatch = item.content.match(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["'][^>]*>/i);
      if (ogImageMatch && ogImageMatch[1]) {
        return ogImageMatch[1];
      }
    }

    return undefined;
  }

  private async fetchTopicFeed(topic: string): Promise<NewsStory[]> {
    try {
      // Google News RSS URL format
      const encodedTopic = encodeURIComponent(topic);
      const url = `https://news.google.com/rss/search?q=${encodedTopic}&hl=en&gl=US&ceid=US:en`;

      const feed = await this.parser.parseURL(url);

      if (!feed.items || feed.items.length === 0) {
        return [];
      }

      return feed.items.map((item: RSSItem) => {
        // Extract source from title (Google News format: "Title - Source")
        const titleParts = (item.title || '').split(' - ');
        const title = titleParts.length > 1 ? titleParts.slice(0, -1).join(' - ') : (item.title || '');
        const source = titleParts.length > 1 ? titleParts[titleParts.length - 1] : (item.creator || item['dc:creator'] || 'Unknown');

        // Get snippet from contentSnippet or content
        const snippet = item.contentSnippet || 
          (item.content ? item.content.replace(/<[^>]*>/g, '').substring(0, 200) : '') ||
          '';

        const imageUrl = this.extractImageUrl(item);

        return {
          title: title.trim(),
          link: item.link || '',
          snippet: snippet.trim().substring(0, 200),
          publishedAt: item.pubDate || new Date().toISOString(),
          source: source.trim(),
          topic: topic,
          imageUrl: imageUrl,
        };
      });
    } catch (error) {
      throw new Error(
        `Failed to fetch news for topic "${topic}": ${error instanceof Error ? error.message : 'Unknown error'}`
      );
    }
  }

  async getNewsData(config: GoogleNewsConfig): Promise<{ data: NewsStory[] | null; error?: string }> {
    if (!config.topics || !Array.isArray(config.topics) || config.topics.length === 0) {
      return {
        data: null,
        error: 'At least one topic is required. Please provide topics array in the widget config.',
      };
    }

    try {
      // Fetch all topics in parallel
      const feedPromises = config.topics.map(topic =>
        this.fetchTopicFeed(topic).catch(error => {
          // Log error but continue with other topics
          console.error(`Error fetching topic "${topic}":`, error);
          return [];
        })
      );

      const results = await Promise.all(feedPromises);
      
      // Flatten all stories into a single array
      const allStories = results.flat();

      // Filter to only include stories from the last 2 days
      const twoDaysAgo = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000);
      const recentStories = allStories.filter(story => {
        const storyDate = new Date(story.publishedAt);
        return storyDate >= twoDaysAgo;
      });

      // Sort by published date (newest first)
      recentStories.sort((a, b) => {
        const dateA = new Date(a.publishedAt).getTime();
        const dateB = new Date(b.publishedAt).getTime();
        return dateB - dateA;
      });

      return { data: recentStories };
    } catch (error) {
      return {
        data: null,
        error: error instanceof Error ? error.message : 'Failed to fetch news data',
      };
    }
  }
}

export const googleNewsService = new GoogleNewsService();


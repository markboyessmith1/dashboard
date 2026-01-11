import { chatService } from './chatService';
import type { NewsStory } from './googleNewsService';

export interface NewsSummaryRequest {
  category: string;
  stories: NewsStory[];
}

export interface NewsSummaryResponse {
  summary: string;
  error?: string;
}

export class NewsSummaryService {
  /**
   * Generate an AI summary for breaking news stories in a specific category
   * Focuses on high-level breaking news from the last 48 hours
   * Limits input to first 12 stories to avoid token limits
   */
  async generateSummary(request: NewsSummaryRequest): Promise<NewsSummaryResponse> {
    const { category, stories } = request;

    if (!stories || stories.length === 0) {
      return {
        summary: '',
        error: 'No stories provided for summary generation',
      };
    }

    // Sort stories by date (most recent first) to prioritize breaking news
    const sortedStories = [...stories].sort((a, b) => {
      const dateA = new Date(a.publishedAt).getTime();
      const dateB = new Date(b.publishedAt).getTime();
      return dateB - dateA;
    });

    // Limit to first 12 most recent stories to avoid token limits
    const storiesToSummarize = sortedStories.slice(0, 12);

    // Build prompt with story titles and snippets
    const storyTexts = storiesToSummarize.map((story, index) => {
      return `${index + 1}. ${story.title}${story.snippet ? ` - ${story.snippet.substring(0, 150)}` : ''}`;
    }).join('\n\n');

    const prompt = `Provide a high-level summary of breaking news about ${category} from the last 48 hours. Focus on the most urgent and significant developments in 2-3 sentences:\n\n${storyTexts}`;

    try {
      const chatResponse = await chatService.sendMessage({
        message: prompt,
      });

      if (chatResponse.error) {
        return {
          summary: '',
          error: chatResponse.error,
        };
      }

      return {
        summary: chatResponse.response || '',
      };
    } catch (error) {
      return {
        summary: '',
        error: error instanceof Error ? error.message : 'Failed to generate summary',
      };
    }
  }
}

export const newsSummaryService = new NewsSummaryService();


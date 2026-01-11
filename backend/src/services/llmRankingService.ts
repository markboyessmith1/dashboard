import { googleNewsService } from './googleNewsService';
import { chatService } from './chatService';
import type { NewsStory } from './googleNewsService';

export interface RankedLLM {
  name: string;
  articleCount: number;
  homePageUrl: string;
}

export interface LLMRankingResult {
  data: RankedLLM[] | null;
  error?: string;
}

export class LLMRankingService {
  /**
   * Fetches AI/LLM news from the last 7 days, uses OpenAI to extract LLM names,
   * counts articles per LLM, and returns ranked list with home page URLs
   */
  async getRankedLLMs(): Promise<LLMRankingResult> {
    try {
      // Fetch AI/LLM news from Google News (last 7 days)
      // Use multiple queries to get comprehensive coverage
      const queries = [
        'large language model',
        'LLM AI',
        'AI model',
        'GPT Claude Gemini',
      ];

      const allStories: NewsStory[] = [];

      // Fetch news for each query
      for (const query of queries) {
        const result = await googleNewsService.getNewsData({
          topics: [query],
        });

        if (result.data && Array.isArray(result.data)) {
          // Filter to last 7 days
          const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
          const recentStories = result.data.filter((story) => {
            const storyDate = new Date(story.publishedAt);
            return storyDate >= sevenDaysAgo;
          });

          allStories.push(...recentStories);
        }
      }

      // Remove duplicates based on link
      const uniqueStories = Array.from(
        new Map(allStories.map((story) => [story.link, story])).values()
      );

      if (uniqueStories.length === 0) {
        return {
          data: [],
          error: 'No news articles found in the last 7 days',
        };
      }

      // Prepare news data for OpenAI analysis
      // Limit to first 50 stories to avoid token limits
      const storiesToAnalyze = uniqueStories.slice(0, 50);
      const storyTexts = storiesToAnalyze
        .map((story, index) => {
          return `${index + 1}. ${story.title}${story.snippet ? ` - ${story.snippet.substring(0, 200)}` : ''}`;
        })
        .join('\n\n');

      // Create prompt for OpenAI
      const prompt = `Analyze the following news articles about AI and large language models from the last 7 days. 
Extract all LLM (Large Language Model) names mentioned and:
1. Count how many articles mention each LLM
2. Identify the official home page URL for each LLM

Return ONLY a valid JSON array with this exact format (no markdown, no code blocks, no explanation):
[
  {
    "name": "LLM Name",
    "articleCount": number,
    "homePageUrl": "https://..."
  }
]

Only include LLMs that are mentioned in at least one article. Ensure homePageUrl is the official website URL.
If you cannot determine a home page URL for an LLM, use an empty string "".

News articles:
${storyTexts}`;

      // Call OpenAI to analyze and extract LLMs
      const chatResponse = await chatService.sendMessage({
        message: prompt,
      });

      if (chatResponse.error) {
        return {
          data: null,
          error: `Failed to analyze news: ${chatResponse.error}`,
        };
      }

      // Parse JSON response from OpenAI
      let rankedLLMs: RankedLLM[] = [];
      try {
        // Try to extract JSON from response (handle markdown code blocks)
        let jsonText = chatResponse.response.trim();
        
        // Remove markdown code blocks if present
        const jsonMatch = jsonText.match(/```(?:json)?\s*(\[.*?\])\s*```/s);
        if (jsonMatch) {
          jsonText = jsonMatch[1];
        } else {
          // Try to find JSON array directly
          const arrayMatch = jsonText.match(/\[.*?\]/s);
          if (arrayMatch) {
            jsonText = arrayMatch[0];
          }
        }

        rankedLLMs = JSON.parse(jsonText);

        // Validate structure
        if (!Array.isArray(rankedLLMs)) {
          throw new Error('Response is not an array');
        }

        // Validate each item
        rankedLLMs = rankedLLMs
          .filter((item) => {
            return (
              item &&
              typeof item.name === 'string' &&
              typeof item.articleCount === 'number' &&
              typeof item.homePageUrl === 'string' &&
              item.name.trim().length > 0
            );
          })
          .map((item) => ({
            name: item.name.trim(),
            articleCount: Math.max(0, item.articleCount),
            homePageUrl: item.homePageUrl.trim() || '',
          }));

        // Deduplicate by name (case-insensitive)
        const seen = new Map<string, RankedLLM>();
        for (const llm of rankedLLMs) {
          const key = llm.name.toLowerCase();
          if (!seen.has(key)) {
            seen.set(key, llm);
          } else {
            // Merge counts if duplicate found
            const existing = seen.get(key)!;
            existing.articleCount += llm.articleCount;
            // Prefer non-empty URL
            if (!existing.homePageUrl && llm.homePageUrl) {
              existing.homePageUrl = llm.homePageUrl;
            }
          }
        }
        rankedLLMs = Array.from(seen.values());

        // Sort by article count descending
        rankedLLMs.sort((a, b) => b.articleCount - a.articleCount);

        // Return top 10
        rankedLLMs = rankedLLMs.slice(0, 10);
      } catch (parseError) {
        console.error('Failed to parse OpenAI response:', parseError);
        console.error('Response was:', chatResponse.response);
        return {
          data: null,
          error: `Failed to parse LLM ranking data: ${parseError instanceof Error ? parseError.message : 'Invalid JSON format'}`,
        };
      }

      return {
        data: rankedLLMs,
      };
    } catch (error) {
      return {
        data: null,
        error: error instanceof Error ? error.message : 'Failed to get ranked LLMs',
      };
    }
  }
}

export const llmRankingService = new LLMRankingService();


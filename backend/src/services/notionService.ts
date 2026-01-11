import dotenv from 'dotenv';

dotenv.config();

interface NotionConfig {
  accessToken?: string;
  favoritePageIds?: string[]; // Pages marked as favorites in widget config
}

export interface NotionPage {
  id: string;
  title: string;
  icon?: string;
  url: string;
  lastEditedTime: string;
  parent?: {
    type: string;
    databaseId?: string;
    pageId?: string;
  };
}

interface NotionSearchResponse {
  object: 'list';
  results: Array<{
    object: 'page';
    id: string;
    created_time: string;
    last_edited_time: string;
    url: string;
    icon?: {
      type: string;
      emoji?: string;
      external?: { url: string };
      file?: { url: string };
    };
    properties: Record<string, any>;
    parent: {
      type: string;
      database_id?: string;
      page_id?: string;
    };
  }>;
  next_cursor: string | null;
  has_more: boolean;
}

export class NotionService {
  async getAuthUrl(widgetId: string): Promise<string> {
    const clientId = process.env.NOTION_CLIENT_ID;
    const redirectUri = process.env.NOTION_REDIRECT_URI || 'https://localhost:3001/api/auth/notion/callback';

    if (!clientId) {
      throw new Error('Notion OAuth credentials not configured. Please set NOTION_CLIENT_ID environment variable.');
    }

    // Notion OAuth 2.0 authorization URL
    const authUrl = new URL('https://api.notion.com/v1/oauth/authorize');
    authUrl.searchParams.set('client_id', clientId);
    authUrl.searchParams.set('redirect_uri', redirectUri);
    authUrl.searchParams.set('response_type', 'code');
    authUrl.searchParams.set('owner', 'user');
    authUrl.searchParams.set('state', widgetId); // Use widgetId as state

    return authUrl.toString();
  }

  async exchangeCodeForTokens(code: string): Promise<{ accessToken: string }> {
    const clientId = process.env.NOTION_CLIENT_ID;
    const clientSecret = process.env.NOTION_CLIENT_SECRET;
    const redirectUri = process.env.NOTION_REDIRECT_URI || 'https://localhost:3001/api/auth/notion/callback';

    if (!clientId || !clientSecret) {
      throw new Error('Notion OAuth credentials not configured. Please set NOTION_CLIENT_ID and NOTION_CLIENT_SECRET environment variables.');
    }

    try {
      // Create Basic Auth header
      const credentials = Buffer.from(`${clientId}:${clientSecret}`).toString('base64');
      const authResponse = await fetch('https://api.notion.com/v1/oauth/token', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Basic ${credentials}`,
        },
        body: JSON.stringify({
          grant_type: 'authorization_code',
          code,
          redirect_uri: redirectUri,
        }),
      });

      if (!authResponse.ok) {
        const errorText = await authResponse.text();
        throw new Error(`Notion OAuth token exchange failed: ${authResponse.status} ${errorText}`);
      }

      const tokenData = await authResponse.json() as { access_token: string; token_type: string; bot_id?: string; workspace_id?: string; workspace_name?: string };

      return {
        accessToken: tokenData.access_token,
      };
    } catch (error) {
      throw new Error(`Failed to exchange Notion authorization code: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  private getPageTitle(page: NotionSearchResponse['results'][0]): string {
    // Extract title from page properties
    // Notion pages have different property structures, try common patterns
    const properties = page.properties;
    
    if (!properties || Object.keys(properties).length === 0) {
      return 'Untitled';
    }

    // Try to find title property (usually named "Name", "Title", or is the first property of type "title")
    const propertyKeys = Object.keys(properties);
    
    // First, try to find a property explicitly named "Name" or "Title"
    const nameProperty = properties['Name'] || properties['Title'] || properties['name'] || properties['title'];
    if (nameProperty) {
      if (nameProperty.type === 'title' && nameProperty.title?.length > 0) {
        return nameProperty.title.map((item: any) => item.plain_text || '').join('');
      }
      if (nameProperty.type === 'rich_text' && nameProperty.rich_text?.length > 0) {
        return nameProperty.rich_text.map((item: any) => item.plain_text || '').join('');
      }
    }

    // Then try to find any property of type "title"
    const titleKeys = propertyKeys.filter(key => {
      const prop = properties[key];
      return prop?.type === 'title';
    });

    if (titleKeys.length > 0) {
      const titleProp = properties[titleKeys[0]];
      if (titleProp?.title?.length > 0) {
        return titleProp.title.map((item: any) => item.plain_text || '').join('');
      }
    }

    // Fallback: try first property with rich_text
    const richTextKeys = propertyKeys.filter(key => {
      const prop = properties[key];
      return prop?.type === 'rich_text';
    });

    if (richTextKeys.length > 0) {
      const richTextProp = properties[richTextKeys[0]];
      if (richTextProp?.rich_text?.length > 0) {
        return richTextProp.rich_text.map((item: any) => item.plain_text || '').join('');
      }
    }

    // Final fallback
    return 'Untitled';
  }

  private getPageIcon(page: NotionSearchResponse['results'][0]): string | undefined {
    if (page.icon?.type === 'emoji') {
      return page.icon.emoji;
    }
    if (page.icon?.type === 'external') {
      return page.icon.external?.url;
    }
    if (page.icon?.type === 'file') {
      return page.icon.file?.url;
    }
    return undefined;
  }

  async searchPages(config: NotionConfig): Promise<{ data: NotionPage[] | null; error?: string }> {
    if (!config.accessToken) {
      return {
        data: null,
        error: 'Notion access token is required. Please authenticate first.',
      };
    }

    try {
      const allPages: NotionPage[] = [];
      let nextCursor: string | null = null;
      let hasMore = true;

      // Notion Search API pagination
      while (hasMore) {
        const requestBody: Record<string, any> = {
          filter: {
            property: 'object',
            value: 'page',
          },
          sort: {
            direction: 'descending',
            timestamp: 'last_edited_time',
          },
        };

        if (nextCursor) {
          requestBody.start_cursor = nextCursor;
        }

        const response = await fetch('https://api.notion.com/v1/search', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${config.accessToken}`,
            'Content-Type': 'application/json',
            'Notion-Version': '2022-06-28',
          },
          body: JSON.stringify(requestBody),
        });

        if (!response.ok) {
          if (response.status === 401) {
            return {
              data: null,
              error: 'Invalid Notion access token. Please re-authenticate.',
            };
          }
          const errorText = await response.text();
          return {
            data: null,
            error: `Notion API error: ${response.status} ${errorText}`,
          };
        }

        const searchData = await response.json() as NotionSearchResponse;

        // Process each page
        for (const page of searchData.results) {
          const title = this.getPageTitle(page);
          const icon = this.getPageIcon(page);

          allPages.push({
            id: page.id,
            title,
            icon,
            url: page.url,
            lastEditedTime: page.last_edited_time,
            parent: {
              type: page.parent.type,
              databaseId: page.parent.database_id,
              pageId: page.parent.page_id,
            },
          });
        }

        nextCursor = searchData.next_cursor;
        hasMore = searchData.has_more;
      }

      // Filter to favorite pages if specified
      if (config.favoritePageIds && config.favoritePageIds.length > 0) {
        const favoriteSet = new Set(config.favoritePageIds);
        return {
          data: allPages.filter(page => favoriteSet.has(page.id)),
        };
      }

      return { data: allPages };
    } catch (error) {
      return {
        data: null,
        error: error instanceof Error ? error.message : 'Failed to fetch Notion pages',
      };
    }
  }

  async getPageContent(config: NotionConfig, pageId: string): Promise<{ data: NotionPage | null; error?: string }> {
    if (!config.accessToken) {
      return {
        data: null,
        error: 'Notion access token is required. Please authenticate first.',
      };
    }

    try {
      const response = await fetch(`https://api.notion.com/v1/pages/${pageId}`, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${config.accessToken}`,
          'Content-Type': 'application/json',
          'Notion-Version': '2022-06-28',
        },
      });

      if (!response.ok) {
        if (response.status === 401) {
          return {
            data: null,
            error: 'Invalid Notion access token. Please re-authenticate.',
          };
        }
        const errorText = await response.text();
        return {
          data: null,
          error: `Notion API error: ${response.status} ${errorText}`,
        };
      }

      const page = await response.json() as NotionSearchResponse['results'][0];
      const title = await this.getPageTitle(page);
      const icon = this.getPageIcon(page);

      return {
        data: {
          id: page.id,
          title,
          icon,
          url: page.url,
          lastEditedTime: page.last_edited_time,
          parent: {
            type: page.parent.type,
            databaseId: page.parent.database_id,
            pageId: page.parent.page_id,
          },
        },
      };
    } catch (error) {
      return {
        data: null,
        error: error instanceof Error ? error.message : 'Failed to fetch Notion page',
      };
    }
  }

  async createPage(config: NotionConfig, parentPageId?: string): Promise<{ data: NotionPage | null; error?: string }> {
    if (!config.accessToken) {
      return {
        data: null,
        error: 'Notion access token is required. Please authenticate first.',
      };
    }

    try {
      // Build the request body for creating a page
      const requestBody: Record<string, any> = {
        properties: {
          // Create a minimal title property - Notion will use "Untitled" if not provided
          // We need at least one property, so we'll add a title property with empty content
          title: {
            title: [],
          },
        },
      };

      // Set parent - if parentPageId is provided, use it; otherwise try to find workspace root
      if (parentPageId) {
        requestBody.parent = {
          page_id: parentPageId,
        };
      } else {
        // For workspace root, Notion API requires a parent page_id
        // We'll search for pages and find one at workspace root level to use as parent
        // If no pages exist, we'll return an error suggesting to provide a parentPageId
        const searchResult = await this.searchPages(config);
        if (!searchResult.data || searchResult.data.length === 0) {
          return {
            data: null,
            error: 'Cannot create page at workspace root: no existing pages found. Please provide a parentPageId or create a page first.',
          };
        }
        // Find a page with workspace parent, or use the first page
        const rootPage = searchResult.data.find(p => p.parent?.type === 'workspace') || searchResult.data[0];
        requestBody.parent = {
          page_id: rootPage.id,
        };
      }

      const response = await fetch('https://api.notion.com/v1/pages', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${config.accessToken}`,
          'Content-Type': 'application/json',
          'Notion-Version': '2022-06-28',
        },
        body: JSON.stringify(requestBody),
      });

      if (!response.ok) {
        if (response.status === 401) {
          return {
            data: null,
            error: 'Invalid Notion access token. Please re-authenticate.',
          };
        }
        const errorText = await response.text();
        return {
          data: null,
          error: `Notion API error: ${response.status} ${errorText}`,
        };
      }

      const page = await response.json() as NotionSearchResponse['results'][0];
      const title = await this.getPageTitle(page);
      const icon = this.getPageIcon(page);

      return {
        data: {
          id: page.id,
          title,
          icon,
          url: page.url,
          lastEditedTime: page.last_edited_time,
          parent: {
            type: page.parent.type,
            databaseId: page.parent.database_id,
            pageId: page.parent.page_id,
          },
        },
      };
    } catch (error) {
      return {
        data: null,
        error: error instanceof Error ? error.message : 'Failed to create Notion page',
      };
    }
  }
}

export const notionService = new NotionService();


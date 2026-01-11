import dotenv from 'dotenv';
import { google } from 'googleapis';
import type { OAuth2Client } from 'google-auth-library';

dotenv.config();

interface GoogleCalendarConfig {
  accessToken?: string;
  refreshToken?: string;
  calendarId?: string; // Deprecated: use calendarIds instead
  calendarIds?: string[]; // Array of calendar IDs to fetch events from
}

export interface GoogleCalendarEvent {
  id: string;
  summary: string;
  description?: string;
  start: { dateTime?: string; date?: string; timeZone?: string };
  end: { dateTime?: string; date?: string; timeZone?: string };
  location?: string;
  attendees?: Array<{ email: string; displayName?: string }>;
  calendarId?: string; // Which calendar this event came from
}

interface GoogleCalendarApiEvent {
  id: string;
  summary: string;
  description?: string;
  start: { dateTime?: string; date?: string; timeZone?: string };
  end: { dateTime?: string; date?: string; timeZone?: string };
  location?: string;
  attendees?: Array<{ email: string; displayName?: string }>;
}

export class GoogleCalendarService {
  private getOAuthClient(): OAuth2Client {
    const clientId = process.env.GOOGLE_CLIENT_ID;
    const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
    const redirectUri = process.env.GOOGLE_REDIRECT_URI || 'https://localhost:3001/api/auth/google/callback';
    // #region agent log
    fetch('http://127.0.0.1:7243/ingest/002b75fd-daf8-4504-98ae-f508ca729efa',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'googleCalendarService.ts:36',message:'getOAuthClient called',data:{hasClientId:!!clientId,hasClientSecret:!!clientSecret,redirectUri,hasEnvRedirectUri:!!process.env.GOOGLE_REDIRECT_URI,envRedirectUri:process.env.GOOGLE_REDIRECT_URI,nodeEnv:process.env.NODE_ENV,allEnvKeys:Object.keys(process.env).filter(k=>k.includes('GOOGLE')||k.includes('REDIRECT')).sort()},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'H1'})}).catch(()=>{});
    // #endregion

    if (!clientId || !clientSecret) {
      throw new Error('Google OAuth credentials not configured. Please set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET environment variables.');
    }

    // Log the redirect URI being used (helpful for debugging)
    if (process.env.NODE_ENV !== 'production') {
      console.log(`[Google OAuth] Using redirect URI: ${redirectUri}`);
      console.log(`[Google OAuth] Make sure this matches your Google Cloud Console configuration`);
    }

    const oauth2Client = new google.auth.OAuth2(clientId, clientSecret, redirectUri);
    // #region agent log
    const oauth2ClientRedirectUri = (oauth2Client as any).redirectUri || (oauth2Client as any)._redirectUri || 'unknown';
    fetch('http://127.0.0.1:7243/ingest/002b75fd-daf8-4504-98ae-f508ca729efa',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'googleCalendarService.ts:54',message:'OAuth2Client created',data:{redirectUri,oauth2ClientRedirectUri,clientIdLength:clientId?.length || 0,clientSecretLength:clientSecret?.length || 0,clientIdPrefix:clientId?.substring(0,20)},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'H4'})}).catch(()=>{});
    // #endregion
    return oauth2Client;
  }

  private async getAuthenticatedClient(config: GoogleCalendarConfig): Promise<{ client: OAuth2Client; updatedConfig?: GoogleCalendarConfig }> {
    const oauth2Client = this.getOAuthClient();

    if (!config.accessToken) {
      throw new Error('Google Calendar access token is required. Please authenticate first.');
    }

    oauth2Client.setCredentials({
      access_token: config.accessToken,
      refresh_token: config.refreshToken,
    });

    // Get access token - this will automatically refresh if expired
    try {
      const tokenInfo = await oauth2Client.getAccessToken();
      
      // Check if token was refreshed (new token different from original)
      const currentToken = oauth2Client.credentials.access_token;
      if (currentToken && currentToken !== config.accessToken) {
        // Token was refreshed, return updated config
        const updatedConfig: GoogleCalendarConfig = {
          ...config,
          accessToken: currentToken,
          refreshToken: oauth2Client.credentials.refresh_token || config.refreshToken,
        };
        return { client: oauth2Client, updatedConfig };
      }
      
      return { client: oauth2Client };
    } catch (error) {
      // If refresh fails, try explicit refresh
      if (config.refreshToken) {
        try {
          const { credentials } = await oauth2Client.refreshAccessToken();
          oauth2Client.setCredentials(credentials);
          
          if (credentials.access_token && credentials.access_token !== config.accessToken) {
            const updatedConfig: GoogleCalendarConfig = {
              ...config,
              accessToken: credentials.access_token,
              refreshToken: credentials.refresh_token || config.refreshToken,
            };
            return { client: oauth2Client, updatedConfig };
          }
          
          return { client: oauth2Client };
        } catch (refreshError) {
          throw new Error('Failed to refresh Google Calendar access token. Please re-authenticate.');
        }
      }
      throw new Error('Google Calendar access token expired and no refresh token available. Please re-authenticate.');
    }
  }

  async getEvents(
    config: GoogleCalendarConfig,
    timeMin?: string,
    timeMax?: string
  ): Promise<{ data: GoogleCalendarEvent[] | null; error?: string; updatedConfig?: GoogleCalendarConfig }> {
    try {
      const { client: oauth2Client, updatedConfig } = await this.getAuthenticatedClient(config);
      const calendar = google.calendar({ version: 'v3', auth: oauth2Client });

      // Support both calendarIds (array) and calendarId (single, deprecated)
      const calendarIds = config.calendarIds || (config.calendarId ? [config.calendarId] : ['primary']);
      
      // Default to next 12 months from today if no time range specified
      const now = new Date();
      const startOfRange = new Date(now);
      startOfRange.setHours(0, 0, 0, 0);
      
      const endOfRange = new Date(now);
      endOfRange.setMonth(endOfRange.getMonth() + 12);
      endOfRange.setHours(23, 59, 59, 999);

      // Fetch events from all specified calendars
      const allEventsPromises = calendarIds.map(async (calendarId) => {
        try {
          const actualTimeMin = timeMin || startOfRange.toISOString();
          const actualTimeMax = timeMax || endOfRange.toISOString();
          // #region agent log
          fetch('http://127.0.0.1:7243/ingest/002b75fd-daf8-4504-98ae-f508ca729efa',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'googleCalendarService.ts:132',message:'Calling Google Calendar API',data:{calendarId,timeMin:actualTimeMin,timeMax:actualTimeMax,maxResults:1000},timestamp:Date.now(),sessionId:'debug-session',runId:'run20',hypothesisId:'DN'})}).catch(()=>{});
          // #endregion
          const response = await calendar.events.list({
            calendarId,
            timeMin: actualTimeMin,
            timeMax: actualTimeMax,
            maxResults: 1000,
            singleEvents: true,
            orderBy: 'startTime',
          });
          // #region agent log
          fetch('http://127.0.0.1:7243/ingest/002b75fd-daf8-4504-98ae-f508ca729efa',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'googleCalendarService.ts:144',message:'Google Calendar API response',data:{calendarId,itemsCount:response.data.items?.length || 0,hasNextPageToken:!!response.data.nextPageToken,nextPageToken:response.data.nextPageToken},timestamp:Date.now(),sessionId:'debug-session',runId:'run20',hypothesisId:'DO'})}).catch(()=>{});
          // #endregion

          return (response.data.items || []).map((item) => ({
            id: item.id || '',
            summary: item.summary || 'No title',
            description: item.description || undefined,
            start: {
              dateTime: item.start?.dateTime || undefined,
              date: item.start?.date || undefined,
              timeZone: item.start?.timeZone || undefined,
            },
            end: {
              dateTime: item.end?.dateTime || undefined,
              date: item.end?.date || undefined,
              timeZone: item.end?.timeZone || undefined,
            },
            location: item.location || undefined,
            attendees: item.attendees?.map((a) => ({
              email: a.email || '',
              displayName: a.displayName || undefined,
            })),
            calendarId, // Store which calendar this event came from
          }));
        } catch (error) {
          // Log error but don't fail entire request if one calendar fails
          console.error(`Failed to fetch events from calendar ${calendarId}:`, error);
          return [];
        }
      });

      const allEventsArrays = await Promise.all(allEventsPromises);
      const allEvents = allEventsArrays.flat();

      // Sort events by start time
      allEvents.sort((a, b) => {
        const aStart = a.start.dateTime || a.start.date || '';
        const bStart = b.start.dateTime || b.start.date || '';
        return aStart.localeCompare(bStart);
      });

      return {
        data: allEvents,
        updatedConfig,
      };
    } catch (error) {
      if (error instanceof Error) {
        if (error.message.includes('access token')) {
          return {
            data: null,
            error: 'Google Calendar authentication required. Please connect your Google account.',
          };
        }
        // Check for API not enabled error
        if (error.message.includes('has not been used') || error.message.includes('is disabled')) {
          return {
            data: null,
            error: 'Google Calendar API is not enabled. Please enable it in Google Cloud Console: https://console.cloud.google.com/apis/library/calendar-json.googleapis.com',
          };
        }
        return {
          data: null,
          error: error.message,
        };
      }
      return {
        data: null,
        error: 'Failed to fetch Google Calendar events',
      };
    }
  }

  async createEvent(
    config: GoogleCalendarConfig,
    eventData: {
      summary: string;
      description?: string;
      start: { dateTime?: string; date?: string; timeZone?: string };
      end: { dateTime?: string; date?: string; timeZone?: string };
      location?: string;
      attendees?: Array<{ email: string }>;
    }
  ): Promise<{ data: GoogleCalendarEvent | null; error?: string; updatedConfig?: GoogleCalendarConfig }> {
    try {
      const { client: oauth2Client, updatedConfig } = await this.getAuthenticatedClient(config);
      const calendar = google.calendar({ version: 'v3', auth: oauth2Client });

      const calendarId = config.calendarId || 'primary';

      const event: Partial<GoogleCalendarApiEvent> = {
        summary: eventData.summary,
        description: eventData.description,
        start: eventData.start,
        end: eventData.end,
        location: eventData.location,
        attendees: eventData.attendees?.map((a) => ({ email: a.email })),
      };

      const response = await calendar.events.insert({
        calendarId,
        requestBody: event as GoogleCalendarApiEvent,
      });

      const createdEvent: GoogleCalendarEvent = {
        id: response.data.id || '',
        summary: response.data.summary || 'No title',
        description: response.data.description || undefined,
        start: {
          dateTime: response.data.start?.dateTime || undefined,
          date: response.data.start?.date || undefined,
          timeZone: response.data.start?.timeZone || undefined,
        },
        end: {
          dateTime: response.data.end?.dateTime || undefined,
          date: response.data.end?.date || undefined,
          timeZone: response.data.end?.timeZone || undefined,
        },
        location: response.data.location || undefined,
        attendees: response.data.attendees?.map((a) => ({
          email: a.email || '',
          displayName: a.displayName || undefined,
        })),
      };

      return {
        data: createdEvent,
        updatedConfig,
      };
    } catch (error) {
      if (error instanceof Error) {
        if (error.message.includes('access token')) {
          return {
            data: null,
            error: 'Google Calendar authentication required. Please connect your Google account.',
          };
        }
        return {
          data: null,
          error: error.message,
        };
      }
      return {
        data: null,
        error: 'Failed to create Google Calendar event',
      };
    }
  }

  async updateEvent(
    config: GoogleCalendarConfig,
    eventId: string,
    eventData: {
      summary?: string;
      description?: string;
      start?: { dateTime?: string; date?: string; timeZone?: string };
      end?: { dateTime?: string; date?: string; timeZone?: string };
      location?: string;
      attendees?: Array<{ email: string }>;
    }
  ): Promise<{ data: GoogleCalendarEvent | null; error?: string; updatedConfig?: GoogleCalendarConfig }> {
    try {
      const { client: oauth2Client, updatedConfig } = await this.getAuthenticatedClient(config);
      const calendar = google.calendar({ version: 'v3', auth: oauth2Client });

      const calendarId = config.calendarId || 'primary';

      // First get the existing event
      const existingEvent = await calendar.events.get({
        calendarId,
        eventId,
      });

      // Merge updates
      const updatedEvent: Partial<GoogleCalendarApiEvent> = {
        summary: eventData.summary ?? (existingEvent.data.summary || undefined),
        description: eventData.description !== undefined ? eventData.description : (existingEvent.data.description || undefined),
        start: eventData.start ?? (existingEvent.data.start ? {
          dateTime: existingEvent.data.start.dateTime || undefined,
          date: existingEvent.data.start.date || undefined,
          timeZone: existingEvent.data.start.timeZone || undefined,
        } : undefined),
        end: eventData.end ?? (existingEvent.data.end ? {
          dateTime: existingEvent.data.end.dateTime || undefined,
          date: existingEvent.data.end.date || undefined,
          timeZone: existingEvent.data.end.timeZone || undefined,
        } : undefined),
        location: eventData.location !== undefined ? eventData.location : existingEvent.data.location || undefined,
        attendees: eventData.attendees?.map((a) => ({ email: a.email })),
      };

      const response = await calendar.events.update({
        calendarId,
        eventId,
        requestBody: updatedEvent as GoogleCalendarApiEvent,
      });

      const updated: GoogleCalendarEvent = {
        id: response.data.id || '',
        summary: response.data.summary || 'No title',
        description: response.data.description || undefined,
        start: {
          dateTime: response.data.start?.dateTime || undefined,
          date: response.data.start?.date || undefined,
          timeZone: response.data.start?.timeZone || undefined,
        },
        end: {
          dateTime: response.data.end?.dateTime || undefined,
          date: response.data.end?.date || undefined,
          timeZone: response.data.end?.timeZone || undefined,
        },
        location: response.data.location || undefined,
        attendees: response.data.attendees?.map((a) => ({
          email: a.email || '',
          displayName: a.displayName || undefined,
        })),
      };

      return {
        data: updated,
        updatedConfig,
      };
    } catch (error) {
      if (error instanceof Error) {
        if (error.message.includes('access token')) {
          return {
            data: null,
            error: 'Google Calendar authentication required. Please connect your Google account.',
          };
        }
        return {
          data: null,
          error: error.message,
        };
      }
      return {
        data: null,
        error: 'Failed to update Google Calendar event',
      };
    }
  }

  async deleteEvent(
    config: GoogleCalendarConfig,
    eventId: string
  ): Promise<{ data: boolean | null; error?: string; updatedConfig?: GoogleCalendarConfig }> {
    try {
      const { client: oauth2Client, updatedConfig } = await this.getAuthenticatedClient(config);
      const calendar = google.calendar({ version: 'v3', auth: oauth2Client });

      const calendarId = config.calendarId || 'primary';

      await calendar.events.delete({
        calendarId,
        eventId,
      });

      return {
        data: true,
        updatedConfig,
      };
    } catch (error) {
      if (error instanceof Error) {
        if (error.message.includes('access token')) {
          return {
            data: null,
            error: 'Google Calendar authentication required. Please connect your Google account.',
          };
        }
        return {
          data: null,
          error: error.message,
        };
      }
      return {
        data: null,
        error: 'Failed to delete Google Calendar event',
      };
    }
  }

  getAuthUrl(state?: string): string {
    const oauth2Client = this.getOAuthClient();
    const scopes = ['https://www.googleapis.com/auth/calendar'];
    // #region agent log
    const oauth2ClientRedirectUri = (oauth2Client as any).redirectUri || (oauth2Client as any)._redirectUri || 'unknown';
    fetch('http://127.0.0.1:7243/ingest/002b75fd-daf8-4504-98ae-f508ca729efa',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'googleCalendarService.ts:433',message:'getAuthUrl called',data:{state,hasState:!!state,scopes,oauth2ClientRedirectUri,envRedirectUri:process.env.GOOGLE_REDIRECT_URI},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'H3'})}).catch(()=>{});
    // #endregion
    
    const authUrl = oauth2Client.generateAuthUrl({
      access_type: 'offline',
      scope: scopes,
      state: state,
      prompt: 'consent', // Force consent screen to get refresh token
    });
    // #region agent log
    let redirectUriInUrl = null;
    try {
      const urlObj = new URL(authUrl);
      redirectUriInUrl = urlObj.searchParams.get('redirect_uri');
    } catch (e) {
      redirectUriInUrl = 'parse_error';
    }
    fetch('http://127.0.0.1:7243/ingest/002b75fd-daf8-4504-98ae-f508ca729efa',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'googleCalendarService.ts:447',message:'Auth URL generated',data:{authUrl,state,containsRedirectUri:authUrl.includes('redirect_uri'),redirectUriInUrl,redirectUriInUrlDecoded:redirectUriInUrl ? decodeURIComponent(redirectUriInUrl) : null,oauth2ClientRedirectUri,envRedirectUri:process.env.GOOGLE_REDIRECT_URI},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'H4'})}).catch(()=>{});
    // #endregion
    return authUrl;
  }

  async exchangeCodeForTokens(code: string): Promise<{ accessToken: string; refreshToken: string | null }> {
    const oauth2Client = this.getOAuthClient();
    // #region agent log
    fetch('http://127.0.0.1:7243/ingest/002b75fd-daf8-4504-98ae-f508ca729efa',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'googleCalendarService.ts:438',message:'exchangeCodeForTokens called',data:{codeLength:code?.length || 0,hasCode:!!code,codePrefix:code?.substring(0,20)},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'H2'})}).catch(()=>{});
    // #endregion
    try {
      const { tokens } = await oauth2Client.getToken(code);
      // #region agent log
      fetch('http://127.0.0.1:7243/ingest/002b75fd-daf8-4504-98ae-f508ca729efa',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'googleCalendarService.ts:441',message:'Token exchange successful',data:{hasAccessToken:!!tokens.access_token,hasRefreshToken:!!tokens.refresh_token,accessTokenLength:tokens.access_token?.length || 0,refreshTokenLength:tokens.refresh_token?.length || 0},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'H2'})}).catch(()=>{});
      // #endregion
      
      if (!tokens.access_token) {
        throw new Error('Failed to obtain access token from Google');
      }

      return {
        accessToken: tokens.access_token,
        refreshToken: tokens.refresh_token || null,
      };
    } catch (error) {
      // #region agent log
      fetch('http://127.0.0.1:7243/ingest/002b75fd-daf8-4504-98ae-f508ca729efa',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'googleCalendarService.ts:450',message:'Token exchange failed',data:{errorMessage:error instanceof Error ? error.message : String(error),errorName:error instanceof Error ? error.name : 'Unknown',codeLength:code?.length || 0},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'H2'})}).catch(()=>{});
      // #endregion
      throw error;
    }
  }

  async listCalendars(
    config: GoogleCalendarConfig
  ): Promise<{ data: Array<{ id: string; summary: string; description?: string; primary?: boolean }> | null; error?: string; updatedConfig?: GoogleCalendarConfig }> {
    try {
      const { client: oauth2Client, updatedConfig } = await this.getAuthenticatedClient(config);
      const calendar = google.calendar({ version: 'v3', auth: oauth2Client });

      const response = await calendar.calendarList.list({
        minAccessRole: 'reader', // Include calendars the user can read
      });

      const calendars = (response.data.items || []).map((item) => ({
        id: item.id || '',
        summary: item.summary || 'Untitled Calendar',
        description: item.description || undefined,
        primary: item.primary || false,
      }));

      return {
        data: calendars,
        updatedConfig,
      };
    } catch (error) {
      if (error instanceof Error) {
        if (error.message.includes('access token')) {
          return {
            data: null,
            error: 'Google Calendar authentication required. Please connect your Google account.',
          };
        }
        return {
          data: null,
          error: error.message,
        };
      }
      return {
        data: null,
        error: 'Failed to list Google Calendars',
      };
    }
  }
}

export const googleCalendarService = new GoogleCalendarService();


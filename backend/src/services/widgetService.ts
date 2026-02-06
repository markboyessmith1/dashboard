import { createSupabaseClient, getSupabaseAdminClient } from '../config/supabase';
import { Widget, widgetToJSON, CalendarAccount } from '../models/Widget';
import { dataSourceService } from './dataSourceService';
import { todoistService } from './todoistService';
import { googleCalendarService } from './googleCalendarService';
import { icloudCalendarService } from './icloudCalendarService';
import { notionService } from './notionService';
import { llmRankingService } from './llmRankingService';

export class WidgetService {
  async getAllWidgets(userId: string, accessToken: string): Promise<Widget[]> {
    const supabase = createSupabaseClient(accessToken);
    const { data, error } = await supabase
      .from('widgets')
      .select('*')
      .eq('user_id', userId)
      .order('position->y', { ascending: true })
      .order('position->x', { ascending: true });

    if (error) {
      throw new Error(`Failed to fetch widgets: ${error.message}`);
    }

    return (data || []).map((row: any) => ({
      id: row.id,
      type: row.type,
      title: row.title,
      position: typeof row.position === 'string' ? JSON.parse(row.position) : row.position,
      size: typeof row.size === 'string' ? JSON.parse(row.size) : row.size,
      dataSource: typeof row.data_source === 'string' ? JSON.parse(row.data_source) : row.data_source,
      refreshInterval: row.refresh_interval,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    })).map(widgetToJSON);
  }

  async getWidgetsByDashboard(userId: string, dashboardName: string, accessToken: string): Promise<Widget[]> {
    const supabase = createSupabaseClient(accessToken);
    
    // First, get the dashboard by name and user_id
    const { data: dashboardData, error: dashboardError } = await supabase
      .from('dashboards')
      .select('widgets')
      .eq('user_id', userId)
      .eq('name', dashboardName)
      .single();
    
    if (dashboardError || !dashboardData || !dashboardData.widgets || dashboardData.widgets.length === 0) {
      return [];
    }
    
    const widgetIds = dashboardData.widgets;
    
    if (widgetIds.length === 0) {
      return [];
    }
    
    // Query widgets by IDs (RLS will ensure user can only access their own widgets)
    const { data, error } = await supabase
      .from('widgets')
      .select('*')
      .in('id', widgetIds)
      .eq('user_id', userId)
      .order('position->y', { ascending: true })
      .order('position->x', { ascending: true });

    if (error) {
      throw new Error(`Failed to fetch widgets: ${error.message}`);
    }

    return (data || []).map((row: any) => ({
      id: row.id,
      type: row.type,
      title: row.title,
      position: typeof row.position === 'string' ? JSON.parse(row.position) : row.position,
      size: typeof row.size === 'string' ? JSON.parse(row.size) : row.size,
      dataSource: typeof row.data_source === 'string' ? JSON.parse(row.data_source) : row.data_source,
      refreshInterval: row.refresh_interval,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    })).map(widgetToJSON);
  }

  async getWidgetById(id: string, userId: string, accessToken: string): Promise<Widget | null> {
    const supabase = createSupabaseClient(accessToken);
    const { data, error } = await supabase
      .from('widgets')
      .select('*')
      .eq('id', id)
      .eq('user_id', userId)
      .single();

    if (error || !data) {
      return null;
    }

    return widgetToJSON({
      id: data.id,
      type: data.type,
      title: data.title,
      position: typeof data.position === 'string' ? JSON.parse(data.position) : data.position,
      size: typeof data.size === 'string' ? JSON.parse(data.size) : data.size,
      dataSource: typeof data.data_source === 'string' ? JSON.parse(data.data_source) : data.data_source,
      refreshInterval: data.refresh_interval,
      createdAt: data.created_at,
      updatedAt: data.updated_at,
    });
  }

  async createWidget(widgetData: Omit<Widget, 'id' | 'createdAt' | 'updatedAt'>, userId: string, accessToken: string): Promise<Widget> {
    const supabase = createSupabaseClient(accessToken);
    const { data, error } = await supabase
      .from('widgets')
      .insert({
        user_id: userId,
        type: widgetData.type,
        title: widgetData.title,
        position: widgetData.position,
        size: widgetData.size,
        data_source: widgetData.dataSource,
        refresh_interval: widgetData.refreshInterval || null,
      })
      .select()
      .single();

    if (error || !data) {
      throw new Error(`Failed to create widget: ${error?.message || 'Unknown error'}`);
    }

    return widgetToJSON({
      id: data.id,
      type: data.type,
      title: data.title,
      position: typeof data.position === 'string' ? JSON.parse(data.position) : data.position,
      size: typeof data.size === 'string' ? JSON.parse(data.size) : data.size,
      dataSource: typeof data.data_source === 'string' ? JSON.parse(data.data_source) : data.data_source,
      refreshInterval: data.refresh_interval,
      createdAt: data.created_at,
      updatedAt: data.updated_at,
    });
  }

  async updateWidget(id: string, updates: Partial<Widget>, userId: string, accessToken: string): Promise<Widget | null> {
    const updateData: any = {};

    if (updates.type !== undefined) updateData.type = updates.type;
    if (updates.title !== undefined) updateData.title = updates.title;
    if (updates.position !== undefined) updateData.position = updates.position;
    if (updates.size !== undefined) updateData.size = updates.size;
    if (updates.dataSource !== undefined) updateData.data_source = updates.dataSource;
    if (updates.refreshInterval !== undefined) updateData.refresh_interval = updates.refreshInterval;

    if (Object.keys(updateData).length === 0) {
      return this.getWidgetById(id, userId, accessToken);
    }

    const supabase = createSupabaseClient(accessToken);
    const { data, error } = await supabase
      .from('widgets')
      .update(updateData)
      .eq('id', id)
      .eq('user_id', userId)
      .select()
      .single();

    if (error || !data) {
      return null;
    }

    return widgetToJSON({
      id: data.id,
      type: data.type,
      title: data.title,
      position: typeof data.position === 'string' ? JSON.parse(data.position) : data.position,
      size: typeof data.size === 'string' ? JSON.parse(data.size) : data.size,
      dataSource: typeof data.data_source === 'string' ? JSON.parse(data.data_source) : data.data_source,
      refreshInterval: data.refresh_interval,
      createdAt: data.created_at,
      updatedAt: data.updated_at,
    });
  }

  async deleteWidget(id: string, userId: string, accessToken: string): Promise<boolean> {
    const supabase = createSupabaseClient(accessToken);
    const { error } = await supabase
      .from('widgets')
      .delete()
      .eq('id', id)
      .eq('user_id', userId);

    return !error;
  }

  async getWidgetData(id: string, userId: string, accessToken: string): Promise<any> {
    // #region agent log
    fetch('http://127.0.0.1:7243/ingest/002b75fd-daf8-4504-98ae-f508ca729efa',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'widgetService.ts:164',message:'getWidgetData entry',data:{widgetId:id},timestamp:Date.now(),sessionId:'debug-session',runId:'run17',hypothesisId:'DA'})}).catch(()=>{});
    // #endregion
    const widget = await this.getWidgetById(id, userId, accessToken);
    if (!widget) {
      throw new Error('Widget not found');
    }

    // For LLM Ranking widgets, fetch ranked LLMs
    if (widget.type === 'llmranking') {
      const result = await llmRankingService.getRankedLLMs();
      if (result.error) {
        throw new Error(result.error);
      }
      return result.data || [];
    }

    // For Google Calendar widgets, handle multiple accounts
    if (widget.type === 'googlecalendar') {
      // #region agent log
      fetch('http://127.0.0.1:7243/ingest/002b75fd-daf8-4504-98ae-f508ca729efa',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'widgetService.ts:172',message:'Processing Google Calendar widget',data:{widgetId:id,accountsCount:widget.dataSource.config?.accounts?.length || 0,hasConfig:!!widget.dataSource.config,configKeys:widget.dataSource.config ? Object.keys(widget.dataSource.config) : []},timestamp:Date.now(),sessionId:'debug-session',runId:'run17',hypothesisId:'DB'})}).catch(()=>{});
      // #endregion
      const config = widget.dataSource.config;
      const accounts = config?.accounts || [];
      // #region agent log
      const accountIds = accounts.map((a: any) => a.id);
      const accountTypes = accounts.map((a: any) => a.type);
      const accountCalendarIds = accounts.map((a: any) => ({ id: a.id, calendarIds: a.calendarIds }));
      fetch('http://127.0.0.1:7243/ingest/002b75fd-daf8-4504-98ae-f508ca729efa',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'widgetService.ts:177',message:'Accounts array check',data:{widgetId:id,accountsLength:accounts.length,accountIds,accountTypes,accountCalendarIds},timestamp:Date.now(),sessionId:'debug-session',runId:'run17',hypothesisId:'DC'})}).catch(()=>{});
      // #endregion
      
      // If accounts array exists, fetch from all accounts
      if (accounts.length > 0) {
        // Clean up any invalid data before processing
        await this.cleanupInvalidAccountData(id, userId, accessToken);
        // Reload widget to get cleaned data
        const cleanedWidget = await this.getWidgetById(id, userId, accessToken);
        const cleanedConfig = cleanedWidget?.dataSource.config;
        const cleanedAccounts = cleanedConfig?.accounts || [];

        // Calculate time range: next 12 months from today
        const now = new Date();
        const timeMin = new Date(now);
        timeMin.setHours(0, 0, 0, 0);
        const timeMax = new Date(now);
        timeMax.setMonth(timeMax.getMonth() + 12);
        timeMax.setHours(23, 59, 59, 999);
        const timeMinStr = timeMin.toISOString();
        const timeMaxStr = timeMax.toISOString();
        // #region agent log
        fetch('http://127.0.0.1:7243/ingest/002b75fd-daf8-4504-98ae-f508ca729efa',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'widgetService.ts:203',message:'Time range calculated',data:{widgetId:id,timeMin:timeMinStr,timeMax:timeMaxStr,now:now.toISOString()},timestamp:Date.now(),sessionId:'debug-session',runId:'run20',hypothesisId:'DM'})}).catch(()=>{});
        // #endregion

        const allEventsPromises = cleanedAccounts.map(async (account: CalendarAccount) => {
          try {
            // Validate account type first
            if (!account.type || !['google', 'icloud'].includes(account.type)) {
              console.warn(`Skipping account ${account.id}: invalid type "${account.type}"`);
              return [];
            }

            // Additional validation for Google accounts - filter out email addresses from calendarIds
            if (account.type === 'google') {
              // If calendarIds is explicitly an empty array, skip this account (user deselected all calendars)
              if (Array.isArray(account.calendarIds) && account.calendarIds.length === 0) {
                // #region agent log
                fetch('http://127.0.0.1:7243/ingest/002b75fd-daf8-4504-98ae-f508ca729efa',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'widgetService.ts:207',message:'Skipping Google account - empty calendarIds array',data:{accountId:account.id},timestamp:Date.now(),sessionId:'debug-session',runId:'run18',hypothesisId:'DD'})}).catch(()=>{});
                // #endregion
                return [];
              }
              
              let calendarIds = account.calendarIds || ['primary'];
              // Only filter IDs that look like simple email addresses (no # or /)
              // Valid Google calendar IDs can contain @ (e.g., "en.uk#holiday@group.v.calendar.google.com")
              const emailPattern = /^[^#\/]+@[^#\/]+$/;
              const invalidIds = calendarIds.filter(id => emailPattern.test(id));
              if (invalidIds.length > 0) {
                console.error(`Google account ${account.id} has invalid calendar IDs (emails): ${invalidIds.join(', ')}`);
                // Filter out invalid IDs
                calendarIds = calendarIds.filter(id => !emailPattern.test(id));
                if (calendarIds.length === 0) {
                  calendarIds = ['primary'];
                }
              }

              // #region agent log
              fetch('http://127.0.0.1:7243/ingest/002b75fd-daf8-4504-98ae-f508ca729efa',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'widgetService.ts:225',message:'Fetching Google Calendar events',data:{accountId:account.id,originalCalendarIds:account.calendarIds,sanitizedCalendarIds:calendarIds,calendarIdsLength:calendarIds.length},timestamp:Date.now(),sessionId:'debug-session',runId:'run18',hypothesisId:'CT'})}).catch(()=>{});
              // #endregion
              const googleConfig = {
                accessToken: account.accessToken,
                refreshToken: account.refreshToken,
                calendarIds,
              };
              const result = await googleCalendarService.getEvents(googleConfig, timeMinStr, timeMaxStr);
              // #region agent log
              fetch('http://127.0.0.1:7243/ingest/002b75fd-daf8-4504-98ae-f508ca729efa',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'widgetService.ts:233',message:'Google Calendar events result',data:{accountId:account.id,hasError:!!result.error,error:result.error,eventsCount:result.data?.length || 0,calendarIdsUsed:calendarIds},timestamp:Date.now(),sessionId:'debug-session',runId:'run18',hypothesisId:'CU'})}).catch(()=>{});
              // #endregion
              if (result.error) {
                console.error(`Failed to fetch Google Calendar events for account ${account.id}:`, result.error);
                return [];
              }
              
        // Update account config if tokens were refreshed
        if (result.updatedConfig && account.id) {
          const updatedAccounts = cleanedAccounts.map((acc: CalendarAccount) => 
            acc.id === account.id 
              ? { ...acc, ...result.updatedConfig }
              : acc
          );
          await this.updateWidget(id, {
            dataSource: {
              ...cleanedWidget!.dataSource,
              config: { ...cleanedConfig, accounts: updatedAccounts },
            },
          }, userId, accessToken);
        }
              
              return result.data || [];
            } else if (account.type === 'icloud') {
              // If calendarIds is explicitly an empty array, skip this account (user deselected all calendars)
              if (Array.isArray(account.calendarIds) && account.calendarIds.length === 0) {
                // #region agent log
                fetch('http://127.0.0.1:7243/ingest/002b75fd-daf8-4504-98ae-f508ca729efa',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'widgetService.ts:257',message:'Skipping iCloud account - empty calendarIds array',data:{accountId:account.id},timestamp:Date.now(),sessionId:'debug-session',runId:'run18',hypothesisId:'DE'})}).catch(()=>{});
                // #endregion
                return [];
              }
              
              // #region agent log
              fetch('http://127.0.0.1:7243/ingest/002b75fd-daf8-4504-98ae-f508ca729efa',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'widgetService.ts:262',message:'Fetching iCloud Calendar events',data:{accountId:account.id,calendarIds:account.calendarIds,calendarIdsCount:account.calendarIds?.length || 0},timestamp:Date.now(),sessionId:'debug-session',runId:'run18',hypothesisId:'CV'})}).catch(()=>{});
              // #endregion
              const icloudConfig = {
                email: account.email,
                appSpecificPassword: account.appSpecificPassword,
                calendarIds: account.calendarIds,
              };
              const result = await icloudCalendarService.getEvents(icloudConfig, timeMinStr, timeMaxStr);
              
              // Log which calendars were queried and their event counts
              const eventsByCalendar = (result.data || []).reduce((acc, event) => {
                const calendarId = event.calendarId || 'unknown';
                if (!acc[calendarId]) {
                  acc[calendarId] = [];
                }
                acc[calendarId]!.push(event);
                return acc;
              }, {} as Record<string, Array<NonNullable<typeof result.data>[number]>>);
              
              const eventsByCalendarArray = Object.keys(eventsByCalendar).map(calId => {
                const events = eventsByCalendar[calId];
                if (!events) {
                  return { calendarId: calId, eventCount: 0, events: [] };
                }
                return {
                  calendarId: calId,
                  eventCount: events.length,
                  events: events.map(e => ({
                    id: e.id,
                    summary: e.summary,
                    start: e.start,
                    calendarId: e.calendarId
                  }))
                };
              });
              
              const calendarsWithZeroEvents = (account.calendarIds || []).filter(calId => !eventsByCalendar[calId] || eventsByCalendar[calId]?.length === 0);
              
              console.log(`📅 iCloud Account ${account.id} (${account.email}):`, {
                calendarsQueried: account.calendarIds?.length || 0,
                calendarIds: account.calendarIds || [],
                totalEvents: result.data?.length || 0,
                eventsByCalendar: eventsByCalendarArray,
                calendarsWithZeroEvents: calendarsWithZeroEvents
              });
              
              // #region agent log
              fetch('http://127.0.0.1:7243/ingest/002b75fd-daf8-4504-98ae-f508ca729efa',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'widgetService.ts:303',message:'iCloud Account calendars processed',data:{accountId:account.id,email:account.email,calendarsQueried:account.calendarIds?.length || 0,calendarIds:account.calendarIds || [],totalEvents:result.data?.length || 0,eventsByCalendar:eventsByCalendarArray,calendarsWithZeroEvents:calendarsWithZeroEvents},timestamp:Date.now(),sessionId:'debug-session',runId:'run18',hypothesisId:'ED'})}).catch(()=>{});
              // #endregion
              
              // #region agent log
              fetch('http://127.0.0.1:7243/ingest/002b75fd-daf8-4504-98ae-f508ca729efa',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'widgetService.ts:275',message:'iCloud Calendar events result',data:{accountId:account.id,hasError:!!result.error,error:result.error,eventsCount:result.data?.length || 0,calendarIdsUsed:account.calendarIds,eventsByCalendar:Object.keys(eventsByCalendar).map(calId => ({calendarId:calId,eventCount:eventsByCalendar[calId]?.length || 0}))},timestamp:Date.now(),sessionId:'debug-session',runId:'run18',hypothesisId:'CW'})}).catch(()=>{});
              // #endregion
              if (result.error) {
                console.error(`Failed to fetch iCloud Calendar events for account ${account.id}:`, result.error);
                return [];
              }
              return result.data || [];
            }
            return [];
          } catch (error) {
            console.error(`Error processing account ${account.id} (type: ${account.type}):`, error);
            return [];
          }
        });

        const allEventsArrays = await Promise.all(allEventsPromises);
        const allEvents = allEventsArrays.flat();

        // Log events by calendar for debugging
        const eventsByCalendar = allEvents.reduce((acc, event) => {
          const calendarId = event.calendarId || 'unknown';
          if (!acc[calendarId]) {
            acc[calendarId] = [];
          }
          acc[calendarId].push(event);
          return acc;
        }, {} as Record<string, typeof allEvents>);
        
        // Log raw events before sending to frontend
        // #region agent log
        fetch('http://127.0.0.1:7243/ingest/002b75fd-daf8-4504-98ae-f508ca729efa',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'widgetService.ts:310',message:'Raw events before merge',data:{totalEvents:allEvents.length,events:allEvents.map(e => ({id:e.id,summary:e.summary,calendarId:e.calendarId,hasCalendarId:!!e.calendarId,start:e.start})),eventsWithoutCalendarId:allEvents.filter(e => !e.calendarId).length,eventsWithCalendarId:allEvents.filter(e => !!e.calendarId).length},timestamp:Date.now(),sessionId:'debug-session',runId:'run18',hypothesisId:'EE'})}).catch(()=>{});
        // #endregion
        
        console.log('📅 Backend: All Events by Calendar:', Object.keys(eventsByCalendar).map(calId => ({
          calendarId: calId,
          eventCount: eventsByCalendar[calId].length,
          events: eventsByCalendar[calId].map(e => ({
            id: e.id,
            summary: e.summary,
            start: e.start,
            calendarId: e.calendarId
          }))
        })));
        
        // #region agent log
        fetch('http://127.0.0.1:7243/ingest/002b75fd-daf8-4504-98ae-f508ca729efa',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'widgetService.ts:310',message:'All events merged',data:{totalEvents:allEvents.length,eventsByCalendar:Object.keys(eventsByCalendar).map(calId => ({calendarId:calId,eventCount:eventsByCalendar[calId].length})),accountIds:cleanedAccounts.map((a:CalendarAccount) => a.id),accountTypes:cleanedAccounts.map((a:CalendarAccount) => a.type)},timestamp:Date.now(),sessionId:'debug-session',runId:'run18',hypothesisId:'EC'})}).catch(()=>{});
        // #endregion

        // Sort events by start time
        allEvents.sort((a, b) => {
          const aStart = a.start?.dateTime || a.start?.date || '';
          const bStart = b.start?.dateTime || b.start?.date || '';
          return aStart.localeCompare(bStart);
        });

        return allEvents;
      }

      // Fallback to legacy single account config
      const result = await googleCalendarService.getEvents(config);
      if (result.error) {
        throw new Error(result.error);
      }

      // Update widget config if tokens were refreshed
      if (result.updatedConfig) {
        try {
          await this.updateWidget(id, {
            dataSource: {
              ...widget.dataSource,
              config: result.updatedConfig,
            },
          }, userId, accessToken);
        } catch (updateError) {
          // Don't throw - config update failure shouldn't block data return
        }
      }

      return result.data;
    }

    const result = await dataSourceService.fetchData(widget.dataSource);
    if (result.error) {
      throw new Error(result.error);
    }

    return result.data;
  }

  async createTodoistTask(id: string, content: string, userId: string, accessToken: string, options?: { due?: string; priority?: number; projectId?: string }): Promise<any> {
    const widget = await this.getWidgetById(id, userId, accessToken);
    if (!widget) {
      throw new Error('Widget not found');
    }

    if (widget.type !== 'todoist') {
      throw new Error('Widget is not a Todoist widget');
    }

    const result = await todoistService.createTask(widget.dataSource.config as { apiToken?: string }, content, options);
    if (result.error) {
      throw new Error(result.error);
    }

    return result.data;
  }

  async createNotionPage(id: string, userId: string, accessToken: string, parentPageId?: string): Promise<any> {
    const widget = await this.getWidgetById(id, userId, accessToken);
    if (!widget) {
      throw new Error('Widget not found');
    }

    if (widget.type !== 'notion') {
      throw new Error('Widget is not a Notion widget');
    }

    const result = await notionService.createPage(widget.dataSource.config as { accessToken?: string }, parentPageId);
    if (result.error) {
      throw new Error(result.error);
    }

    return result.data;
  }

  async toggleTodoistTaskCompletion(id: string, taskId: string, completed: boolean, userId: string, accessToken: string): Promise<any> {
    const widget = await this.getWidgetById(id, userId, accessToken);
    if (!widget) {
      throw new Error('Widget not found');
    }

    if (widget.type !== 'todoist') {
      throw new Error('Widget is not a Todoist widget');
    }

    const result = await todoistService.toggleTaskCompletion(widget.dataSource.config as { apiToken?: string }, taskId, completed);
    if (result.error) {
      throw new Error(result.error);
    }

    return result.data;
  }

  async updateTodoistTaskPriority(id: string, taskId: string, priority: number, userId: string, accessToken: string): Promise<any> {
    const widget = await this.getWidgetById(id, userId, accessToken);
    if (!widget) {
      throw new Error('Widget not found');
    }

    if (widget.type !== 'todoist') {
      throw new Error('Widget is not a Todoist widget');
    }

    const result = await todoistService.updateTaskPriority(widget.dataSource.config as { apiToken?: string }, taskId, priority);
    if (result.error) {
      throw new Error(result.error);
    }

    return result.data;
  }

  async reorderTodoistTasks(id: string, taskIds: string[], userId: string, accessToken: string): Promise<boolean> {
    const widget = await this.getWidgetById(id, userId, accessToken);
    if (!widget) {
      throw new Error('Widget not found');
    }

    if (widget.type !== 'todoist') {
      throw new Error('Widget is not a Todoist widget');
    }

    const result = await todoistService.reorderTasks(widget.dataSource.config as { apiToken?: string }, taskIds);
    if (result.error) {
      throw new Error(result.error);
    }

    return result.data === true;
  }

  async createCalendarEvent(
    id: string,
    eventData: {
      summary: string;
      description?: string;
      start: { dateTime?: string; date?: string; timeZone?: string };
      end: { dateTime?: string; date?: string; timeZone?: string };
      location?: string;
      attendees?: Array<{ email: string }>;
    },
    userId: string,
    accessToken: string,
    accountId?: string,
    calendarId?: string
  ): Promise<any> {
    const widget = await this.getWidgetById(id, userId, accessToken);
    if (!widget) {
      throw new Error('Widget not found');
    }

    if (widget.type !== 'googlecalendar') {
      throw new Error('Widget is not a Google Calendar widget');
    }

    const config = widget.dataSource.config;
    const accounts = config?.accounts || [];

    // If accounts array exists and accountId provided, use that account
    if (accounts.length > 0 && accountId) {
      const account = accounts.find((acc: CalendarAccount) => acc.id === accountId);
      if (!account) {
        throw new Error(`Account ${accountId} not found`);
      }

      if (account.type === 'google') {
        const googleConfig = {
          accessToken: account.accessToken,
          refreshToken: account.refreshToken,
          calendarId: calendarId || account.calendarIds?.[0] || 'primary',
        };
        const result = await googleCalendarService.createEvent(googleConfig, eventData);
        if (result.error) {
          throw new Error(result.error);
        }

        // Update account config if tokens were refreshed
        if (result.updatedConfig && account.id) {
          const updatedAccounts = accounts.map((acc: CalendarAccount) => 
            acc.id === account.id 
              ? { ...acc, ...result.updatedConfig }
              : acc
          );
          await this.updateWidget(id, {
            dataSource: {
              ...widget.dataSource,
              config: { ...config, accounts: updatedAccounts },
            },
          }, userId, accessToken);
        }

        return result.data;
      } else if (account.type === 'icloud') {
        const icloudConfig = {
          email: account.email,
          appSpecificPassword: account.appSpecificPassword,
          calendarIds: account.calendarIds,
        };
        const result = await icloudCalendarService.createEvent(icloudConfig, eventData, calendarId);
        if (result.error) {
          throw new Error(result.error);
        }
        return result.data;
      }
    }

    // Fallback to legacy single account config
    const result = await googleCalendarService.createEvent(config, eventData);
    if (result.error) {
      throw new Error(result.error);
    }

    // Update widget config if tokens were refreshed
    if (result.updatedConfig) {
      await this.updateWidget(id, {
        dataSource: {
          ...widget.dataSource,
          config: result.updatedConfig,
        },
      }, userId, accessToken);
    }

    return result.data;
  }

  async updateCalendarEvent(
    id: string,
    eventId: string,
    eventData: {
      summary?: string;
      description?: string;
      start?: { dateTime?: string; date?: string; timeZone?: string };
      end?: { dateTime?: string; date?: string; timeZone?: string };
      location?: string;
      attendees?: Array<{ email: string }>;
    },
    userId: string,
    accessToken: string
  ): Promise<any> {
    const widget = await this.getWidgetById(id, userId, accessToken);
    if (!widget) {
      throw new Error('Widget not found');
    }

    if (widget.type !== 'googlecalendar') {
      throw new Error('Widget is not a Google Calendar widget');
    }

    const result = await googleCalendarService.updateEvent(widget.dataSource.config, eventId, eventData);
    if (result.error) {
      throw new Error(result.error);
    }

    // Update widget config if tokens were refreshed
    if (result.updatedConfig) {
      await this.updateWidget(id, {
        dataSource: {
          ...widget.dataSource,
          config: result.updatedConfig,
        },
      }, userId, accessToken);
    }

    return result.data;
  }

  async deleteCalendarEvent(id: string, eventId: string, userId: string, accessToken: string): Promise<boolean> {
    const widget = await this.getWidgetById(id, userId, accessToken);
    if (!widget) {
      throw new Error('Widget not found');
    }

    if (widget.type !== 'googlecalendar') {
      throw new Error('Widget is not a Google Calendar widget');
    }

    const result = await googleCalendarService.deleteEvent(widget.dataSource.config, eventId);
    if (result.error) {
      throw new Error(result.error);
    }

    // Update widget config if tokens were refreshed
    if (result.updatedConfig) {
      await this.updateWidget(id, {
        dataSource: {
          ...widget.dataSource,
          config: result.updatedConfig,
        },
      }, userId, accessToken);
    }

    return result.data === true;
  }

  async listGoogleCalendars(id: string, userId: string, accessToken: string): Promise<Array<{ id: string; summary: string; description?: string; primary?: boolean }>> {
    const widget = await this.getWidgetById(id, userId, accessToken);
    if (!widget) {
      throw new Error('Widget not found');
    }

    if (widget.type !== 'googlecalendar') {
      throw new Error('Widget is not a Google Calendar widget');
    }

    const result = await googleCalendarService.listCalendars(widget.dataSource.config);
    if (result.error) {
      throw new Error(result.error);
    }

    // Update widget config if tokens were refreshed
    if (result.updatedConfig) {
      await this.updateWidget(id, {
        dataSource: {
          ...widget.dataSource,
          config: result.updatedConfig,
        },
      }, userId, accessToken);
    }

    return result.data || [];
  }

  async addCalendarByEmail(id: string, email: string, userId: string, accessToken: string): Promise<{ calendarId: string; summary: string }> {
    const widget = await this.getWidgetById(id, userId, accessToken);
    if (!widget) {
      throw new Error('Widget not found');
    }

    if (widget.type !== 'googlecalendar') {
      throw new Error('Widget is not a Google Calendar widget');
    }

    // List all calendars to find the one matching the email
    const calendars = await this.listGoogleCalendars(id, userId, accessToken);
    
    // Try to find calendar by email (could be in ID, summary, or description)
    const matchingCalendar = calendars.find(cal => 
      cal.id.toLowerCase().includes(email.toLowerCase()) ||
      cal.summary.toLowerCase().includes(email.toLowerCase()) ||
      cal.description?.toLowerCase().includes(email.toLowerCase())
    );

    if (!matchingCalendar) {
      // If not found, try using the email as the calendar ID directly
      // (iCloud calendars subscribed to Google Calendar often use the email as the ID)
      const calendarId = email.toLowerCase();
      
      // Update widget config to include this calendar
      const currentCalendarIds = widget.dataSource.config?.calendarIds || 
                                (widget.dataSource.config?.calendarId ? [widget.dataSource.config.calendarId] : ['primary']);
      
      if (!currentCalendarIds.includes(calendarId)) {
        const newCalendarIds = [...currentCalendarIds, calendarId];
        await this.updateWidget(id, {
          dataSource: {
            ...widget.dataSource,
            config: {
              ...widget.dataSource.config,
              calendarIds: newCalendarIds,
              calendarId: undefined, // Remove deprecated field
            },
          },
        }, userId, accessToken);
      }

      return { calendarId, summary: email };
    }

    // Calendar found, add it to the widget config
    const currentCalendarIds = widget.dataSource.config?.calendarIds || 
                              (widget.dataSource.config?.calendarId ? [widget.dataSource.config.calendarId] : ['primary']);
    
    if (!currentCalendarIds.includes(matchingCalendar.id)) {
      const newCalendarIds = [...currentCalendarIds, matchingCalendar.id];
      await this.updateWidget(id, {
        dataSource: {
          ...widget.dataSource,
          config: {
            ...widget.dataSource.config,
            calendarIds: newCalendarIds,
            calendarId: undefined, // Remove deprecated field
          },
        },
      }, userId, accessToken);
    }

    return { calendarId: matchingCalendar.id, summary: matchingCalendar.summary };
  }

  async addCalendarAccount(
    id: string,
    account: CalendarAccount,
    userId: string,
    accessToken: string
  ): Promise<CalendarAccount> {
    const widget = await this.getWidgetById(id, userId, accessToken);
    if (!widget) {
      throw new Error('Widget not found');
    }

    if (widget.type !== 'googlecalendar') {
      throw new Error('Widget is not a Google Calendar widget');
    }

    const config = widget.dataSource.config;
    const accounts = config?.accounts || [];

    // Generate ID if not provided
    if (!account.id) {
      account.id = `account-${Date.now()}-${Math.random().toString(36).substring(7)}`;
    }

    // Validate account type
    if (!account.type || !['google', 'icloud'].includes(account.type)) {
      throw new Error('Account type must be either "google" or "icloud"');
    }

    // Validate Google account calendarIds don't contain emails
    if (account.type === 'google' && account.calendarIds) {
      const hasEmailIds = account.calendarIds.some(id => id.includes('@'));
      if (hasEmailIds) {
        throw new Error('Google calendar IDs cannot be email addresses');
      }
    }

    // Validate account based on type
    if (account.type === 'google' && !account.accessToken) {
      throw new Error('Google account requires accessToken');
    }
    if (account.type === 'icloud' && (!account.email || !account.appSpecificPassword)) {
      throw new Error('iCloud account requires email and appSpecificPassword');
    }

    // Validate iCloud credentials if provided
    if (account.type === 'icloud' && account.email && account.appSpecificPassword) {
      const validation = await icloudCalendarService.validateCredentials(
        account.email,
        account.appSpecificPassword
      );
      if (!validation.valid) {
        throw new Error(`Invalid iCloud credentials: ${validation.error}`);
      }
    }

    const updatedAccounts = [...accounts, account];

    await this.updateWidget(id, {
      dataSource: {
        ...widget.dataSource,
        config: {
          ...config,
          accounts: updatedAccounts,
        },
      },
    }, userId, accessToken);

    return account;
  }

  private async migrateLegacyGoogleAccount(id: string, userId: string, accessToken: string): Promise<void> {
    const widget = await this.getWidgetById(id, userId, accessToken);
    if (!widget) return;

    const config = widget.dataSource.config;
    const accounts = config?.accounts || [];

    // Only migrate if there's a legacy account and no accounts array, or accounts array is empty
    if (config?.accessToken && accounts.length === 0) {
      const legacyAccount: CalendarAccount = {
        id: `google-${Date.now()}-${Math.random().toString(36).substring(7)}`,
        type: 'google',
        accessToken: config.accessToken,
        refreshToken: config.refreshToken,
        calendarIds: config.calendarIds || 
                     (config.calendarId ? [config.calendarId] : ['primary']),
      };

      await this.updateWidget(id, {
        dataSource: {
          ...widget.dataSource,
          config: {
            ...config,
            accounts: [legacyAccount],
            // Remove legacy fields
            accessToken: undefined,
            refreshToken: undefined,
            calendarId: undefined,
          },
        },
      }, userId, accessToken);
    }
  }

  async cleanupInvalidAccountData(id: string, userId: string, accessToken: string): Promise<void> {
    const widget = await this.getWidgetById(id, userId, accessToken);
    if (!widget || widget.type !== 'googlecalendar') return;
    
    const config = widget.dataSource.config;
    const accounts = config?.accounts || [];
    let needsUpdate = false;
    
    const cleanedAccounts = accounts.map((account: CalendarAccount) => {
      // Ensure type exists
      if (!account.type) {
        // Try to infer from fields
        if (account.email && account.appSpecificPassword) {
          account.type = 'icloud';
        } else if (account.accessToken) {
          account.type = 'google';
        } else {
          console.warn(`Cannot determine type for account ${account.id}, skipping`);
          return null;
        }
        needsUpdate = true;
      }
      
      // Clean Google account calendarIds - remove email addresses using same regex as getWidgetData
      if (account.type === 'google' && account.calendarIds) {
        // #region agent log
        fetch('http://127.0.0.1:7243/ingest/002b75fd-daf8-4504-98ae-f508ca729efa',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'widgetService.ts:741',message:'cleanupInvalidAccountData - before cleanup',data:{accountId:account.id,accountType:account.type,originalCalendarIds:account.calendarIds},timestamp:Date.now(),sessionId:'debug-session',runId:'run18',hypothesisId:'DF'})}).catch(()=>{});
        // #endregion
        // Only filter IDs that look like simple email addresses (no # or /)
        // Valid Google calendar IDs can contain @ (e.g., "en.uk#holiday@group.v.calendar.google.com")
        const emailPattern = /^[^#\/]+@[^#\/]+$/;
        const invalidIds = account.calendarIds.filter(id => emailPattern.test(id));
        if (invalidIds.length > 0) {
          const cleanedIds = account.calendarIds.filter(id => !emailPattern.test(id));
          account.calendarIds = cleanedIds.length > 0 ? cleanedIds : ['primary'];
          needsUpdate = true;
          // #region agent log
          fetch('http://127.0.0.1:7243/ingest/002b75fd-daf8-4504-98ae-f508ca729efa',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'widgetService.ts:749',message:'cleanupInvalidAccountData - after cleanup',data:{accountId:account.id,accountType:account.type,invalidIds,cleanedCalendarIds:account.calendarIds},timestamp:Date.now(),sessionId:'debug-session',runId:'run18',hypothesisId:'DG'})}).catch(()=>{});
          // #endregion
        }
      }
      
      return account;
    }).filter(Boolean) as CalendarAccount[];
    
    if (needsUpdate) {
      await this.updateWidget(id, {
        dataSource: {
          ...widget.dataSource,
          config: { ...config, accounts: cleanedAccounts },
        },
      }, userId, accessToken);
    }
  }

  async listCalendarAccounts(id: string, userId: string, accessToken: string): Promise<CalendarAccount[]> {
    const widget = await this.getWidgetById(id, userId, accessToken);
    if (!widget) {
      throw new Error('Widget not found');
    }

    if (widget.type !== 'googlecalendar') {
      throw new Error('Widget is not a Google Calendar widget');
    }

    // Auto-migrate legacy account if present
    await this.migrateLegacyGoogleAccount(id, userId, accessToken);

    // Re-fetch widget after migration
    const updatedWidget = await this.getWidgetById(id, userId, accessToken);
    if (!updatedWidget) {
      throw new Error('Widget not found after migration');
    }

    const accounts = updatedWidget.dataSource.config?.accounts || [];
    return accounts;
  }

  async removeCalendarAccount(id: string, accountId: string, userId: string, accessToken: string): Promise<boolean> {
    const widget = await this.getWidgetById(id, userId, accessToken);
    if (!widget) {
      throw new Error('Widget not found');
    }

    if (widget.type !== 'googlecalendar') {
      throw new Error('Widget is not a Google Calendar widget');
    }

    const config = widget.dataSource.config;
    const accounts = config?.accounts || [];

    const updatedAccounts = accounts.filter((acc: CalendarAccount) => acc.id !== accountId);

    if (updatedAccounts.length === accounts.length) {
      throw new Error(`Account ${accountId} not found`);
    }

    await this.updateWidget(id, {
      dataSource: {
        ...widget.dataSource,
        config: {
          ...config,
          accounts: updatedAccounts,
        },
      },
    }, userId, accessToken);

    return true;
  }

  async listAccountCalendars(id: string, accountId: string, userId: string, accessToken: string): Promise<Array<{ id: string; summary: string; description?: string; primary?: boolean }>> {
    const widget = await this.getWidgetById(id, userId, accessToken);
    if (!widget) {
      throw new Error('Widget not found');
    }

    if (widget.type !== 'googlecalendar') {
      throw new Error('Widget is not a Google Calendar widget');
    }

    const accounts = widget.dataSource.config?.accounts || [];
    const account = accounts.find((acc: CalendarAccount) => acc.id === accountId);

    if (!account) {
      throw new Error(`Account ${accountId} not found`);
    }

    if (account.type === 'icloud') {
      const icloudConfig = {
        email: account.email,
        appSpecificPassword: account.appSpecificPassword,
        calendarIds: account.calendarIds,
      };

      const result = await icloudCalendarService.listCalendars(icloudConfig);
      if (result.error) {
        throw new Error(result.error);
      }

      return result.data || [];
    } else if (account.type === 'google') {
      const googleConfig = {
        accessToken: account.accessToken,
        refreshToken: account.refreshToken,
        calendarIds: account.calendarIds,
      };

      const result = await googleCalendarService.listCalendars(googleConfig);
      if (result.error) {
        throw new Error(result.error);
      }

      // Update account config if tokens were refreshed
      if (result.updatedConfig && account.id) {
        const updatedAccounts = accounts.map((acc: CalendarAccount) =>
          acc.id === account.id
            ? { ...acc, ...result.updatedConfig }
            : acc
        );
        await this.updateWidget(id, {
          dataSource: {
            ...widget.dataSource,
            config: { ...widget.dataSource.config, accounts: updatedAccounts },
          },
        }, userId, accessToken);
      }

      return result.data || [];
    }

    throw new Error(`Unsupported account type: ${account.type}`);
  }

  async listICloudCalendars(id: string, accountId: string, userId: string, accessToken: string): Promise<Array<{ id: string; summary: string; description?: string; primary?: boolean }>> {
    // Delegate to listAccountCalendars for backward compatibility
    return this.listAccountCalendars(id, accountId, userId, accessToken);
  }

  async updateAccountCalendarIds(id: string, accountId: string, calendarIds: string[], userId: string, accessToken: string): Promise<CalendarAccount> {
    // #region agent log
    fetch('http://127.0.0.1:7243/ingest/002b75fd-daf8-4504-98ae-f508ca729efa',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'widgetService.ts:856',message:'updateAccountCalendarIds entry',data:{widgetId:id,accountId,calendarIdsCount:calendarIds.length,calendarIds},timestamp:Date.now(),sessionId:'debug-session',runId:'run12',hypothesisId:'CF'})}).catch(()=>{});
    // #endregion
    const widget = await this.getWidgetById(id, userId, accessToken);
    if (!widget) {
      // #region agent log
      fetch('http://127.0.0.1:7243/ingest/002b75fd-daf8-4504-98ae-f508ca729efa',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'widgetService.ts:860',message:'Widget not found',data:{widgetId:id},timestamp:Date.now(),sessionId:'debug-session',runId:'run12',hypothesisId:'CG'})}).catch(()=>{});
      // #endregion
      throw new Error('Widget not found');
    }

    // #region agent log
    fetch('http://127.0.0.1:7243/ingest/002b75fd-daf8-4504-98ae-f508ca729efa',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'widgetService.ts:864',message:'Widget found, checking type',data:{widgetId:id,widgetType:widget.type},timestamp:Date.now(),sessionId:'debug-session',runId:'run12',hypothesisId:'CH'})}).catch(()=>{});
    // #endregion
    if (widget.type !== 'googlecalendar') {
      // #region agent log
      fetch('http://127.0.0.1:7243/ingest/002b75fd-daf8-4504-98ae-f508ca729efa',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'widgetService.ts:867',message:'Widget type mismatch',data:{widgetId:id,widgetType:widget.type,expectedType:'googlecalendar'},timestamp:Date.now(),sessionId:'debug-session',runId:'run12',hypothesisId:'CI'})}).catch(()=>{});
      // #endregion
      throw new Error('Widget is not a Google Calendar widget');
    }

    const config = widget.dataSource.config;
    const accounts = config?.accounts || [];
    // #region agent log
    fetch('http://127.0.0.1:7243/ingest/002b75fd-daf8-4504-98ae-f508ca729efa',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'widgetService.ts:873',message:'Looking for account',data:{widgetId:id,accountId,accountsCount:accounts.length,accountIds:accounts.map((a:CalendarAccount) => a.id)},timestamp:Date.now(),sessionId:'debug-session',runId:'run12',hypothesisId:'CJ'})}).catch(()=>{});
    // #endregion
    const accountIndex = accounts.findIndex((acc: CalendarAccount) => acc.id === accountId);

    if (accountIndex === -1) {
      // #region agent log
      fetch('http://127.0.0.1:7243/ingest/002b75fd-daf8-4504-98ae-f508ca729efa',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'widgetService.ts:876',message:'Account not found',data:{widgetId:id,accountId,availableAccountIds:accounts.map((a:CalendarAccount) => a.id)},timestamp:Date.now(),sessionId:'debug-session',runId:'run12',hypothesisId:'CK'})}).catch(()=>{});
      // #endregion
      throw new Error(`Account ${accountId} not found`);
    }

    const account = accounts[accountIndex];
    
    // #region agent log
    fetch('http://127.0.0.1:7243/ingest/002b75fd-daf8-4504-98ae-f508ca729efa',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'widgetService.ts:882',message:'Account found, validating calendar IDs',data:{widgetId:id,accountId,accountType:account.type,calendarIdsCount:calendarIds.length,calendarIds},timestamp:Date.now(),sessionId:'debug-session',runId:'run13',hypothesisId:'CL'})}).catch(()=>{});
    // #endregion
    // Validate and filter calendar IDs based on account type
    let sanitizedCalendarIds = calendarIds;
    if (account.type === 'google') {
      // Filter out email addresses (legacy calendar IDs that shouldn't be there)
      // Only filter IDs that look like email addresses (simple pattern: contains @ and no # or /)
      // Valid Google calendar IDs can contain @ (e.g., "en.uk#holiday@group.v.calendar.google.com")
      const emailPattern = /^[^#\/]+@[^#\/]+$/;
      const emailIds = calendarIds.filter(id => emailPattern.test(id));
      if (emailIds.length > 0) {
        // #region agent log
        fetch('http://127.0.0.1:7243/ingest/002b75fd-daf8-4504-98ae-f508ca729efa',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'widgetService.ts:890',message:'Filtering out email addresses from Google calendar IDs',data:{widgetId:id,accountId,originalCalendarIds:calendarIds,emailIds,filteredCalendarIds:calendarIds.filter(id => !emailPattern.test(id))},timestamp:Date.now(),sessionId:'debug-session',runId:'run14',hypothesisId:'CP'})}).catch(()=>{});
        // #endregion
        sanitizedCalendarIds = calendarIds.filter(id => !emailPattern.test(id));
        // If all calendar IDs were email addresses, default to primary
        if (sanitizedCalendarIds.length === 0) {
          sanitizedCalendarIds = ['primary'];
        }
      }
    }

    const updatedAccounts = accounts.map((acc: CalendarAccount, index: number) =>
      index === accountIndex
        ? { ...acc, calendarIds: sanitizedCalendarIds }
        : acc
    );

    // #region agent log
    fetch('http://127.0.0.1:7243/ingest/002b75fd-daf8-4504-98ae-f508ca729efa',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'widgetService.ts:895',message:'Updating widget',data:{widgetId:id,accountId,updatedCalendarIds:updatedAccounts[accountIndex].calendarIds},timestamp:Date.now(),sessionId:'debug-session',runId:'run12',hypothesisId:'CN'})}).catch(()=>{});
    // #endregion
    await this.updateWidget(id, {
      dataSource: {
        ...widget.dataSource,
        config: {
          ...config,
          accounts: updatedAccounts,
        },
      },
    }, userId, accessToken);

    const updatedAccount = updatedAccounts[accountIndex];
    // #region agent log
    fetch('http://127.0.0.1:7243/ingest/002b75fd-daf8-4504-98ae-f508ca729efa',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'widgetService.ts:908',message:'updateAccountCalendarIds success',data:{widgetId:id,accountId,returnedCalendarIds:updatedAccount.calendarIds},timestamp:Date.now(),sessionId:'debug-session',runId:'run12',hypothesisId:'CO'})}).catch(()=>{});
    // #endregion
    return updatedAccount;
  }

  // Admin methods for OAuth callback routes (bypass RLS)
  // These are used by auth routes that need to update widgets during OAuth flows
  async getWidgetByIdAdmin(id: string): Promise<Widget | null> {
    const supabase = getSupabaseAdminClient();
    const { data, error } = await supabase
      .from('widgets')
      .select('*')
      .eq('id', id)
      .single();

    if (error || !data) {
      return null;
    }

    return widgetToJSON({
      id: data.id,
      type: data.type,
      title: data.title,
      position: typeof data.position === 'string' ? JSON.parse(data.position) : data.position,
      size: typeof data.size === 'string' ? JSON.parse(data.size) : data.size,
      dataSource: typeof data.data_source === 'string' ? JSON.parse(data.data_source) : data.data_source,
      refreshInterval: data.refresh_interval,
      createdAt: data.created_at,
      updatedAt: data.updated_at,
    });
  }

  async updateWidgetAdmin(id: string, updates: Partial<Widget>): Promise<Widget | null> {
    const updateData: any = {};

    if (updates.type !== undefined) updateData.type = updates.type;
    if (updates.title !== undefined) updateData.title = updates.title;
    if (updates.position !== undefined) updateData.position = updates.position;
    if (updates.size !== undefined) updateData.size = updates.size;
    if (updates.dataSource !== undefined) updateData.data_source = updates.dataSource;
    if (updates.refreshInterval !== undefined) updateData.refresh_interval = updates.refreshInterval;

    if (Object.keys(updateData).length === 0) {
      return this.getWidgetByIdAdmin(id);
    }

    const supabase = getSupabaseAdminClient();
    const { data, error } = await supabase
      .from('widgets')
      .update(updateData)
      .eq('id', id)
      .select()
      .single();

    if (error || !data) {
      return null;
    }

    return widgetToJSON({
      id: data.id,
      type: data.type,
      title: data.title,
      position: typeof data.position === 'string' ? JSON.parse(data.position) : data.position,
      size: typeof data.size === 'string' ? JSON.parse(data.size) : data.size,
      dataSource: typeof data.data_source === 'string' ? JSON.parse(data.data_source) : data.data_source,
      refreshInterval: data.refresh_interval,
      createdAt: data.created_at,
      updatedAt: data.updated_at,
    });
  }

  async addCalendarAccountAdmin(
    id: string,
    account: CalendarAccount
  ): Promise<CalendarAccount> {
    const widget = await this.getWidgetByIdAdmin(id);
    if (!widget) {
      throw new Error('Widget not found');
    }

    if (widget.type !== 'googlecalendar') {
      throw new Error('Widget is not a Google Calendar widget');
    }

    const config = widget.dataSource.config;
    const accounts = config?.accounts || [];

    // Generate ID if not provided
    if (!account.id) {
      account.id = `account-${Date.now()}-${Math.random().toString(36).substring(7)}`;
    }

    // Validate account type
    if (!account.type || !['google', 'icloud'].includes(account.type)) {
      throw new Error('Account type must be either "google" or "icloud"');
    }

    // Validate Google account calendarIds don't contain emails
    if (account.type === 'google' && account.calendarIds) {
      const hasEmailIds = account.calendarIds.some(id => id.includes('@'));
      if (hasEmailIds) {
        throw new Error('Google calendar IDs cannot be email addresses');
      }
    }

    // Validate account based on type
    if (account.type === 'google' && !account.accessToken) {
      throw new Error('Google account requires accessToken');
    }
    if (account.type === 'icloud' && (!account.email || !account.appSpecificPassword)) {
      throw new Error('iCloud account requires email and appSpecificPassword');
    }

    // Validate iCloud credentials if provided
    if (account.type === 'icloud' && account.email && account.appSpecificPassword) {
      const validation = await icloudCalendarService.validateCredentials(
        account.email,
        account.appSpecificPassword
      );
      if (!validation.valid) {
        throw new Error(`Invalid iCloud credentials: ${validation.error}`);
      }
    }

    const updatedAccounts = [...accounts, account];

    await this.updateWidgetAdmin(id, {
      dataSource: {
        ...widget.dataSource,
        config: {
          ...config,
          accounts: updatedAccounts,
        },
      },
    });

    return account;
  }

  async listGoogleCalendarsAdmin(id: string): Promise<Array<{ id: string; summary: string; description?: string; primary?: boolean }>> {
    const widget = await this.getWidgetByIdAdmin(id);
    if (!widget) {
      throw new Error('Widget not found');
    }

    if (widget.type !== 'googlecalendar') {
      throw new Error('Widget is not a Google Calendar widget');
    }

    const result = await googleCalendarService.listCalendars(widget.dataSource.config);
    if (result.error) {
      throw new Error(result.error);
    }

    // Update widget config if tokens were refreshed
    if (result.updatedConfig) {
      await this.updateWidgetAdmin(id, {
        dataSource: {
          ...widget.dataSource,
          config: result.updatedConfig,
        },
      });
    }

    return result.data || [];
  }
}

export const widgetService = new WidgetService();

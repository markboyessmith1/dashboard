import dotenv from 'dotenv';
import ICAL from 'ical.js';

dotenv.config();

interface ICloudCalendarConfig {
  email?: string;
  appSpecificPassword?: string;
  calendarIds?: string[]; // Array of calendar IDs to fetch events from
}

export interface ICloudCalendarEvent {
  id: string;
  summary: string;
  description?: string;
  start: { dateTime?: string; date?: string; timeZone?: string };
  end: { dateTime?: string; date?: string; timeZone?: string };
  location?: string;
  attendees?: Array<{ email: string; displayName?: string }>;
  calendarId?: string; // Which calendar this event came from
}

interface CalendarInfo {
  id: string;
  summary: string;
  description?: string;
  url: string;
}

export class ICloudCalendarService {
  private readonly CALDAV_BASE_URL = 'https://caldav.icloud.com';

  private getAuthHeader(email: string, password: string): string {
    const credentials = Buffer.from(`${email}:${password}`).toString('base64');
    return `Basic ${credentials}`;
  }

  private async caldavRequest(
    url: string,
    method: string,
    email: string,
    password: string,
    body?: string,
    headers: Record<string, string> = {}
  ): Promise<Response> {
    // Build headers - Depth from headers parameter overrides default
    const requestHeaders: Record<string, string> = {
      'Authorization': this.getAuthHeader(email, password),
      'Content-Type': 'application/xml; charset=utf-8',
      'Depth': '1', // Default depth
      ...headers, // Headers parameter can override Depth
    };
    
    const response = await fetch(url, {
      method,
      headers: requestHeaders,
      body,
    });

    // Read response text for error handling
    const responseText = await response.text().catch(() => '');

    if (!response.ok) {
      if (response.status === 401) {
        throw new Error('Invalid iCloud credentials. Please check your email and app-specific password.');
      }
      if (response.status === 403) {
        throw new Error('Access denied. Please check your iCloud account permissions.');
      }
      throw new Error(`CalDAV request failed: ${response.status} ${responseText}`);
    }

    // Return a new Response with the text we already read
    return new Response(responseText, {
      status: response.status,
      statusText: response.statusText,
      headers: response.headers,
    });
  }

  private async discoverPrincipal(email: string, password: string): Promise<string> {
    // Try to discover the principal URL
    const principalUrl = `${this.CALDAV_BASE_URL}/`;
    
    const propfindBody = `<?xml version="1.0" encoding="utf-8"?>
<d:propfind xmlns:d="DAV:" xmlns:cal="urn:ietf:params:xml:ns:caldav">
  <d:prop>
    <d:current-user-principal />
  </d:prop>
</d:propfind>`;

    // For PROPFIND to discover principal, use Depth: 0 instead of Depth: 1
    const response = await this.caldavRequest(principalUrl, 'PROPFIND', email, password, propfindBody, { 'Depth': '0' });
    const text = await response.text();
    
    // Parse XML to find principal URL - match the structure: <current-user-principal><href>...</href></current-user-principal>
    // Try multiple patterns to handle different XML structures
    let principalMatch = text.match(/<current-user-principal[^>]*>\s*<href[^>]*>([^<]+)<\/href>\s*<\/current-user-principal>/i);
    if (!principalMatch) {
      // Fallback: try simpler pattern (handles namespaced href)
      principalMatch = text.match(/<href[^>]*>([^<]+)<\/href>/);
    }
    
    if (principalMatch) {
      let principalPath = principalMatch[1];
      // Ensure it's a full URL
      if (!principalPath.startsWith('http')) {
        principalPath = `${this.CALDAV_BASE_URL}${principalPath}`;
      }
      return principalPath;
    }

    // Fallback: construct principal URL from email
    const userId = email.split('@')[0];
    const fallbackPath = `${this.CALDAV_BASE_URL}/${userId}/`;
    return fallbackPath;
  }

  async listCalendars(
    config: ICloudCalendarConfig
  ): Promise<{ data: Array<{ id: string; summary: string; description?: string; primary?: boolean }> | null; error?: string }> {
    try {
      if (!config.email || !config.appSpecificPassword) {
        return {
          data: null,
          error: 'iCloud email and app-specific password are required.',
        };
      }

      const principalUrl = await this.discoverPrincipal(config.email, config.appSpecificPassword);
      
      // Find calendar home
      const calendarHomeBody = `<?xml version="1.0" encoding="utf-8"?>
<d:propfind xmlns:d="DAV:" xmlns:cal="urn:ietf:params:xml:ns:caldav">
  <d:prop>
    <cal:calendar-home-set />
  </d:prop>
</d:propfind>`;

      // Use Depth: 0 for PROPFIND to get properties of the principal itself
      const homeResponse = await this.caldavRequest(principalUrl, 'PROPFIND', config.email, config.appSpecificPassword, calendarHomeBody, { 'Depth': '0' });
      const homeText = await homeResponse.text();
      
      // Extract calendar home URL - try multiple patterns to handle different XML structures
      // Pattern 1: <cal:calendar-home-set><d:href>...</d:href></cal:calendar-home-set>
      let calendarHomeMatch = homeText.match(/<cal:calendar-home-set[^>]*>\s*<d:href[^>]*>([^<]+)<\/d:href>\s*<\/cal:calendar-home-set>/i);
      if (!calendarHomeMatch) {
        // Pattern 2: <calendar-home-set><href>...</href></calendar-home-set> (no namespace prefix)
        calendarHomeMatch = homeText.match(/<calendar-home-set[^>]*>\s*<href[^>]*>([^<]+)<\/href>\s*<\/calendar-home-set>/i);
      }
      if (!calendarHomeMatch) {
        // Pattern 3: Just look for href inside calendar-home-set element
        calendarHomeMatch = homeText.match(/<calendar-home-set[^>]*>[\s\S]*?<href[^>]*>([^<]+)<\/href>/i);
      }
      
      let calendarHomeUrl = calendarHomeMatch?.[1];
      
      if (!calendarHomeUrl) {
        // Fallback: try common pattern
        const userId = config.email.split('@')[0];
        calendarHomeUrl = `${this.CALDAV_BASE_URL}/${userId}/calendars/`;
      } else if (!calendarHomeUrl.startsWith('http')) {
        calendarHomeUrl = `${this.CALDAV_BASE_URL}${calendarHomeUrl}`;
      }

      // List calendars - use Depth: 1 to get children (calendars) of the calendar home
      const listCalendarsBody = `<?xml version="1.0" encoding="utf-8"?>
<d:propfind xmlns:d="DAV:" xmlns:cal="urn:ietf:params:xml:ns:caldav" xmlns:cs="http://calendarserver.org/ns/">
  <d:prop>
    <d:displayname />
    <d:resourcetype />
    <cal:calendar-description />
  </d:prop>
  </d:propfind>`;

      const calendarsResponse = await this.caldavRequest(
        calendarHomeUrl,
        'PROPFIND',
        config.email,
        config.appSpecificPassword,
        listCalendarsBody,
        { 'Depth': '1' }
      );
      
      const calendarsText = await calendarsResponse.text();
      const calendars: Array<{ id: string; summary: string; description?: string; primary?: boolean }> = [];

      // Parse calendar list from XML - try multiple patterns
      // Pattern 1: <d:response>...</d:response> (with namespace prefix)
      let calendarMatches = Array.from(calendarsText.matchAll(/<d:response[^>]*>([\s\S]*?)<\/d:response>/g));
      if (calendarMatches.length === 0) {
        // Pattern 2: <response>...</response> (without namespace prefix)
        calendarMatches = Array.from(calendarsText.matchAll(/<response[^>]*>([\s\S]*?)<\/response>/g));
      }
      
      for (const match of calendarMatches) {
        const responseXml = match[1];
        // Skip the calendar home itself (it's not a calendar)
        if (responseXml.includes('calendar-home-set') || responseXml.match(/<d:href>[^<]*\/calendars\/<\/d:href>/) || responseXml.match(/<href[^>]*>[^<]*\/calendars\/<\/href>/)) {
          continue;
        }
        
        // Try multiple patterns for href and displayname
        let hrefMatch = responseXml.match(/<d:href[^>]*>([^<]+)<\/d:href>/);
        if (!hrefMatch) {
          hrefMatch = responseXml.match(/<href[^>]*>([^<]+)<\/href>/);
        }
        
        let nameMatch = responseXml.match(/<d:displayname[^>]*>([^<]+)<\/d:displayname>/);
        if (!nameMatch) {
          nameMatch = responseXml.match(/<displayname[^>]*>([^<]+)<\/displayname>/);
        }
        
        const descMatch = responseXml.match(/<cal:calendar-description[^>]*>([^<]*)<\/cal:calendar-description>/) || 
                          responseXml.match(/<calendar-description[^>]*>([^<]*)<\/calendar-description>/);
        
        if (hrefMatch && nameMatch) {
          const href = hrefMatch[1];
          const calendarId = href.split('/').filter(Boolean).pop() || href;
          calendars.push({
            id: calendarId,
            summary: nameMatch[1],
            description: descMatch?.[1] || undefined,
            primary: false, // iCloud doesn't have a primary flag like Google
          });
        }
      }

      return {
        data: calendars,
      };
    } catch (error) {
      if (error instanceof Error) {
        if (error.message.includes('credentials') || error.message.includes('401')) {
          return {
            data: null,
            error: 'iCloud authentication failed. Please check your email and app-specific password.',
          };
        }
        return {
          data: null,
          error: error.message,
        };
      }
      return {
        data: null,
        error: 'Failed to list iCloud calendars',
      };
    }
  }

  async getEvents(
    config: ICloudCalendarConfig,
    timeMin?: string,
    timeMax?: string
  ): Promise<{ data: ICloudCalendarEvent[] | null; error?: string }> {
    try {
      if (!config.email || !config.appSpecificPassword) {
        return {
          data: null,
          error: 'iCloud email and app-specific password are required.',
        };
      }

      const principalUrl = await this.discoverPrincipal(config.email, config.appSpecificPassword);
      
      // Find calendar home
      const calendarHomeBody = `<?xml version="1.0" encoding="utf-8"?>
<d:propfind xmlns:d="DAV:" xmlns:cal="urn:ietf:params:xml:ns:caldav">
  <d:prop>
    <cal:calendar-home-set />
  </d:prop>
</d:propfind>`;

      // Use Depth: 0 for PROPFIND to get properties of the principal itself
      const homeResponse = await this.caldavRequest(principalUrl, 'PROPFIND', config.email, config.appSpecificPassword, calendarHomeBody, { 'Depth': '0' });
      const homeText = await homeResponse.text();
      
      // Extract calendar home URL - try multiple patterns to handle different XML structures
      // Pattern 1: <cal:calendar-home-set><d:href>...</d:href></cal:calendar-home-set>
      let calendarHomeMatch = homeText.match(/<cal:calendar-home-set[^>]*>\s*<d:href[^>]*>([^<]+)<\/d:href>\s*<\/cal:calendar-home-set>/i);
      if (!calendarHomeMatch) {
        // Pattern 2: <calendar-home-set><href>...</href></calendar-home-set> (no namespace prefix)
        calendarHomeMatch = homeText.match(/<calendar-home-set[^>]*>\s*<href[^>]*>([^<]+)<\/href>\s*<\/calendar-home-set>/i);
      }
      if (!calendarHomeMatch) {
        // Pattern 3: Just look for href inside calendar-home-set element
        calendarHomeMatch = homeText.match(/<calendar-home-set[^>]*>[\s\S]*?<href[^>]*>([^<]+)<\/href>/i);
      }
      
      let calendarHomeUrl = calendarHomeMatch?.[1];
      
      if (!calendarHomeUrl) {
        const userId = config.email.split('@')[0];
        calendarHomeUrl = `${this.CALDAV_BASE_URL}/${userId}/calendars/`;
      } else if (!calendarHomeUrl.startsWith('http')) {
        calendarHomeUrl = `${this.CALDAV_BASE_URL}${calendarHomeUrl}`;
      }

      // Default to next 12 months from today if no time range specified
      const now = new Date();
      const startOfRange = new Date(now);
      startOfRange.setHours(0, 0, 0, 0);
      
      const endOfRange = new Date(now);
      endOfRange.setMonth(endOfRange.getMonth() + 12);
      endOfRange.setHours(23, 59, 59, 999);

      const timeMinStr = timeMin || startOfRange.toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';
      const timeMaxStr = timeMax || endOfRange.toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';

      // Get calendar IDs to query
      const calendarIds = config.calendarIds || [];
      
      // #region agent log
      fetch('http://127.0.0.1:7243/ingest/002b75fd-daf8-4504-98ae-f508ca729efa',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'icloudCalendarService.ts:315',message:'getEvents - calendar selection',data:{calendarIdsCount:calendarIds.length,calendarIds,calendarHomeUrl,timeMin:timeMinStr,timeMax:timeMaxStr},timestamp:Date.now(),sessionId:'debug-session',runId:'run21',hypothesisId:'DP'})}).catch(()=>{});
      // #endregion
      
      // If no specific calendars, get all calendars
      let calendarsToQuery: Array<{ id: string; url: string }> = [];
      
      if (calendarIds.length === 0) {
        const calendarsResult = await this.listCalendars(config);
        // #region agent log
        fetch('http://127.0.0.1:7243/ingest/002b75fd-daf8-4504-98ae-f508ca729efa',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'icloudCalendarService.ts:321',message:'listCalendars result',data:{hasData:!!calendarsResult.data,calendarsCount:calendarsResult.data?.length || 0,error:calendarsResult.error},timestamp:Date.now(),sessionId:'debug-session',runId:'run21',hypothesisId:'DQ'})}).catch(()=>{});
        // #endregion
        if (calendarsResult.data) {
          calendarsToQuery = calendarsResult.data.map(cal => ({
            id: cal.id,
            url: `${calendarHomeUrl}${cal.id}/`,
          }));
        }
      } else {
        calendarsToQuery = calendarIds.map(id => ({
          id,
          url: `${calendarHomeUrl}${id}/`,
        }));
      }
      
      // #region agent log
      fetch('http://127.0.0.1:7243/ingest/002b75fd-daf8-4504-98ae-f508ca729efa',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'icloudCalendarService.ts:333',message:'calendarsToQuery prepared',data:{calendarsCount:calendarsToQuery.length,calendars:calendarsToQuery.map(c => ({id:c.id,url:c.url}))},timestamp:Date.now(),sessionId:'debug-session',runId:'run21',hypothesisId:'DR'})}).catch(()=>{});
      // #endregion

      // Fetch events from all calendars
      const allEventsPromises = calendarsToQuery.map(async ({ id, url }) => {
        try {
          const reportBody = `<?xml version="1.0" encoding="utf-8"?>
<c:calendar-query xmlns:d="DAV:" xmlns:c="urn:ietf:params:xml:ns:caldav">
  <d:prop>
    <d:getetag />
    <c:calendar-data />
  </d:prop>
  <c:filter>
    <c:comp-filter name="VCALENDAR">
      <c:comp-filter name="VEVENT">
        <c:time-range start="${timeMinStr}" end="${timeMaxStr}" />
      </c:comp-filter>
    </c:comp-filter>
  </c:filter>
</c:calendar-query>`;

          // #region agent log
          fetch('http://127.0.0.1:7243/ingest/002b75fd-daf8-4504-98ae-f508ca729efa',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'icloudCalendarService.ts:362',message:'Calling CalDAV REPORT',data:{calendarId:id,calendarUrl:url,timeMin:timeMinStr,timeMax:timeMaxStr},timestamp:Date.now(),sessionId:'debug-session',runId:'run21',hypothesisId:'DS'})}).catch(()=>{});
          // #endregion
          const response = await this.caldavRequest(url, 'REPORT', config.email!, config.appSpecificPassword!, reportBody);
          const text = await response.text();
          
          // #region agent log
          fetch('http://127.0.0.1:7243/ingest/002b75fd-daf8-4504-98ae-f508ca729efa',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'icloudCalendarService.ts:366',message:'CalDAV REPORT response',data:{calendarId:id,status:response.status,statusText:response.statusText,responseTextLength:text.length,hasCalendarData:text.includes('calendar-data'),responseTextPreview:text.substring(0,500)},timestamp:Date.now(),sessionId:'debug-session',runId:'run21',hypothesisId:'DT'})}).catch(()=>{});
          // #endregion

          // Parse ICS data from XML response
          // Try multiple patterns: with namespace prefix (c:calendar-data) and without (calendar-data with xmlns)
          let icsMatches = Array.from(text.matchAll(/<c:calendar-data[^>]*>([\s\S]*?)<\/c:calendar-data>/g));
          if (icsMatches.length === 0) {
            // Try without namespace prefix (iCloud sometimes returns this format)
            icsMatches = Array.from(text.matchAll(/<calendar-data[^>]*>([\s\S]*?)<\/calendar-data>/g));
          }
          // #region agent log
          fetch('http://127.0.0.1:7243/ingest/002b75fd-daf8-4504-98ae-f508ca729efa',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'icloudCalendarService.ts:370',message:'ICS matches found',data:{calendarId:id,icsMatchesCount:icsMatches.length},timestamp:Date.now(),sessionId:'debug-session',runId:'run21',hypothesisId:'DU'})}).catch(()=>{});
          // #endregion
          const events: ICloudCalendarEvent[] = [];

          for (const match of icsMatches) {
            let icsData = match[1].replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
            
            // Remove CDATA wrapper if present (iCloud returns ICS data wrapped in <![CDATA[...]]>)
            icsData = icsData.replace(/^\s*<!\[CDATA\[/, '').replace(/\]\]>\s*$/, '');
            
            // Trim whitespace and check if data is valid
            icsData = icsData.trim();
            // #region agent log
            fetch('http://127.0.0.1:7243/ingest/002b75fd-daf8-4504-98ae-f508ca729efa',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'icloudCalendarService.ts:388',message:'ICS data extracted and cleaned',data:{calendarId:id,icsDataLength:icsData.length,icsDataPreview:icsData.substring(0,200),hasCDATA:match[1].includes('CDATA')},timestamp:Date.now(),sessionId:'debug-session',runId:'run21',hypothesisId:'DX'})}).catch(()=>{});
            // #endregion
            
            if (!icsData || icsData.length === 0) {
              // #region agent log
              fetch('http://127.0.0.1:7243/ingest/002b75fd-daf8-4504-98ae-f508ca729efa',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'icloudCalendarService.ts:393',message:'Empty ICS data after extraction',data:{calendarId:id},timestamp:Date.now(),sessionId:'debug-session',runId:'run21',hypothesisId:'DZ'})}).catch(()=>{});
              // #endregion
              continue;
            }
            
            try {
              const jcalData = ICAL.parse(icsData);
              // #region agent log
              fetch('http://127.0.0.1:7243/ingest/002b75fd-daf8-4504-98ae-f508ca729efa',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'icloudCalendarService.ts:395',message:'ICAL.parse result',data:{calendarId:id,jcalDataType:typeof jcalData,isArray:Array.isArray(jcalData),jcalDataLength:Array.isArray(jcalData)?jcalData.length:undefined,jcalDataIsNull:jcalData===null,jcalDataIsUndefined:jcalData===undefined,jcalDataPreview:jcalData?JSON.stringify(jcalData).substring(0,200):'null/undefined'},timestamp:Date.now(),sessionId:'debug-session',runId:'run21',hypothesisId:'DY'})}).catch(()=>{});
              // #endregion
              
              if (!jcalData || !Array.isArray(jcalData)) {
                // #region agent log
                fetch('http://127.0.0.1:7243/ingest/002b75fd-daf8-4504-98ae-f508ca729efa',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'icloudCalendarService.ts:400',message:'Invalid jcalData format',data:{calendarId:id,jcalDataType:typeof jcalData,isArray:Array.isArray(jcalData)},timestamp:Date.now(),sessionId:'debug-session',runId:'run21',hypothesisId:'EA'})}).catch(()=>{});
                // #endregion
                continue;
              }
              
              const comp = new ICAL.Component(jcalData);
              const vevents = comp.getAllSubcomponents('vevent');

              for (const vevent of vevents) {
                const event = new ICAL.Event(vevent);
                const uid = vevent.getFirstPropertyValue('uid') || '';
                const summary = event.summary || 'No title';
                const description = event.description || undefined;
                const location = event.location || undefined;

                const startDate = event.startDate;
                const endDate = event.endDate;

                const isAllDay = !startDate.isDate && startDate.hour === 0 && startDate.minute === 0 && 
                                 (!endDate.isDate && endDate.hour === 0 && endDate.minute === 0);

                const start: { dateTime?: string; date?: string; timeZone?: string } = {};
                const end: { dateTime?: string; date?: string; timeZone?: string } = {};

                if (isAllDay || startDate.isDate) {
                  start.date = startDate.toICALString().substring(0, 8);
                  end.date = endDate.toICALString().substring(0, 8);
                } else {
                  start.dateTime = startDate.toJSDate().toISOString();
                  end.dateTime = endDate.toJSDate().toISOString();
                  start.timeZone = startDate.timezone?.tzid || 'UTC';
                  end.timeZone = endDate.timezone?.tzid || 'UTC';
                }

                const attendees: Array<{ email: string; displayName?: string }> = [];
                const attendeeProps = vevent.getAllProperties('attendee');
                for (const attendeeProp of attendeeProps) {
                  const attendeeValue = attendeeProp.getFirstValue();
                  if (attendeeValue) {
                    const emailMatch = attendeeValue.match(/mailto:([^?]+)/);
                    const nameParam = attendeeProp.getParameter('cn');
                    if (emailMatch) {
                      attendees.push({
                        email: emailMatch[1],
                        displayName: nameParam || undefined,
                      });
                    }
                  }
                }

                events.push({
                  id: uid,
                  summary,
                  description,
                  start,
                  end,
                  location,
                  attendees: attendees.length > 0 ? attendees : undefined,
                  calendarId: id,
                });
              }
            } catch (parseError) {
              console.error(`Failed to parse ICS data for calendar ${id}:`, parseError);
              // #region agent log
              fetch('http://127.0.0.1:7243/ingest/002b75fd-daf8-4504-98ae-f508ca729efa',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'icloudCalendarService.ts:441',message:'ICS parse error',data:{calendarId:id,errorMessage:parseError instanceof Error ? parseError.message : String(parseError)},timestamp:Date.now(),sessionId:'debug-session',runId:'run21',hypothesisId:'DV'})}).catch(()=>{});
              // #endregion
            }
          }
          
          // #region agent log
          fetch('http://127.0.0.1:7243/ingest/002b75fd-daf8-4504-98ae-f508ca729efa',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'icloudCalendarService.ts:448',message:'Calendar events parsed',data:{calendarId:id,eventsCount:events.length},timestamp:Date.now(),sessionId:'debug-session',runId:'run21',hypothesisId:'DW'})}).catch(()=>{});
          // #endregion

          return events;
        } catch (error) {
          console.error(`Failed to fetch events from calendar ${id}:`, error);
          // #region agent log
          fetch('http://127.0.0.1:7243/ingest/002b75fd-daf8-4504-98ae-f508ca729efa',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'icloudCalendarService.ts:453',message:'Calendar fetch error',data:{calendarId:id,errorMessage:error instanceof Error ? error.message : String(error)},timestamp:Date.now(),sessionId:'debug-session',runId:'run21',hypothesisId:'DX'})}).catch(()=>{});
          // #endregion
          return [];
        }
      });

      const allEventsArrays = await Promise.all(allEventsPromises);
      const allEvents = allEventsArrays.flat();
      
      // Log events by calendar
      const eventsByCalendar = allEvents.reduce((acc, event) => {
        const calendarId = event.calendarId || 'unknown';
        if (!acc[calendarId]) {
          acc[calendarId] = [];
        }
        acc[calendarId].push(event);
        return acc;
      }, {} as Record<string, typeof allEvents>);
      
      console.log('📅 iCloud Service: Events by Calendar:', Object.keys(eventsByCalendar).map(calId => ({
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
      fetch('http://127.0.0.1:7243/ingest/002b75fd-daf8-4504-98ae-f508ca729efa',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'icloudCalendarService.ts:463',message:'All events collected',data:{totalEvents:allEvents.length,calendarsQueried:calendarsToQuery.length,eventsPerCalendar:Object.keys(eventsByCalendar).map(calId => ({calendarId:calId,eventCount:eventsByCalendar[calId].length})),calendarIds:calendarsToQuery.map(c => c.id)},timestamp:Date.now(),sessionId:'debug-session',runId:'run21',hypothesisId:'DY'})}).catch(()=>{});
      // #endregion

      // Sort events by start time
      allEvents.sort((a, b) => {
        const aStart = a.start.dateTime || a.start.date || '';
        const bStart = b.start.dateTime || b.start.date || '';
        return aStart.localeCompare(bStart);
      });

      return {
        data: allEvents,
      };
    } catch (error) {
      if (error instanceof Error) {
        if (error.message.includes('credentials') || error.message.includes('401')) {
          return {
            data: null,
            error: 'iCloud authentication failed. Please check your email and app-specific password.',
          };
        }
        return {
          data: null,
          error: error.message,
        };
      }
      return {
        data: null,
        error: 'Failed to fetch iCloud Calendar events',
      };
    }
  }

  async createEvent(
    config: ICloudCalendarConfig,
    eventData: {
      summary: string;
      description?: string;
      start: { dateTime?: string; date?: string; timeZone?: string };
      end: { dateTime?: string; date?: string; timeZone?: string };
      location?: string;
      attendees?: Array<{ email: string }>;
    },
    calendarId?: string
  ): Promise<{ data: ICloudCalendarEvent | null; error?: string }> {
    try {
      if (!config.email || !config.appSpecificPassword) {
        return {
          data: null,
          error: 'iCloud email and app-specific password are required.',
        };
      }

      const principalUrl = await this.discoverPrincipal(config.email, config.appSpecificPassword);
      
      // Find calendar home
      const calendarHomeBody = `<?xml version="1.0" encoding="utf-8"?>
<d:propfind xmlns:d="DAV:" xmlns:cal="urn:ietf:params:xml:ns:caldav">
  <d:prop>
    <cal:calendar-home-set />
  </d:prop>
</d:propfind>`;

      const homeResponse = await this.caldavRequest(principalUrl, 'PROPFIND', config.email, config.appSpecificPassword, calendarHomeBody);
      const homeText = await homeResponse.text();
      
      const calendarHomeMatch = homeText.match(/<cal:calendar-home-set><d:href>([^<]+)<\/d:href><\/cal:calendar-home-set>/);
      let calendarHomeUrl = calendarHomeMatch?.[1];
      
      if (!calendarHomeUrl) {
        const userId = config.email.split('@')[0];
        calendarHomeUrl = `${this.CALDAV_BASE_URL}/${userId}/calendars/`;
      } else if (!calendarHomeUrl.startsWith('http')) {
        calendarHomeUrl = `${this.CALDAV_BASE_URL}${calendarHomeUrl}`;
      }

      const targetCalendarId = calendarId || config.calendarIds?.[0] || 'calendar';
      const eventUrl = `${calendarHomeUrl}${targetCalendarId}/${Date.now()}.ics`;

      // Create ICS content
      const uid = `event-${Date.now()}-${Math.random().toString(36).substring(7)}@icloud`;
      const now = new Date();
      const nowStr = now.toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';

      let dtstart = '';
      let dtend = '';
      
      if (eventData.start.date) {
        dtstart = `DTSTART;VALUE=DATE:${eventData.start.date.replace(/-/g, '')}`;
        dtend = `DTEND;VALUE=DATE:${eventData.end?.date?.replace(/-/g, '') || eventData.start.date.replace(/-/g, '')}`;
      } else if (eventData.start.dateTime) {
        const startDt = new Date(eventData.start.dateTime);
        const endDt = eventData.end?.dateTime ? new Date(eventData.end.dateTime) : new Date(startDt.getTime() + 3600000);
        dtstart = `DTSTART${eventData.start.timeZone ? `;TZID=${eventData.start.timeZone}` : ''}:${startDt.toISOString().replace(/[-:]/g, '').split('.')[0]}Z`;
        dtend = `DTEND${eventData.end?.timeZone ? `;TZID=${eventData.end.timeZone}` : ''}:${endDt.toISOString().replace(/[-:]/g, '').split('.')[0]}Z`;
      } else {
        return {
          data: null,
          error: 'Event start time is required',
        };
      }

      const summary = eventData.summary.replace(/[;,\\]/g, '\\$&');
      const description = eventData.description?.replace(/[;,\\]/g, '\\$&') || '';
      const location = eventData.location?.replace(/[;,\\]/g, '\\$&') || '';
      
      const attendees = eventData.attendees?.map(a => `ATTENDEE;CN=${a.email}:mailto:${a.email}`).join('\n') || '';

      const icsContent = `BEGIN:VCALENDAR
VERSION:2.0
PRODID:-//iCloud Calendar//EN
CALSCALE:GREGORIAN
BEGIN:VEVENT
UID:${uid}
${dtstart}
${dtend}
DTSTAMP:${nowStr}
SUMMARY:${summary}
${description ? `DESCRIPTION:${description}` : ''}
${location ? `LOCATION:${location}` : ''}
${attendees}
END:VEVENT
END:VCALENDAR`;

      await this.caldavRequest(eventUrl, 'PUT', config.email, config.appSpecificPassword, icsContent, {
        'Content-Type': 'text/calendar; charset=utf-8',
      });

      // Return created event
      const createdEvent: ICloudCalendarEvent = {
        id: uid,
        summary: eventData.summary,
        description: eventData.description,
        start: eventData.start,
        end: eventData.end || eventData.start,
        location: eventData.location,
        attendees: eventData.attendees?.map(a => ({ email: a.email })),
        calendarId: targetCalendarId,
      };

      return {
        data: createdEvent,
      };
    } catch (error) {
      if (error instanceof Error) {
        if (error.message.includes('credentials') || error.message.includes('401')) {
          return {
            data: null,
            error: 'iCloud authentication failed. Please check your email and app-specific password.',
          };
        }
        return {
          data: null,
          error: error.message,
        };
      }
      return {
        data: null,
        error: 'Failed to create iCloud Calendar event',
      };
    }
  }

  async updateEvent(
    config: ICloudCalendarConfig,
    eventId: string,
    eventData: {
      summary?: string;
      description?: string;
      start?: { dateTime?: string; date?: string; timeZone?: string };
      end?: { dateTime?: string; date?: string; timeZone?: string };
      location?: string;
      attendees?: Array<{ email: string }>;
    },
    calendarId?: string
  ): Promise<{ data: ICloudCalendarEvent | null; error?: string }> {
    // For CalDAV, update is similar to create but we need to fetch the existing event first
    // This is a simplified implementation - in production, you'd want to fetch the existing event
    // and merge changes properly
    return {
      data: null,
      error: 'Update event not yet fully implemented for iCloud Calendar',
    };
  }

  async deleteEvent(
    config: ICloudCalendarConfig,
    eventId: string,
    calendarId?: string
  ): Promise<{ data: boolean | null; error?: string }> {
    try {
      if (!config.email || !config.appSpecificPassword) {
        return {
          data: null,
          error: 'iCloud email and app-specific password are required.',
        };
      }

      // For CalDAV delete, we need to find the event URL first
      // This is a simplified implementation
      return {
        data: null,
        error: 'Delete event not yet fully implemented for iCloud Calendar',
      };
    } catch (error) {
      if (error instanceof Error) {
        return {
          data: null,
          error: error.message,
        };
      }
      return {
        data: null,
        error: 'Failed to delete iCloud Calendar event',
      };
    }
  }

  async validateCredentials(email: string, password: string): Promise<{ valid: boolean; error?: string }> {
    try {
      await this.discoverPrincipal(email, password);
      return { valid: true };
    } catch (error) {
      if (error instanceof Error) {
        return {
          valid: false,
          error: error.message,
        };
      }
      return {
        valid: false,
        error: 'Failed to validate iCloud credentials',
      };
    }
  }
}

export const icloudCalendarService = new ICloudCalendarService();


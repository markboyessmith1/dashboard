import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import type { FormEvent } from 'react';
import { Widget } from './Widget';
import { useWidgetData } from '@/hooks/useWidgetData';
import { useDrawer } from '@/context/DrawerContext';
import { widgetApi } from '@/lib/api';
import type { Widget as WidgetType, CalendarAccount } from '@/lib/api';
import { Calendar, Clock, MapPin, Plus, Edit2, Trash2, X, Save, Settings, Check, UserPlus, Trash, ChevronDown, ChevronRight } from 'lucide-react';
import type { WidgetAction } from './Widget';
import { SearchFilter } from './SearchFilter';

interface GoogleCalendarEvent {
  id: string;
  summary: string;
  description?: string;
  start: { dateTime?: string; date?: string; timeZone?: string };
  end: { dateTime?: string; date?: string; timeZone?: string };
  location?: string;
  attendees?: Array<{ email: string; displayName?: string }>;
  calendarId?: string;
}

export function GoogleCalendarWidget({ widget }: { widget: WidgetType }) {
  const { data, loading, error, refetch } = useWidgetData<GoogleCalendarEvent[]>({
    widgetId: widget.id,
    refreshInterval: widget.refreshInterval || 300, // Default 5 minutes
  });

  const { openDrawer, closeDrawer } = useDrawer();
  const [deletingEventId, setDeletingEventId] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [availableCalendars, setAvailableCalendars] = useState<Array<{ id: string; summary: string; description?: string; primary?: boolean }>>([]);
  const [loadingCalendars, setLoadingCalendars] = useState(false);
  const [accounts, setAccounts] = useState<CalendarAccount[]>([]);
  const [loadingAccounts, setLoadingAccounts] = useState(false);
  const [showAddAccount, setShowAddAccount] = useState(false);
  const [accountType, setAccountType] = useState<'google' | 'icloud'>('google');
  const [isCalendarSettingsOpen, setIsCalendarSettingsOpen] = useState(false);
  const [accountCalendars, setAccountCalendars] = useState<Record<string, Array<{ id: string; summary: string; description?: string; primary?: boolean }>>>({});
  const [loadingAccountCalendars, setLoadingAccountCalendars] = useState<Record<string, boolean>>({});
  const [expandedAccounts, setExpandedAccounts] = useState<Set<string>>(new Set());
  const [addingCalendarEmail, setAddingCalendarEmail] = useState('');
  const [isAddingCalendar, setIsAddingCalendar] = useState(false);
  const [emptyStateAccountType, setEmptyStateAccountType] = useState<'google' | 'icloud'>('google');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedIndex, setSelectedIndex] = useState<number>(-1);
  const listContainerRef = useRef<HTMLDivElement>(null);
  const itemRefs = useRef<(HTMLDivElement | null)[]>([]);

  // Check if OAuth is needed - check both legacy config and accounts array
  const hasLegacyAuth = !!widget.dataSource.config?.accessToken;
  const hasAccountsArray = widget.dataSource.config?.accounts && Array.isArray(widget.dataSource.config.accounts) && widget.dataSource.config.accounts.length > 0;
  const hasAccounts = accounts.length > 0 || hasAccountsArray;
  const needsAuth = !hasLegacyAuth && !hasAccounts && !loadingAccounts;
  const authError = error?.message?.toLowerCase().includes('authentication') || 
                    error?.message?.toLowerCase().includes('connect');

  // Log data changes for debugging (reduced verbosity)
  useEffect(() => {
    if (data !== null && data !== undefined) {
      // Only log summary, not full event details
      const eventsByCalendar = data.reduce((acc, event) => {
        const calendarId = event.calendarId || 'unknown';
        if (!acc[calendarId]) {
          acc[calendarId] = [];
        }
        acc[calendarId].push(event);
        return acc;
      }, {} as Record<string, GoogleCalendarEvent[]>);
      
      // #region agent log
      fetch('http://127.0.0.1:7243/ingest/002b75fd-daf8-4504-98ae-f508ca729efa',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'GoogleCalendarWidget.tsx:52',message:'Widget data updated',data:{widgetId:widget.id,eventsCount:data.length,hasData:data.length > 0,loading,hasError:!!error,calendarIds:Object.keys(eventsByCalendar),eventsPerCalendar:Object.keys(eventsByCalendar).map(calId => ({calendarId:calId,eventCount:eventsByCalendar[calId].length}))},timestamp:Date.now(),sessionId:'debug-session',runId:'run18',hypothesisId:'DH'})}).catch(()=>{});
      // #endregion
    }
  }, [data, loading, error, widget.id]);

  // Load accounts function - memoized to avoid dependency issues
  const loadAccounts = useCallback(async (): Promise<CalendarAccount[]> => {
    setLoadingAccounts(true);
    try {
      const response = await widgetApi.listAccounts(widget.id);
      setAccounts(response.data);
      return response.data;
    } catch (err) {
      console.error('Failed to load accounts:', err);
      return [];
    } finally {
      setLoadingAccounts(false);
    }
  }, [widget.id]);

  // Load accounts on mount
  useEffect(() => {
    loadAccounts();
  }, [loadAccounts]);

  // Load account calendars function - memoized to avoid dependency issues
  const loadAccountCalendars = useCallback(async (accountId: string) => {
    setLoadingAccountCalendars(prev => ({ ...prev, [accountId]: true }));
    try {
      // Use the unified endpoint that works for both Google and iCloud
      const response = await widgetApi.listICloudCalendars(widget.id, accountId);
      setAccountCalendars(prev => ({ ...prev, [accountId]: response.data }));
    } catch (err) {
      console.error(`Failed to load calendars for account ${accountId}:`, err);
      setAccountCalendars(prev => ({ ...prev, [accountId]: [] }));
    } finally {
      setLoadingAccountCalendars(prev => ({ ...prev, [accountId]: false }));
    }
  }, [widget.id]);

  useEffect(() => {
    // Check for OAuth callback success/error in URL params
    const params = new URLSearchParams(window.location.search);
    const googleAuthStatus = params.get('googleCalendarAuth');
    const icloudAuthStatus = params.get('icloudCalendarAuth');
    const widgetId = params.get('widgetId');
    
    if (googleAuthStatus === 'success' && widgetId === widget.id) {
      // Clear URL params and refetch
      window.history.replaceState({}, '', window.location.pathname);
      // Reload accounts and refetch data
      loadAccounts().then(async (accounts) => {
        // Find the newly added Google account and load its calendars
        const googleAccounts = accounts.filter(acc => acc.type === 'google');
        if (googleAccounts.length > 0) {
          const latestAccount = googleAccounts[googleAccounts.length - 1];
          if (latestAccount.id) {
            await loadAccountCalendars(latestAccount.id);
            setExpandedAccounts(prev => new Set([...prev, latestAccount.id!]));
          }
        }
        await refetch();
      });
    }
    
    if (icloudAuthStatus === 'success' && widgetId === widget.id) {
      // Clear URL params and refetch
      window.history.replaceState({}, '', window.location.pathname);
      // Reload accounts and refetch data
      loadAccounts().then(async (accounts) => {
        // Find the newly added iCloud account and load its calendars
        const icloudAccounts = accounts.filter(acc => acc.type === 'icloud');
        if (icloudAccounts.length > 0) {
          const latestAccount = icloudAccounts[icloudAccounts.length - 1];
          if (latestAccount.id) {
            await loadAccountCalendars(latestAccount.id);
            setExpandedAccounts(prev => new Set([...prev, latestAccount.id!]));
          }
        }
        await refetch();
      });
    }
    
    if (icloudAuthStatus === 'error' && widgetId === widget.id) {
      // Clear URL params
      window.history.replaceState({}, '', window.location.pathname);
      const errorParam = params.get('error');
      if (errorParam) {
        alert(`Failed to connect iCloud account: ${decodeURIComponent(errorParam)}`);
      }
    }
  }, [widget.id, loadAccounts, loadAccountCalendars, refetch]);

  // ALL HOOKS MUST BE CALLED BEFORE ANY EARLY RETURNS TO MAINTAIN HOOKS ORDER
  // Filter events by search query - must be called before early return
  const filteredEvents = useMemo(() => {
    if (!data) return [];
    
    if (!searchQuery.trim()) {
      return data;
    }
    
    const query = searchQuery.toLowerCase().trim();
    return data.filter(event => 
      event.summary?.toLowerCase().includes(query) ||
      event.description?.toLowerCase().includes(query) ||
      event.location?.toLowerCase().includes(query)
    );
  }, [data, searchQuery]);

  // Group events by month - memoized and defined before useEffect that uses it
  const groupEventsByMonth = useCallback((events: GoogleCalendarEvent[]): Map<string, GoogleCalendarEvent[]> => {
    const now = new Date();
    now.setHours(0, 0, 0, 0);
    
    // #region agent log
    fetch('http://127.0.0.1:7243/ingest/002b75fd-daf8-4504-98ae-f508ca729efa',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'GoogleCalendarWidget.tsx:174',message:'groupEventsByMonth entry',data:{totalEvents:events.length,nowDate:now.toISOString()},timestamp:Date.now(),sessionId:'debug-session',runId:'run19',hypothesisId:'DI'})}).catch(()=>{});
    // #endregion
    
    // Filter out past events and group by month
    const grouped = new Map<string, GoogleCalendarEvent[]>();
    let filteredOutCount = 0;
    let processedCount = 0;
    const filteredEvents: Array<{ event: GoogleCalendarEvent; reason: string }> = [];
    const processedEvents: Array<{ event: GoogleCalendarEvent; eventDate: string; monthKey: string }> = [];
    
    events.forEach(event => {
      let eventDate: Date | null = null;
      
      if (event.start.dateTime) {
        eventDate = new Date(event.start.dateTime);
      } else if (event.start.date) {
        // Handle YYYYMMDD format (from iCloud) or YYYY-MM-DD format (from Google)
        const dateStr = event.start.date;
        if (dateStr.length === 8 && /^\d{8}$/.test(dateStr)) {
          // YYYYMMDD format - convert to YYYY-MM-DD
          const year = dateStr.substring(0, 4);
          const month = dateStr.substring(4, 6);
          const day = dateStr.substring(6, 8);
          eventDate = new Date(`${year}-${month}-${day}`);
        } else {
          // YYYY-MM-DD format or other valid date string
          eventDate = new Date(dateStr);
        }
      }
      
      // Validate date is valid
      if (eventDate && isNaN(eventDate.getTime())) {
        filteredEvents.push({
          event,
          reason: `Invalid date: ${event.start.date || event.start.dateTime || 'no date'}`
        });
        // #region agent log
        fetch('http://127.0.0.1:7243/ingest/002b75fd-daf8-4504-98ae-f508ca729efa',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'GoogleCalendarWidget.tsx:200',message:'Invalid date parsed',data:{eventId:event.id,startDate:event.start.date,startDateTime:event.start.dateTime},timestamp:Date.now(),sessionId:'debug-session',runId:'run19',hypothesisId:'EB'})}).catch(()=>{});
        // #endregion
        filteredOutCount++;
        return;
      }
      
      // #region agent log
      const isValidDate = eventDate !== null && !isNaN(eventDate.getTime());
      fetch('http://127.0.0.1:7243/ingest/002b75fd-daf8-4504-98ae-f508ca729efa',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'GoogleCalendarWidget.tsx:209',message:'Processing event',data:{eventId:event.id,hasDateTime:!!event.start.dateTime,hasDate:!!event.start.date,eventDateStr:isValidDate && eventDate ? eventDate.toISOString() : 'invalid',eventDateTimestamp:isValidDate && eventDate ? eventDate.getTime() : null,nowTimestamp:now.getTime(),isBeforeNow:isValidDate && eventDate ? eventDate < now : null},timestamp:Date.now(),sessionId:'debug-session',runId:'run19',hypothesisId:'DJ'})}).catch(()=>{});
      // #endregion
      
      // Skip events before today
      if (!eventDate || eventDate < now) {
        const eventDateStr = isValidDate && eventDate ? eventDate.toISOString() : 'invalid';
        filteredEvents.push({
          event,
          reason: `Past event: ${eventDateStr} (now: ${now.toISOString()})`
        });
        filteredOutCount++;
        return;
      }
      
      processedCount++;
      // Create month key (YYYY-MM format)
      const monthKey = `${eventDate.getFullYear()}-${String(eventDate.getMonth() + 1).padStart(2, '0')}`;
      
      if (!grouped.has(monthKey)) {
        grouped.set(monthKey, []);
      }
      grouped.get(monthKey)!.push(event);
      
      processedEvents.push({
        event,
        eventDate: isValidDate && eventDate ? eventDate.toISOString() : 'invalid',
        monthKey
      });
    });
    
    // Reduced console logging - only log if there are issues
    if (filteredOutCount > 0 && processedCount === 0) {
      console.warn('🔍 Event Filtering: All events were filtered out', {
        totalEvents: events.length,
        filteredOut: filteredOutCount,
        processed: processedCount
      });
    }
    
    // #region agent log
    const monthKeys = Array.from(grouped.keys());
    const totalGroupedEvents = Array.from(grouped.values()).reduce((sum, arr) => sum + arr.length, 0);
    fetch('http://127.0.0.1:7243/ingest/002b75fd-daf8-4504-98ae-f508ca729efa',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'GoogleCalendarWidget.tsx:210',message:'groupEventsByMonth result',data:{totalEvents:events.length,filteredOutCount,processedCount,totalGroupedEvents,monthKeys,eventsPerMonth:Object.fromEntries(Array.from(grouped.entries()).map(([k,v]) => [k,v.length]))},timestamp:Date.now(),sessionId:'debug-session',runId:'run19',hypothesisId:'DK'})}).catch(()=>{});
    // #endregion
    
    // Sort events within each month
    grouped.forEach((monthEvents) => {
      monthEvents.sort((a, b) => {
        const aStart = a.start?.dateTime || a.start?.date || '';
        const bStart = b.start?.dateTime || b.start?.date || '';
        return aStart.localeCompare(bStart);
      });
    });
    
    return grouped;
  }, []);

  // Group filtered events by month - must be called before early return
  const groupedEvents = filteredEvents.length > 0 ? groupEventsByMonth(filteredEvents) : new Map<string, GoogleCalendarEvent[]>();
  const sortedMonthKeys = Array.from(groupedEvents.keys()).sort();

  // Flatten events for arrow navigation - must be called before early return
  const flattenedEvents = useMemo(() => {
    const flat: GoogleCalendarEvent[] = [];
    sortedMonthKeys.forEach(monthKey => {
      const monthEvents = groupedEvents.get(monthKey) || [];
      flat.push(...monthEvents);
    });
    return flat;
  }, [groupedEvents, sortedMonthKeys]);

  // Reset selected index when search query changes - must be called before early return
  useEffect(() => {
    setSelectedIndex(-1);
  }, [searchQuery]);

  // Scroll selected item into view - must be called before early return
  useEffect(() => {
    if (selectedIndex >= 0 && itemRefs.current[selectedIndex]) {
      itemRefs.current[selectedIndex]?.scrollIntoView({
        behavior: 'smooth',
        block: 'nearest',
      });
    }
  }, [selectedIndex]);

  // Log rendering events - must be before early return to ensure hooks order consistency
  // #region agent log
  useEffect(() => {
    if (data) {
      const groupedEvents = data ? groupEventsByMonth(data) : new Map<string, GoogleCalendarEvent[]>();
      const sortedMonthKeys = Array.from(groupedEvents.keys()).sort();
      const totalEventsInGroups = Array.from(groupedEvents.values()).reduce((sum, arr) => sum + arr.length, 0);
      fetch('http://127.0.0.1:7243/ingest/002b75fd-daf8-4504-98ae-f508ca729efa',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'GoogleCalendarWidget.tsx:1126',message:'Rendering events',data:{totalDataEvents:data.length,totalGroupedEvents:totalEventsInGroups,monthKeysCount:sortedMonthKeys.length,monthKeys:sortedMonthKeys},timestamp:Date.now(),sessionId:'debug-session',runId:'run19',hypothesisId:'DL'})}).catch(()=>{});
    }
  }, [data, groupEventsByMonth]);
  // #endregion

  const handleConnectGoogle = async () => {
    // #region agent log
    const logData = {location:'GoogleCalendarWidget.tsx:285',message:'handleConnectGoogle called',data:{widgetId:widget.id},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'H5'};
    console.log('handleConnectGoogle called', logData);
    try {
      await fetch('http://127.0.0.1:7243/ingest/002b75fd-daf8-4504-98ae-f508ca729efa',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(logData)});
    } catch(e) {
      console.error('Debug log failed:',e);
    }
    // #endregion
    
    try {
      console.log('Fetching OAuth URL...', { widgetId: widget.id });
      // Fetch OAuth URL through Vite proxy (which handles SSL certs)
      // Backend returns JSON with authUrl when returnJson=true
      const response = await fetch(`/api/auth/google?widgetId=${widget.id}&returnJson=true`);
      console.log('OAuth URL fetch response:', { status: response.status, statusText: response.statusText, ok: response.ok });
      // #region agent log
      try {
        await fetch('http://127.0.0.1:7243/ingest/002b75fd-daf8-4504-98ae-f508ca729efa',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'GoogleCalendarWidget.tsx:293',message:'OAuth URL fetch response',data:{status:response.status,statusText:response.statusText,ok:response.ok},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'H5'})});
      } catch(e) {}
      // #endregion
      
      if (!response.ok) {
        const errorText = await response.text();
        console.error('Failed to get OAuth URL:', { status: response.status, statusText: response.statusText, errorText });
        throw new Error(`Failed to get OAuth URL: ${response.statusText}`);
      }
      
      const data = await response.json();
      console.log('Got OAuth URL:', { hasAuthUrl: !!data.authUrl, authUrl: data.authUrl });
      // #region agent log
      try {
        await fetch('http://127.0.0.1:7243/ingest/002b75fd-daf8-4504-98ae-f508ca729efa',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'GoogleCalendarWidget.tsx:304',message:'Got OAuth URL, redirecting',data:{hasAuthUrl:!!data.authUrl,authUrl:data.authUrl},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'H5'})});
      } catch(e) {}
      // #endregion
      
      if (data.authUrl) {
        console.log('Redirecting to:', data.authUrl);
        // Navigate to Google OAuth URL
        window.location.href = data.authUrl;
      } else {
        throw new Error('No authUrl in response');
      }
    } catch (error) {
      console.error('Failed to initiate Google OAuth:', error);
      // #region agent log
      try {
        await fetch('http://127.0.0.1:7243/ingest/002b75fd-daf8-4504-98ae-f508ca729efa',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'GoogleCalendarWidget.tsx:316',message:'OAuth initiation error',data:{errorMessage:error instanceof Error ? error.message : String(error),errorName:error instanceof Error ? error.name : 'Unknown'},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'H5'})});
      } catch(e) {}
      // #endregion
      alert(`Failed to connect Google Calendar: ${error instanceof Error ? error.message : String(error)}`);
    }
  };

  const handleConnectICloud = () => {
    // Use full backend URL since window.location.href doesn't use Vite proxy
    const backendUrl = import.meta.env.VITE_API_URL || 'https://localhost:3001';
    window.location.href = `${backendUrl}/api/auth/icloud?widgetId=${widget.id}`;
  };

  const formatEventTime = (event: GoogleCalendarEvent): string => {
    if (event.start.dateTime) {
      const start = new Date(event.start.dateTime);
      const end = event.end.dateTime ? new Date(event.end.dateTime) : null;
      
      const startTime = start.toLocaleTimeString('en-US', { 
        hour: 'numeric', 
        minute: '2-digit',
        hour12: true 
      });
      
      if (end) {
        const endTime = end.toLocaleTimeString('en-US', { 
          hour: 'numeric', 
          minute: '2-digit',
          hour12: true 
        });
        return `${startTime} - ${endTime}`;
      }
      
      return startTime;
    } else if (event.start.date) {
      // All-day event
      const start = new Date(event.start.date);
      const end = event.end.date ? new Date(event.end.date) : null;
      
      if (end && end.getTime() !== start.getTime()) {
        return `${start.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} - ${end.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`;
      }
      
      return start.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    }
    
    return '';
  };

  // groupEventsByMonth is now defined above as a useCallback

  // Format month header (e.g., "January 2025")
  const formatMonthHeader = (monthKey: string): string => {
    const [year, month] = monthKey.split('-').map(Number);
    const date = new Date(year, month - 1, 1);
    return date.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  };

  const formatEventDate = (event: GoogleCalendarEvent): string => {
    if (event.start.dateTime) {
      const date = new Date(event.start.dateTime);
      const today = new Date();
      const tomorrow = new Date(today);
      tomorrow.setDate(tomorrow.getDate() + 1);
      
      if (date.toDateString() === today.toDateString()) {
        return 'Today';
      } else if (date.toDateString() === tomorrow.toDateString()) {
        return 'Tomorrow';
      } else {
        return date.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
      }
    } else if (event.start.date) {
      const date = new Date(event.start.date);
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const dateOnly = new Date(date);
      dateOnly.setHours(0, 0, 0, 0);
      
      if (dateOnly.getTime() === today.getTime()) {
        return 'Today';
      }
      
      return date.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
    }
    
    return '';
  };

  const handleCreateEvent = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (isSubmitting) return;

    const formData = new FormData(e.currentTarget);
    const summary = formData.get('summary') as string;
    const description = formData.get('description') as string;
    const location = formData.get('location') as string;
    const startDate = formData.get('startDate') as string;
    const startTime = formData.get('startTime') as string;
    const endDate = formData.get('endDate') as string;
    const endTime = formData.get('endTime') as string;
    const isAllDay = formData.get('isAllDay') === 'on';

    if (!summary.trim()) return;

    setIsSubmitting(true);
    try {
      let start: { dateTime?: string; date?: string; timeZone?: string };
      let end: { dateTime?: string; date?: string; timeZone?: string };

      if (isAllDay) {
        start = { date: startDate };
        end = { date: endDate || startDate };
      } else {
        const startDateTime = new Date(`${startDate}T${startTime}`);
        const endDateTime = endDate && endTime 
          ? new Date(`${endDate}T${endTime}`)
          : new Date(startDateTime.getTime() + 60 * 60 * 1000); // Default 1 hour

        start = { dateTime: startDateTime.toISOString(), timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone };
        end = { dateTime: endDateTime.toISOString(), timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone };
      }

      await widgetApi.createEvent(widget.id, {
        summary: summary.trim(),
        description: description.trim() || undefined,
        location: location.trim() || undefined,
        start,
        end,
      });

      closeDrawer();
      e.currentTarget.reset();
      await refetch();
    } catch (err) {
      console.error('Failed to create event:', err);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleUpdateEvent = async (e: FormEvent<HTMLFormElement>, eventId: string) => {
    e.preventDefault();
    if (isSubmitting) return;

    const formData = new FormData(e.currentTarget);
    const summary = formData.get('summary') as string;
    const description = formData.get('description') as string;
    const location = formData.get('location') as string;
    const startDate = formData.get('startDate') as string;
    const startTime = formData.get('startTime') as string;
    const endDate = formData.get('endDate') as string;
    const endTime = formData.get('endTime') as string;
    const isAllDay = formData.get('isAllDay') === 'on';

    if (!summary.trim()) return;

    setIsSubmitting(true);
    try {
      let start: { dateTime?: string; date?: string; timeZone?: string } | undefined;
      let end: { dateTime?: string; date?: string; timeZone?: string } | undefined;

      if (isAllDay) {
        start = { date: startDate };
        end = { date: endDate || startDate };
      } else {
        const startDateTime = new Date(`${startDate}T${startTime}`);
        const endDateTime = endDate && endTime 
          ? new Date(`${endDate}T${endTime}`)
          : new Date(startDateTime.getTime() + 60 * 60 * 1000);

        start = { dateTime: startDateTime.toISOString(), timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone };
        end = { dateTime: endDateTime.toISOString(), timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone };
      }

      await widgetApi.updateEvent(widget.id, eventId, {
        summary: summary.trim(),
        description: description.trim() || undefined,
        location: location.trim() || undefined,
        start,
        end,
      });

      closeDrawer();
      await refetch();
    } catch (err) {
      console.error('Failed to update event:', err);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteEvent = async (eventId: string) => {
    if (deletingEventId || !confirm('Are you sure you want to delete this event?')) return;

    setDeletingEventId(eventId);
    try {
      await widgetApi.deleteEvent(widget.id, eventId);
      await refetch();
    } catch (err) {
      console.error('Failed to delete event:', err);
    } finally {
      setDeletingEventId(null);
    }
  };

  const getDefaultDateTime = () => {
    const now = new Date();
    const date = now.toISOString().split('T')[0];
    const time = now.toTimeString().slice(0, 5);
    return { date, time };
  };

  const loadAvailableCalendars = async () => {
    // Only load legacy calendars if there's legacy Google auth
    // If widget uses accounts array, skip this as calendars are loaded per-account
    if (!hasLegacyAuth) {
      setAvailableCalendars([]);
      return;
    }
    
    setLoadingCalendars(true);
    try {
      const response = await widgetApi.listCalendars(widget.id);
      setAvailableCalendars(response.data);
    } catch (err) {
      console.error('Failed to load calendars:', err);
      // Don't fail if legacy endpoint doesn't work - widget might be using accounts
      setAvailableCalendars([]);
    } finally {
      setLoadingCalendars(false);
    }
  };

  // loadAccounts and loadAccountCalendars are now defined above as useCallbacks

  const toggleAccountExpanded = (accountId: string) => {
    // #region agent log
    fetch('http://127.0.0.1:7243/ingest/002b75fd-daf8-4504-98ae-f508ca729efa',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'GoogleCalendarWidget.tsx:547',message:'toggleAccountExpanded entry',data:{accountId,accountIdType:typeof accountId,accountIdLength:accountId?.length,accountsLength:accounts.length,accountIds:accounts.map(a => ({id:a.id,type:a.type,idType:typeof a.id}))},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'H1'})}).catch(()=>{});
    // #endregion
    setExpandedAccounts(prev => {
      // #region agent log
      fetch('http://127.0.0.1:7243/ingest/002b75fd-daf8-4504-98ae-f508ca729efa',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'GoogleCalendarWidget.tsx:550',message:'toggleAccountExpanded before Set update',data:{accountId,prevSetSize:prev.size,prevSetValues:Array.from(prev),hasAccountId:prev.has(accountId)},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'H2'})}).catch(()=>{});
      // #endregion
      const newSet = new Set(prev);
      if (newSet.has(accountId)) {
        newSet.delete(accountId);
        // #region agent log
        fetch('http://127.0.0.1:7243/ingest/002b75fd-daf8-4504-98ae-f508ca729efa',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'GoogleCalendarWidget.tsx:553',message:'toggleAccountExpanded deleting',data:{accountId,newSetSize:newSet.size,newSetValues:Array.from(newSet)},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'H2'})}).catch(()=>{});
        // #endregion
      } else {
        newSet.add(accountId);
        // #region agent log
        fetch('http://127.0.0.1:7243/ingest/002b75fd-daf8-4504-98ae-f508ca729efa',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'GoogleCalendarWidget.tsx:556',message:'toggleAccountExpanded adding',data:{accountId,newSetSize:newSet.size,newSetValues:Array.from(newSet)},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'H2'})}).catch(()=>{});
        // #endregion
        // Load calendars if not already loaded
        const account = accounts.find(acc => acc.id === accountId);
        // #region agent log
        fetch('http://127.0.0.1:7243/ingest/002b75fd-daf8-4504-98ae-f508ca729efa',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'GoogleCalendarWidget.tsx:559',message:'toggleAccountExpanded account lookup',data:{accountId,accountFound:!!account,accountIdMatch:account?.id === accountId,accountType:account?.type,hasCalendars:!!accountCalendars[accountId],willLoadCalendars:account && !accountCalendars[accountId]},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'H5'})}).catch(()=>{});
        // #endregion
        if (account && !accountCalendars[accountId]) {
          loadAccountCalendars(accountId);
        }
      }
      // #region agent log
      fetch('http://127.0.0.1:7243/ingest/002b75fd-daf8-4504-98ae-f508ca729efa',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'GoogleCalendarWidget.tsx:562',message:'toggleAccountExpanded exit',data:{accountId,returnSetSize:newSet.size,returnSetValues:Array.from(newSet)},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'H2'})}).catch(()=>{});
      // #endregion
      return newSet;
    });
  };

  const handleAccountCalendarToggle = async (accountId: string, calendarId: string) => {
    // #region agent log
    fetch('http://127.0.0.1:7243/ingest/002b75fd-daf8-4504-98ae-f508ca729efa',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'GoogleCalendarWidget.tsx:382',message:'handleAccountCalendarToggle entry',data:{widgetId:widget.id,accountId,calendarId,accountsCount:accounts.length,accountFound:!!accounts.find(acc => acc.id === accountId)},timestamp:Date.now(),sessionId:'debug-session',runId:'run12',hypothesisId:'CA'})}).catch(()=>{});
    // #endregion
    const account = accounts.find(acc => acc.id === accountId);
    if (!account) {
      // #region agent log
      fetch('http://127.0.0.1:7243/ingest/002b75fd-daf8-4504-98ae-f508ca729efa',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'GoogleCalendarWidget.tsx:386',message:'Account not found, returning early',data:{accountId,availableAccountIds:accounts.map(a => a.id)},timestamp:Date.now(),sessionId:'debug-session',runId:'run12',hypothesisId:'CB'})}).catch(()=>{});
      // #endregion
      return;
    }

    const currentCalendarIds = account.calendarIds || [];
    const isSelected = currentCalendarIds.includes(calendarId);
    const newCalendarIds = isSelected
      ? currentCalendarIds.filter(id => id !== calendarId)
      : [...currentCalendarIds, calendarId];

    // #region agent log
    fetch('http://127.0.0.1:7243/ingest/002b75fd-daf8-4504-98ae-f508ca729efa',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'GoogleCalendarWidget.tsx:395',message:'Calling updateAccountCalendarIds API',data:{widgetId:widget.id,accountId,newCalendarIds,isSelected,currentCalendarIds},timestamp:Date.now(),sessionId:'debug-session',runId:'run12',hypothesisId:'CC'})}).catch(()=>{});
    // #endregion
    try {
      const response = await widgetApi.updateAccountCalendarIds(widget.id, accountId, newCalendarIds);
    // #region agent log
    fetch('http://127.0.0.1:7243/ingest/002b75fd-daf8-4504-98ae-f508ca729efa',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'GoogleCalendarWidget.tsx:400',message:'updateAccountCalendarIds API success',data:{widgetId:widget.id,accountId,responseCalendarIds:response.data?.calendarIds},timestamp:Date.now(),sessionId:'debug-session',runId:'run17',hypothesisId:'CD'})}).catch(()=>{});
    // #endregion
      // Update local accounts state with response data (which may have been sanitized)
      const updatedCalendarIds = response.data?.calendarIds || newCalendarIds;
      setAccounts(prev => {
        const updated = prev.map(acc =>
          acc.id === accountId ? { ...acc, calendarIds: updatedCalendarIds } : acc
        );
        // #region agent log
        fetch('http://127.0.0.1:7243/ingest/002b75fd-daf8-4504-98ae-f508ca729efa',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'GoogleCalendarWidget.tsx:411',message:'Updating accounts state',data:{widgetId:widget.id,accountId,updatedCalendarIds,accountFound:updated.find(a => a.id === accountId)?.calendarIds},timestamp:Date.now(),sessionId:'debug-session',runId:'run17',hypothesisId:'CX'})}).catch(()=>{});
        // #endregion
        return updated;
      });
      // Reload accounts from API to ensure we have the latest state
      await loadAccounts();
      // #region agent log
      fetch('http://127.0.0.1:7243/ingest/002b75fd-daf8-4504-98ae-f508ca729efa',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'GoogleCalendarWidget.tsx:420',message:'Calling refetch after calendar update',data:{widgetId:widget.id,accountId,updatedCalendarIds},timestamp:Date.now(),sessionId:'debug-session',runId:'run17',hypothesisId:'CY'})}).catch(()=>{});
      // #endregion
      await refetch();
      // #region agent log
      fetch('http://127.0.0.1:7243/ingest/002b75fd-daf8-4504-98ae-f508ca729efa',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'GoogleCalendarWidget.tsx:424',message:'Refetch completed',data:{widgetId:widget.id,accountId},timestamp:Date.now(),sessionId:'debug-session',runId:'run17',hypothesisId:'CZ'})}).catch(()=>{});
      // #endregion
    } catch (err) {
      // #region agent log
      fetch('http://127.0.0.1:7243/ingest/002b75fd-daf8-4504-98ae-f508ca729efa',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'GoogleCalendarWidget.tsx:408',message:'updateAccountCalendarIds API error',data:{widgetId:widget.id,accountId,errorMessage:err instanceof Error ? err.message : String(err),errorResponse:(err as any)?.response?.data,statusCode:(err as any)?.response?.status},timestamp:Date.now(),sessionId:'debug-session',runId:'run12',hypothesisId:'CE'})}).catch(()=>{});
      // #endregion
      console.error('Failed to update calendar selection:', err);
      alert('Failed to update calendar selection');
    }
  };

  const handleSelectAllCalendars = async (accountId: string, calendarIds: string[], selectAll: boolean) => {
    const account = accounts.find(acc => acc.id === accountId);
    if (!account) return;

    const newCalendarIds = selectAll ? calendarIds : [];

    try {
      const response = await widgetApi.updateAccountCalendarIds(widget.id, accountId, newCalendarIds);
      // Update local accounts state with response data (which may have been sanitized)
      setAccounts(prev => prev.map(acc =>
        acc.id === accountId ? { ...acc, calendarIds: response.data?.calendarIds || newCalendarIds } : acc
      ));
      // Force drawer to re-render with updated state
      if (isCalendarSettingsOpen) {
        openDrawer('form', renderCalendarSettings(), {
          title: 'Configure Calendars',
        });
      }
      await refetch();
    } catch (err) {
      console.error('Failed to update calendar selection:', err);
      alert('Failed to update calendar selection');
    }
  };

  const openCalendarSettingsDrawer = () => {
    loadAvailableCalendars();
    loadAccounts().then((accounts) => {
      // Auto-expand accounts that have calendars selected
      const accountsToExpand = new Set<string>();
      accounts.forEach(account => {
        if (account.id && account.calendarIds && account.calendarIds.length > 0) {
          accountsToExpand.add(account.id);
          // Load calendars for expanded accounts
          loadAccountCalendars(account.id);
        }
      });
      if (accountsToExpand.size > 0) {
        setExpandedAccounts(accountsToExpand);
      }
    });
    setShowAddAccount(false);
    setIsCalendarSettingsOpen(true);
    openDrawer('form', renderCalendarSettings(), {
      title: 'Configure Calendars',
      onClose: () => {
        setIsCalendarSettingsOpen(false);
        setShowAddAccount(false);
      },
    });
  };

  // Update drawer content when state changes (if drawer is open)
  useEffect(() => {
    if (isCalendarSettingsOpen) {
      // #region agent log
      fetch('http://127.0.0.1:7243/ingest/002b75fd-daf8-4504-98ae-f508ca729efa',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'GoogleCalendarWidget.tsx:654',message:'Updating drawer content',data:{isCalendarSettingsOpen,showAddAccount,expandedAccountsSize:expandedAccounts.size,accountsLength:accounts.length},timestamp:Date.now(),sessionId:'debug-session',runId:'run3',hypothesisId:'H6'})}).catch(()=>{});
      // #endregion
      // Re-open drawer with updated content to trigger re-render
      openDrawer('form', renderCalendarSettings(), {
        title: 'Configure Calendars',
        onClose: () => {
          setIsCalendarSettingsOpen(false);
          setShowAddAccount(false);
        },
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [expandedAccounts, accounts, accountCalendars, isCalendarSettingsOpen, showAddAccount]);

  const handleCalendarToggle = async (calendarId: string) => {
    const currentCalendarIds = widget.dataSource.config?.calendarIds || 
                              (widget.dataSource.config?.calendarId ? [widget.dataSource.config.calendarId] : ['primary']);
    
    const isSelected = currentCalendarIds.includes(calendarId);
    const newCalendarIds = isSelected
      ? currentCalendarIds.filter((id: string) => id !== calendarId)
      : [...currentCalendarIds, calendarId];

    try {
      await widgetApi.update(widget.id, {
        dataSource: {
          ...widget.dataSource,
          config: {
            ...widget.dataSource.config,
            calendarIds: newCalendarIds,
            // Remove deprecated calendarId if calendarIds is set
            ...(newCalendarIds.length > 0 && { calendarId: undefined }),
          },
        },
      });
      await refetch();
    } catch (err) {
      console.error('Failed to update calendar selection:', err);
    }
  };

  const handleAddCalendarByEmail = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!addingCalendarEmail.trim() || isAddingCalendar) return;

    setIsAddingCalendar(true);
    try {
      await widgetApi.addCalendarByEmail(widget.id, addingCalendarEmail.trim());
      setAddingCalendarEmail('');
      await loadAvailableCalendars();
      await refetch();
    } catch (err) {
      console.error('Failed to add calendar:', err);
      alert('Failed to add calendar. Make sure the calendar is subscribed to your Google Calendar.');
    } finally {
      setIsAddingCalendar(false);
    }
  };

  const handleAddAccount = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();

      if (accountType === 'icloud') {
      // Redirect to iCloud sign-in page
      handleConnectICloud();
      closeDrawer();
      } else {
        // Google account - redirect to OAuth
        handleConnectGoogle();
        closeDrawer();
    }
  };

  const handleRemoveAccount = async (accountId: string) => {
    if (!confirm('Are you sure you want to remove this account?')) return;

    try {
      await widgetApi.removeAccount(widget.id, accountId);
      await loadAccounts();
      await refetch();
    } catch (err) {
      console.error('Failed to remove account:', err);
      alert('Failed to remove account');
    }
  };

  const renderCalendarSettings = useCallback(() => {
    const currentCalendarIds = widget.dataSource.config?.calendarIds || 
                              (widget.dataSource.config?.calendarId ? [widget.dataSource.config.calendarId] : ['primary']);

    return (
      <div className="space-y-3">
        {/* Accounts Section */}
        <div className="border-b border-gray-200 dark:border-gray-700 pb-3">
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-sm font-medium text-gray-900 dark:text-gray-100">Calendar Accounts</h3>
            <button
              type="button"
              onClick={(e) => {
                // #region agent log
                fetch('http://127.0.0.1:7243/ingest/002b75fd-daf8-4504-98ae-f508ca729efa',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'GoogleCalendarWidget.tsx:751',message:'Add Account button clicked',data:{currentShowAddAccount:showAddAccount,isCalendarSettingsOpen},timestamp:Date.now(),sessionId:'debug-session',runId:'run3',hypothesisId:'H5'})}).catch(()=>{});
                // #endregion
                e.preventDefault();
                e.stopPropagation();
                const newValue = !showAddAccount;
                // #region agent log
                fetch('http://127.0.0.1:7243/ingest/002b75fd-daf8-4504-98ae-f508ca729efa',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'GoogleCalendarWidget.tsx:757',message:'Setting showAddAccount',data:{newValue,currentValue:showAddAccount},timestamp:Date.now(),sessionId:'debug-session',runId:'run3',hypothesisId:'H5'})}).catch(()=>{});
                // #endregion
                setShowAddAccount(newValue);
              }}
              className="flex items-center gap-1 px-2 py-1 text-xs bg-blue-600 dark:bg-blue-500 text-white rounded-lg hover:bg-blue-700 dark:hover:bg-blue-600 transition-colors"
            >
              <UserPlus className="w-3 h-3" />
              Add Account
            </button>
          </div>

          {loadingAccounts ? (
            <p className="text-xs text-gray-500 dark:text-gray-400">Loading accounts...</p>
          ) : accounts.length === 0 && !widget.dataSource.config?.accessToken ? (
            <p className="text-xs text-gray-500 dark:text-gray-400">No accounts connected</p>
          ) : (
            <div className="space-y-2">
              {/* Show legacy Google account only if no accounts array exists */}
              {widget.dataSource.config?.accessToken && accounts.length === 0 && (
                <div className="flex items-center justify-between p-2 bg-gray-50 dark:bg-gray-800/50 rounded-md">
                  <div>
                    <span className="text-xs font-medium text-gray-900 dark:text-gray-100">Google Calendar</span>
                    <span className="text-xs text-gray-500 dark:text-gray-400 ml-2">(Legacy - will migrate automatically)</span>
                  </div>
                </div>
              )}
              {/* Accounts from accounts array - expandable */}
              {accounts.map((account) => {
                // Defensive check: skip accounts without type
                if (!account.type) {
                  console.warn(`Account ${account.id} missing type, skipping`);
                  return null;
                }
                
                // #region agent log
                fetch('http://127.0.0.1:7243/ingest/002b75fd-daf8-4504-98ae-f508ca729efa',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'GoogleCalendarWidget.tsx:787',message:'Account rendering',data:{accountId:account.id,accountIdType:typeof account.id,accountType:account.type,expandedAccountsSize:expandedAccounts.size,expandedAccountsValues:Array.from(expandedAccounts),hasAccountId:account.id ? expandedAccounts.has(account.id) : false},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'H3'})}).catch(()=>{});
                // #endregion
                const isExpanded = account.id ? expandedAccounts.has(account.id) : false;
                // #region agent log
                fetch('http://127.0.0.1:7243/ingest/002b75fd-daf8-4504-98ae-f508ca729efa',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'GoogleCalendarWidget.tsx:789',message:'isExpanded calculation',data:{accountId:account.id,isExpanded,hasAccountId:account.id ? expandedAccounts.has(account.id) : false,expandedAccountsValues:Array.from(expandedAccounts)},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'H3'})}).catch(()=>{});
                // #endregion
                const calendars = account.id ? accountCalendars[account.id] || [] : [];
                const selectedCalendarIds = account.calendarIds || [];
                const isLoading = account.id ? loadingAccountCalendars[account.id] : false;
                const selectedCount = selectedCalendarIds.length;
                const totalCount = calendars.length;

                return (
                  <div key={account.id} className="border border-gray-200 dark:border-gray-700 rounded-md overflow-hidden">
                    {/* Account header */}
                    <div className="flex items-center justify-between p-2 bg-gray-50 dark:bg-gray-800/50">
                      <button
                        type="button"
                        ref={(el) => {
                          // #region agent log
                          if (el) {
                            fetch('http://127.0.0.1:7243/ingest/002b75fd-daf8-4504-98ae-f508ca729efa',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'GoogleCalendarWidget.tsx:800',message:'Button ref callback',data:{accountId:account.id,hasOnClick:!!el.onclick,hasEventListener:true},timestamp:Date.now(),sessionId:'debug-session',runId:'run2',hypothesisId:'H4'})}).catch(()=>{});
                          }
                          // #endregion
                        }}
                        onClick={(e) => {
                          // #region agent log
                          fetch('http://127.0.0.1:7243/ingest/002b75fd-daf8-4504-98ae-f508ca729efa',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'GoogleCalendarWidget.tsx:806',message:'Button onClick entry',data:{accountId:account.id,accountIdType:typeof account.id,accountIdTruthy:!!account.id,accountType:account.type,eventType:e.type,eventTarget:e.target,eventCurrentTarget:e.currentTarget,eventDefaultPrevented:e.defaultPrevented},timestamp:Date.now(),sessionId:'debug-session',runId:'run2',hypothesisId:'H1'})}).catch(()=>{});
                          // #endregion
                          e.preventDefault();
                          e.stopPropagation();
                          if (account.id) {
                            // #region agent log
                            fetch('http://127.0.0.1:7243/ingest/002b75fd-daf8-4504-98ae-f508ca729efa',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'GoogleCalendarWidget.tsx:812',message:'Button onClick calling toggleAccountExpanded',data:{accountId:account.id},timestamp:Date.now(),sessionId:'debug-session',runId:'run2',hypothesisId:'H1'})}).catch(()=>{});
                            // #endregion
                            toggleAccountExpanded(account.id);
                          } else {
                            // #region agent log
                            fetch('http://127.0.0.1:7243/ingest/002b75fd-daf8-4504-98ae-f508ca729efa',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'GoogleCalendarWidget.tsx:816',message:'Button onClick account.id is falsy',data:{accountId:account.id,accountIdType:typeof account.id,account},timestamp:Date.now(),sessionId:'debug-session',runId:'run2',hypothesisId:'H1'})}).catch(()=>{});
                            // #endregion
                          }
                        }}
                        onMouseDown={(e) => {
                          // #region agent log
                          fetch('http://127.0.0.1:7243/ingest/002b75fd-daf8-4504-98ae-f508ca729efa',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'GoogleCalendarWidget.tsx:822',message:'Button onMouseDown',data:{accountId:account.id,eventType:e.type},timestamp:Date.now(),sessionId:'debug-session',runId:'run2',hypothesisId:'H4'})}).catch(()=>{});
                          // #endregion
                        }}
                        className="flex items-center gap-2 flex-1 text-left"
                      >
                        {isExpanded ? (
                          <ChevronDown className="w-3 h-3 text-gray-500 dark:text-gray-400" />
                        ) : (
                          <ChevronRight className="w-3 h-3 text-gray-500 dark:text-gray-400" />
                        )}
                        <div className="flex-1">
                          <span className="text-xs font-medium text-gray-900 dark:text-gray-100">
                            {account.type === 'google' ? 'Google Calendar' : 'iCloud Calendar'}
                          </span>
                          {account.email && (
                            <span className="text-xs text-gray-500 dark:text-gray-400 ml-2">{account.email}</span>
                          )}
                          {totalCount > 0 && (
                            <span className="text-xs text-gray-500 dark:text-gray-400 ml-2">
                              ({selectedCount > 0 ? `${selectedCount}/${totalCount} selected` : `${totalCount} calendars`})
                            </span>
                          )}
                        </div>
                      </button>
                      <button
                        onClick={() => account.id && handleRemoveAccount(account.id)}
                        className="p-1 text-gray-400 hover:text-red-600 dark:hover:text-red-400 transition-colors"
                        title="Remove account"
                      >
                        <Trash className="w-3 h-3" />
                      </button>
                    </div>

                    {/* Expanded calendars list */}
                    {isExpanded && account.id && (
                      <div className="p-2 bg-white dark:bg-gray-900 border-t border-gray-200 dark:border-gray-700">
                        {isLoading ? (
                          <p className="text-xs text-gray-500 dark:text-gray-400 py-2">Loading calendars...</p>
                        ) : calendars.length === 0 ? (
                          <p className="text-xs text-gray-500 dark:text-gray-400 py-2">No calendars found</p>
                        ) : (
                          <div className="space-y-1">
                            {/* Select All / Deselect All buttons */}
                            {calendars.length > 1 && (
                              <div className="flex gap-2 mb-2 pb-2 border-b border-gray-200 dark:border-gray-700">
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (account.id) {
                                      const allSelected = calendars.every(cal => selectedCalendarIds.includes(cal.id));
                                      const allCalendarIds = calendars.map(cal => cal.id);
                                      handleSelectAllCalendars(account.id, allCalendarIds, !allSelected);
                                    }
                                  }}
                                  className="text-xs px-2 py-1 text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-900/20 rounded-lg transition-colors"
                                >
                                  {calendars.every(cal => selectedCalendarIds.includes(cal.id))
                                    ? 'Deselect All'
                                    : 'Select All'}
                                </button>
                              </div>
                            )}
                            <div className="max-h-64 overflow-y-auto space-y-1">
                            {calendars.map((cal) => {
                              const isSelected = selectedCalendarIds.includes(cal.id);
                              return (
                                  <label
                                  key={cal.id}
                                    onClick={(e) => {
                                      const target = e.target as HTMLElement;
                                      // #region agent log
                                      fetch('http://127.0.0.1:7243/ingest/002b75fd-daf8-4504-98ae-f508ca729efa',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'GoogleCalendarWidget.tsx:665',message:'Label clicked',data:{widgetId:widget.id,accountId:account.id,calendarId:cal.id,isSelected,targetTagName:target.tagName},timestamp:Date.now(),sessionId:'debug-session',runId:'run15',hypothesisId:'CS'})}).catch(()=>{});
                                      // #endregion
                                      // Only handle if clicking on the label itself, not the checkbox
                                      if (target.tagName !== 'INPUT') {
                                        e.preventDefault();
                                        if (account.id) {
                                          handleAccountCalendarToggle(account.id, cal.id);
                                        }
                                      }
                                    }}
                                    className={`flex items-start gap-3 p-2 rounded-md border cursor-pointer transition-colors ${
                                    isSelected
                                      ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/20'
                                      : 'border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-800/50'
                                  }`}
                                >
                                    <input
                                      type="checkbox"
                                      checked={isSelected}
                                      onChange={(e) => {
                                        // #region agent log
                                        fetch('http://127.0.0.1:7243/ingest/002b75fd-daf8-4504-98ae-f508ca729efa',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'GoogleCalendarWidget.tsx:673',message:'Checkbox onChange triggered',data:{widgetId:widget.id,accountId:account.id,calendarId:cal.id,isSelected,checked:e.target.checked},timestamp:Date.now(),sessionId:'debug-session',runId:'run15',hypothesisId:'CQ'})}).catch(()=>{});
                                        // #endregion
                                        if (account.id) {
                                          handleAccountCalendarToggle(account.id, cal.id);
                                        } else {
                                          // #region agent log
                                          fetch('http://127.0.0.1:7243/ingest/002b75fd-daf8-4504-98ae-f508ca729efa',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'GoogleCalendarWidget.tsx:678',message:'Checkbox onChange: account.id is missing',data:{widgetId:widget.id,calendarId:cal.id},timestamp:Date.now(),sessionId:'debug-session',runId:'run15',hypothesisId:'CR'})}).catch(()=>{});
                                          // #endregion
                                        }
                                      }}
                                      onClick={(e) => {
                                        // Prevent label click from triggering twice
                                        e.stopPropagation();
                                      }}
                                      className="mt-0.5 w-4 h-4 text-blue-600 bg-white dark:bg-gray-800 border-gray-300 dark:border-gray-600 rounded focus:ring-blue-500 dark:focus:ring-blue-600 focus:ring-2 cursor-pointer"
                                    />
                                    <div className="flex-1 min-w-0">
                                      <div className="flex items-center gap-2">
                                        <h4 className="text-xs font-medium text-gray-900 dark:text-gray-100">
                                          {cal.summary}
                                        </h4>
                                        {cal.primary && (
                                          <span className="text-xs px-1.5 py-0.5 bg-gray-200 dark:bg-gray-700 text-gray-600 dark:text-gray-400 rounded">
                                            Primary
                                          </span>
                                        )}
                                      </div>
                                      {cal.description && (
                                        <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5 line-clamp-1">
                                          {cal.description}
                                        </p>
                                      )}
                                    </div>
                                  </label>
                              );
                            })}
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {showAddAccount && (
            <form onSubmit={handleAddAccount} className="mt-3 space-y-2 border-t border-gray-200 dark:border-gray-700 pt-3">
              <div className="flex gap-2 mb-2">
                <button
                  type="button"
                  onClick={() => setAccountType('google')}
                  className={`flex-1 px-2 py-1 text-xs rounded-lg transition-colors ${
                    accountType === 'google'
                      ? 'bg-blue-600 dark:bg-blue-500 text-white'
                      : 'bg-gray-200 dark:bg-gray-700 text-gray-700 dark:text-gray-300'
                  }`}
                >
                  Google
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAccountType('icloud');
                  }}
                  className={`flex-1 px-2 py-1 text-xs rounded-lg transition-colors ${
                    accountType === 'icloud'
                      ? 'bg-blue-600 dark:bg-blue-500 text-white'
                      : 'bg-gray-200 dark:bg-gray-700 text-gray-700 dark:text-gray-300'
                  }`}
                >
                  iCloud
                </button>
              </div>

              {accountType === 'icloud' ? (
                <div className="text-center py-2">
                    <button
                      type="button"
                      onClick={() => {
                      handleConnectICloud();
                      }}
                    className="px-3 py-1.5 text-xs bg-blue-600 dark:bg-blue-500 text-white rounded-lg hover:bg-blue-700 dark:hover:bg-blue-600 transition-colors"
                    >
                    Connect iCloud Account
                    </button>
                  </div>
              ) : (
                <div className="text-center py-2">
                  <button
                    type="button"
                    onClick={() => {
                      handleConnectGoogle();
                    }}
                    className="px-3 py-1.5 text-xs bg-blue-600 dark:bg-blue-500 text-white rounded-lg hover:bg-blue-700 dark:hover:bg-blue-600 transition-colors"
                  >
                    Connect Google Account
                  </button>
                </div>
              )}
            </form>
          )}
        </div>

        {/* Legacy: Add calendar by email */}
        <div className="border-b border-gray-200 dark:border-gray-700 pb-3">
          <form onSubmit={handleAddCalendarByEmail} className="flex gap-2">
            <input
              type="email"
              value={addingCalendarEmail}
              onChange={(e) => setAddingCalendarEmail(e.target.value)}
              placeholder="Add calendar by email (e.g., user@icloud.com)"
              className="flex-1 px-3 py-2 text-sm bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-900 dark:text-gray-100"
              disabled={isAddingCalendar}
            />
            <button
              type="submit"
              disabled={!addingCalendarEmail.trim() || isAddingCalendar}
              className="px-3 py-2 text-sm bg-blue-600 dark:bg-blue-500 text-white rounded-lg hover:bg-blue-700 dark:hover:bg-blue-600 disabled:bg-gray-300 dark:disabled:bg-gray-700 disabled:cursor-not-allowed transition-colors"
            >
              {isAddingCalendar ? 'Adding...' : 'Add'}
            </button>
          </form>
        </div>

        {loadingCalendars ? (
          <div className="text-center py-4">
            <p className="text-sm text-gray-600 dark:text-gray-400">Loading calendars...</p>
          </div>
        ) : availableCalendars.length === 0 ? (
          <div className="text-center py-4">
            <p className="text-sm text-gray-600 dark:text-gray-400">No calendars found</p>
          </div>
        ) : (
          <div className="space-y-2 max-h-96 overflow-y-auto">
            {availableCalendars.map((cal) => {
              const isSelected = currentCalendarIds.includes(cal.id);
              return (
                <button
                  key={cal.id}
                  onClick={() => handleCalendarToggle(cal.id)}
                  className={`w-full text-left p-3 rounded-lg border transition-colors ${
                    isSelected
                      ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/20'
                      : 'border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-800/50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <h4 className="text-sm font-medium text-gray-900 dark:text-gray-100">
                          {cal.summary}
                        </h4>
                        {cal.primary && (
                          <span className="text-xs px-1.5 py-0.5 bg-gray-200 dark:bg-gray-700 text-gray-600 dark:text-gray-400 rounded">
                            Primary
                          </span>
                        )}
                      </div>
                      {cal.description && (
                        <p className="text-xs text-gray-500 dark:text-gray-400 mt-1 line-clamp-1">
                          {cal.description}
                        </p>
                      )}
                      <p className="text-xs text-gray-400 dark:text-gray-500 mt-1 font-mono">
                        {cal.id}
                      </p>
                    </div>
                    {isSelected && (
                      <Check className="w-5 h-5 text-blue-600 dark:text-blue-400 flex-shrink-0" />
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>
    );
  }, [widget.dataSource.config, accounts, accountCalendars, loadingAccounts, showAddAccount, accountType, expandedAccounts, loadingAccountCalendars, availableCalendars, loadingCalendars, addingCalendarEmail, isAddingCalendar, widget.id]);

  const openCreateEventDrawer = () => {
    openDrawer('form', renderEventForm(handleCreateEvent), {
      title: 'Create Event',
    });
  };

  const openEditEventDrawer = (event: GoogleCalendarEvent) => {
    openDrawer('form', renderEventForm((e) => handleUpdateEvent(e, event.id), event), {
      title: 'Edit Event',
    });
  };

  const renderEventForm = (
    onSubmit: (e: FormEvent<HTMLFormElement>) => void,
    initialEvent?: GoogleCalendarEvent
  ) => {
    const defaultDateTime = getDefaultDateTime();
    const isAllDay = initialEvent?.start.date ? true : false;
    const startDate = initialEvent?.start.dateTime 
      ? new Date(initialEvent.start.dateTime).toISOString().split('T')[0]
      : initialEvent?.start.date || defaultDateTime.date;
    const startTime = initialEvent?.start.dateTime 
      ? new Date(initialEvent.start.dateTime).toTimeString().slice(0, 5)
      : defaultDateTime.time;
    const endDate = initialEvent?.end.dateTime 
      ? new Date(initialEvent.end.dateTime).toISOString().split('T')[0]
      : initialEvent?.end.date || defaultDateTime.date;
    const endTime = initialEvent?.end.dateTime 
      ? new Date(initialEvent.end.dateTime).toTimeString().slice(0, 5)
      : defaultDateTime.time;

    return (
      <form onSubmit={onSubmit} className="space-y-3 bg-gray-50 dark:bg-gray-800/50 border border-gray-200 dark:border-gray-700 rounded-md p-3">
        <div>
          <input
            type="text"
            name="summary"
            placeholder="Event title"
            defaultValue={initialEvent?.summary}
            required
            className="w-full px-3 py-2 text-sm bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-900 dark:text-gray-100"
          />
        </div>
        
        <div>
          <textarea
            name="description"
            placeholder="Description (optional)"
            defaultValue={initialEvent?.description}
            rows={2}
            className="w-full px-3 py-2 text-sm bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-900 dark:text-gray-100 resize-none"
          />
        </div>

        <div>
          <input
            type="text"
            name="location"
            placeholder="Location (optional)"
            defaultValue={initialEvent?.location}
            className="w-full px-3 py-2 text-sm bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-900 dark:text-gray-100"
          />
        </div>

        <div className="flex items-center gap-2">
          <input
            type="checkbox"
            id="isAllDay"
            name="isAllDay"
            defaultChecked={isAllDay}
            className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
          />
          <label htmlFor="isAllDay" className="text-xs text-gray-700 dark:text-gray-300">
            All-day event
          </label>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="block text-xs text-gray-600 dark:text-gray-400 mb-1">Start</label>
            <input
              type="date"
              name="startDate"
              defaultValue={startDate}
              required
              className="w-full px-2 py-1.5 text-xs bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-900 dark:text-gray-100"
            />
            {!isAllDay && (
              <input
                type="time"
                name="startTime"
                defaultValue={startTime}
                className="w-full px-2 py-1.5 text-xs bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-md mt-1 focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-900 dark:text-gray-100"
              />
            )}
          </div>
          <div>
            <label className="block text-xs text-gray-600 dark:text-gray-400 mb-1">End</label>
            <input
              type="date"
              name="endDate"
              defaultValue={endDate}
              required
              className="w-full px-2 py-1.5 text-xs bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-900 dark:text-gray-100"
            />
            {!isAllDay && (
              <input
                type="time"
                name="endTime"
                defaultValue={endTime}
                className="w-full px-2 py-1.5 text-xs bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-md mt-1 focus:outline-none focus:ring-2 focus:ring-blue-500 text-gray-900 dark:text-gray-100"
              />
            )}
          </div>
        </div>

        <div className="flex gap-2">
          <button
            type="submit"
            disabled={isSubmitting}
            className="flex-1 px-3 py-1.5 text-xs bg-blue-600 dark:bg-blue-500 text-white rounded-lg hover:bg-blue-700 dark:hover:bg-blue-600 disabled:bg-gray-300 dark:disabled:bg-gray-700 disabled:cursor-not-allowed transition-colors flex items-center justify-center gap-1"
          >
            <Save className="w-3 h-3" />
            {isSubmitting ? 'Saving...' : 'Save'}
          </button>
          <button
            type="button"
            onClick={closeDrawer}
            disabled={isSubmitting}
            className="px-3 py-1.5 text-xs bg-gray-200 dark:bg-gray-700 text-gray-700 dark:text-gray-300 rounded-lg hover:bg-gray-300 dark:hover:bg-gray-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center justify-center gap-1"
          >
            <X className="w-3 h-3" />
            Cancel
          </button>
        </div>
      </form>
    );
  };

  if (needsAuth || authError) {
    return (
      <Widget title={widget.title} loading={loading} error={authError ? error : null}>
        <div className="flex flex-col items-center justify-center py-8 text-center">
          <Calendar className="w-12 h-12 text-gray-400 dark:text-gray-500 mb-3" />
          <p className="text-sm text-gray-600 dark:text-gray-400 mb-4">
            Connect a calendar account to view and manage events
          </p>
          
          <div className="flex flex-col gap-3 w-full max-w-xs">
            {/* Account type selector */}
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setEmptyStateAccountType('google')}
                className={`flex-1 px-3 py-2 text-sm rounded-lg transition-colors ${
                  emptyStateAccountType === 'google'
                    ? 'bg-blue-600 dark:bg-blue-500 text-white'
                    : 'bg-gray-200 dark:bg-gray-700 text-gray-700 dark:text-gray-300'
                }`}
              >
                Google
              </button>
              <button
                type="button"
                onClick={() => setEmptyStateAccountType('icloud')}
                className={`flex-1 px-3 py-2 text-sm rounded-lg transition-colors ${
                  emptyStateAccountType === 'icloud'
                    ? 'bg-blue-600 dark:bg-blue-500 text-white'
                    : 'bg-gray-200 dark:bg-gray-700 text-gray-700 dark:text-gray-300'
                }`}
              >
                iCloud
              </button>
            </div>
            
            {/* Connect button */}
            <button
              onClick={emptyStateAccountType === 'icloud' ? handleConnectICloud : handleConnectGoogle}
              className="w-full px-4 py-2 text-sm bg-blue-600 dark:bg-blue-500 text-white rounded-lg hover:bg-blue-700 dark:hover:bg-blue-600 transition-colors"
            >
              Connect {emptyStateAccountType === 'icloud' ? 'iCloud' : 'Google'} Calendar
            </button>
          </div>
        </div>
      </Widget>
    );
  }

  const actions: WidgetAction[] = [
    {
      label: 'Add Event',
      onClick: openCreateEventDrawer,
      icon: <Plus className="w-3 h-3" />,
      variant: 'primary',
    },
    {
      label: 'Settings',
      onClick: openCalendarSettingsDrawer,
      icon: <Settings className="w-3 h-3" />,
      variant: 'secondary',
    },
  ];

  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (flattenedEvents.length === 0) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex(prev => {
        if (prev < flattenedEvents.length - 1) {
          return prev + 1;
        }
        return prev; // Stop at bottom
      });
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex(prev => {
        if (prev > 0) {
          return prev - 1;
        } else if (prev === -1) {
          // If no selection, go to last item
          return flattenedEvents.length - 1;
        }
        return prev; // Stop at top
      });
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const eventToOpen = selectedIndex >= 0 
        ? flattenedEvents[selectedIndex] 
        : flattenedEvents[0];
      if (eventToOpen) {
        // Open event drawer (similar to clicking on event)
        openEditEventDrawer(eventToOpen);
      }
    }
  };

  return (
    <Widget title="Calendar" loading={loading} error={error} actions={actions}>
      {data && (
        <div className="flex flex-col gap-2">
          {/* Sticky search input */}
          <SearchFilter
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            onKeyDown={handleSearchKeyDown}
            placeholder="Search events..."
          />

          {/* Event list */}
          <div ref={listContainerRef} className="flex-1 overflow-y-auto">
            {sortedMonthKeys.length === 0 ? (
              <div className="text-center py-8">
                <Calendar className="w-8 h-8 text-gray-400 dark:text-gray-500 mx-auto mb-2" />
                <p className="text-sm text-gray-500 dark:text-gray-400">
                  {searchQuery.trim() ? 'No events found matching your search' : 'No upcoming events in the next 12 months'}
                </p>
              </div>
            ) : (
              <div className="space-y-6">
                {sortedMonthKeys.map((monthKey) => {
                  const monthEvents = groupedEvents.get(monthKey) || [];
                  return (
                    <div key={monthKey} className="space-y-3">
                      <h3 className="text-sm font-semibold text-gray-900 dark:text-gray-100 border-b border-gray-200 dark:border-gray-700 pb-1">
                        {formatMonthHeader(monthKey)}
                      </h3>
                      <div className="space-y-2">
                        {monthEvents.map((event, monthEventIndex) => {
                          // Calculate global event index
                          const monthIndex = sortedMonthKeys.indexOf(monthKey);
                          let eventIndex = 0;
                          for (let i = 0; i < monthIndex; i++) {
                            eventIndex += (groupedEvents.get(sortedMonthKeys[i]) || []).length;
                          }
                          eventIndex += monthEventIndex;
                          const isSelected = selectedIndex === eventIndex;
                          return (
                            <div
                              key={event.id}
                              ref={(el) => {
                                itemRefs.current[eventIndex] = el;
                              }}
                              className={`border border-gray-200 dark:border-gray-700 rounded-lg p-3 transition-colors ${
                                isSelected
                                  ? 'bg-blue-50 dark:bg-blue-900/20 border-blue-300 dark:border-blue-700'
                                  : 'hover:bg-gray-50 dark:hover:bg-gray-800/50'
                              }`}
                            >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex-1 min-w-0">
                      <h4 className="text-sm font-medium text-gray-900 dark:text-gray-100 mb-1.5">
                        {event.summary}
                      </h4>
                      
                      <div className="space-y-1 text-xs text-gray-600 dark:text-gray-400">
                        <div className="flex items-center gap-1.5">
                          <Calendar className="w-3 h-3 flex-shrink-0" />
                          <span>{formatEventDate(event)}</span>
                        </div>
                        
                        {event.start.dateTime && (
                          <div className="flex items-center gap-1.5">
                            <Clock className="w-3 h-3 flex-shrink-0" />
                            <span>{formatEventTime(event)}</span>
                          </div>
                        )}
                        
                        {event.location && (
                          <div className="flex items-center gap-1.5">
                            <MapPin className="w-3 h-3 flex-shrink-0" />
                            <span className="truncate">{event.location}</span>
                          </div>
                        )}
                        
                        {event.description && (
                          <p className="text-xs text-gray-500 dark:text-gray-500 mt-1.5 line-clamp-2">
                            {event.description}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-1 flex-shrink-0">
                      <button
                        onClick={() => openEditEventDrawer(event)}
                        className="p-1.5 text-gray-400 hover:text-blue-600 dark:hover:text-blue-400 transition-colors"
                        title="Edit event"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => handleDeleteEvent(event.id)}
                        disabled={deletingEventId === event.id}
                        className="p-1.5 text-gray-400 hover:text-red-600 dark:hover:text-red-400 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                        title="Delete event"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </Widget>
  );
}


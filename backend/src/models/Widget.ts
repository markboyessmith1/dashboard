export interface CalendarAccount {
  id?: string; // Unique identifier for this account
  type: 'google' | 'icloud';
  // Google account fields
  accessToken?: string;
  refreshToken?: string;
  // iCloud account fields
  email?: string;
  appSpecificPassword?: string;
  // Shared fields
  calendarIds?: string[];
}

export interface DataSourceConfig {
  type: 'rest' | 'database' | 'filesystem' | 'weather' | 'todoist' | 'googlenews' | 'stock' | 'googlecalendar' | 'icloudcalendar' | 'crypto' | 'skynews' | 'monocle24' | 'notion' | 'llmranking';
  config: Record<string, any> & {
    // Legacy Google Calendar config (for backward compatibility)
    accessToken?: string;
    refreshToken?: string;
    calendarId?: string;
    calendarIds?: string[];
    // New: Multiple account support
    accounts?: CalendarAccount[];
    // Notion config
    favoritePageIds?: string[]; // Pages marked as favorites in widget
  };
}

export interface WidgetPosition {
  x: number;
  y: number;
}

export interface WidgetSize {
  width: number;
  height: number;
}

export interface Widget {
  id?: string; // UUID string
  type: string;
  title: string;
  position: WidgetPosition;
  size: WidgetSize;
  dataSource: DataSourceConfig;
  refreshInterval?: number; // in seconds
  createdAt: Date;
  updatedAt: Date;
}

export function widgetToJSON(widget: Widget): Widget {
  return {
    id: widget.id || '',
    type: widget.type,
    title: widget.title,
    position: widget.position,
    size: widget.size,
    dataSource: widget.dataSource,
    refreshInterval: widget.refreshInterval,
    createdAt: widget.createdAt,
    updatedAt: widget.updatedAt,
  };
}


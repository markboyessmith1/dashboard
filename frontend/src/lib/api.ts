import axios from 'axios';
import { supabase } from './supabase';

const api = axios.create({
  baseURL: '/api',
  headers: {
    'Content-Type': 'application/json',
  },
});

// Add auth token to requests
api.interceptors.request.use(async (config) => {
  const { data: { session } } = await supabase.auth.getSession();
  if (session?.access_token) {
    config.headers.Authorization = `Bearer ${session.access_token}`;
  }
  return config;
});

// Handle 401 responses
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    if (error.response?.status === 401) {
      // Clear session and redirect to login
      await supabase.auth.signOut();
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);

export interface CalendarAccount {
  id?: string;
  type: 'google' | 'icloud';
  email?: string;
  calendarIds?: string[];
}

export interface Widget {
  id: string;
  type: string;
  title: string;
  position: { x: number; y: number };
  size: { width: number; height: number };
  dataSource: {
    type: 'rest' | 'database' | 'filesystem' | 'weather' | 'todoist' | 'googlenews' | 'stock' | 'googlecalendar' | 'icloudcalendar' | 'crypto' | 'skynews' | 'monocle24' | 'notion' | 'llmranking';
    config: Record<string, any>;
  };
  refreshInterval?: number;
  createdAt: string;
  updatedAt: string;
}

export interface Dashboard {
  id: string;
  name?: string;
  layout: { columns: number; rows: number };
  widgets: string[];
  createdAt: string;
  updatedAt: string;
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

export const widgetApi = {
  getAll: (params?: { dashboard?: string }) => {
    const queryParams = params?.dashboard ? { params: { dashboard: params.dashboard } } : {};
    return api.get<Widget[]>('/widgets', queryParams);
  },
  getById: (id: string) => api.get<Widget>(`/widgets/${id}`),
  create: (widget: Omit<Widget, 'id' | 'createdAt' | 'updatedAt'>) => 
    api.post<Widget>('/widgets', widget),
  update: (id: string, widget: Partial<Widget>) => 
    api.put<Widget>(`/widgets/${id}`, widget),
  delete: (id: string) => api.delete(`/widgets/${id}`),
  getData: (id: string) => api.get(`/widgets/${id}/data`),
  createTask: (id: string, content: string, options?: { due?: string; priority?: number; projectId?: string }) =>
    api.post(`/widgets/${id}/tasks`, { content, ...options }),
  toggleTaskCompletion: (id: string, taskId: string, completed: boolean) =>
    api.post(`/widgets/${id}/tasks/${taskId}/toggle`, { completed }),
  updateTaskPriority: (id: string, taskId: string, priority: number) =>
    api.patch(`/widgets/${id}/tasks/${taskId}/priority`, { priority }),
  reorderTasks: (id: string, taskIds: string[]) =>
    api.post(`/widgets/${id}/tasks/reorder`, { taskIds }),
  createEvent: (id: string, eventData: {
    summary: string;
    description?: string;
    start: { dateTime?: string; date?: string; timeZone?: string };
    end: { dateTime?: string; date?: string; timeZone?: string };
    location?: string;
    attendees?: Array<{ email: string }>;
  }) => api.post(`/widgets/${id}/events`, eventData),
  updateEvent: (id: string, eventId: string, eventData: {
    summary?: string;
    description?: string;
    start?: { dateTime?: string; date?: string; timeZone?: string };
    end?: { dateTime?: string; date?: string; timeZone?: string };
    location?: string;
    attendees?: Array<{ email: string }>;
  }) => api.put(`/widgets/${id}/events/${eventId}`, eventData),
  deleteEvent: (id: string, eventId: string) =>
    api.delete(`/widgets/${id}/events/${eventId}`),
  listCalendars: (id: string) =>
    api.get<Array<{ id: string; summary: string; description?: string; primary?: boolean }>>(`/widgets/${id}/calendars`),
  addCalendarByEmail: (id: string, email: string) =>
    api.post<{ calendarId: string; summary: string }>(`/widgets/${id}/calendars/add`, { email }),
  listAccounts: (id: string) =>
    api.get<CalendarAccount[]>(`/widgets/${id}/accounts`),
  addAccount: (id: string, account: CalendarAccount) =>
    api.post<CalendarAccount>(`/widgets/${id}/accounts`, account),
  removeAccount: (id: string, accountId: string) =>
    api.delete(`/widgets/${id}/accounts/${accountId}`),
  listICloudCalendars: (id: string, accountId: string) =>
    api.get<Array<{ id: string; summary: string; description?: string; primary?: boolean }>>(`/widgets/${id}/accounts/${accountId}/calendars`),
  updateAccountCalendarIds: (id: string, accountId: string, calendarIds: string[]) =>
    api.put<CalendarAccount>(`/widgets/${id}/accounts/${accountId}`, { calendarIds }),
  createPage: (id: string, parentPageId?: string) =>
    api.post<NotionPage>(`/widgets/${id}/pages`, { parentPageId }),
};

export const authApi = {
  addICloudAccount: (widgetId: string, email: string, appSpecificPassword: string) =>
    api.post<{ success: boolean; account: CalendarAccount }>('/auth/icloud', { widgetId, email, appSpecificPassword }),
};

export const dashboardApi = {
  get: (params?: { name?: string }) => {
    const queryParams = params?.name ? { params: { name: params.name } } : {};
    return api.get<Dashboard>('/dashboard', queryParams);
  },
  getByName: (name: string) => api.get<Dashboard>('/dashboard', { params: { name } }),
  update: (dashboard: Partial<Dashboard>, params?: { name?: string }) => {
    const queryParams = params?.name ? { params: { name: params.name } } : {};
    return api.put<Dashboard>('/dashboard', dashboard, queryParams);
  },
};

export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

export const chatApi = {
  sendMessage: (message: string, conversationHistory?: ChatMessage[]) =>
    api.post<{ response: string; error?: string }>('/chat', { message, conversationHistory }),
};

export default api;


import axios from 'axios';

const api = axios.create({
  baseURL: '/api',
  headers: {
    'Content-Type': 'application/json',
  },
});

export interface Widget {
  id: string;
  type: string;
  title: string;
  position: { x: number; y: number };
  size: { width: number; height: number };
  dataSource: {
    type: 'rest' | 'database' | 'filesystem' | 'weather';
    config: Record<string, any>;
  };
  refreshInterval?: number;
  createdAt: string;
  updatedAt: string;
}

export interface Dashboard {
  id: string;
  layout: { columns: number; rows: number };
  widgets: string[];
  createdAt: string;
  updatedAt: string;
}

export const widgetApi = {
  getAll: () => api.get<Widget[]>('/widgets'),
  getById: (id: string) => api.get<Widget>(`/widgets/${id}`),
  create: (widget: Omit<Widget, 'id' | 'createdAt' | 'updatedAt'>) => 
    api.post<Widget>('/widgets', widget),
  update: (id: string, widget: Partial<Widget>) => 
    api.put<Widget>(`/widgets/${id}`, widget),
  delete: (id: string) => api.delete(`/widgets/${id}`),
  getData: (id: string) => api.get(`/widgets/${id}/data`),
};

export const dashboardApi = {
  get: () => api.get<Dashboard>('/dashboard'),
  update: (dashboard: Partial<Dashboard>) => 
    api.put<Dashboard>('/dashboard', dashboard),
};

export default api;


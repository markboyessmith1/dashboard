export interface GridLayout {
  columns: number;
  rows: number;
}

export interface Dashboard {
  id?: string; // UUID string
  name?: string; // Dashboard name (e.g., "home", "ai")
  layout: GridLayout;
  widgets: string[]; // Array of widget IDs
  createdAt: Date;
  updatedAt: Date;
}

export function dashboardToJSON(dashboard: Dashboard): Dashboard {
  return {
    id: dashboard.id || '',
    name: dashboard.name,
    layout: dashboard.layout,
    widgets: dashboard.widgets,
    createdAt: dashboard.createdAt,
    updatedAt: dashboard.updatedAt,
  };
}



import { ObjectId } from 'mongodb';

export interface GridLayout {
  columns: number;
  rows: number;
}

export interface Dashboard {
  _id?: ObjectId;
  id?: string;
  layout: GridLayout;
  widgets: string[]; // Array of widget IDs
  createdAt: Date;
  updatedAt: Date;
}

export function dashboardToJSON(dashboard: Dashboard): Omit<Dashboard, '_id'> & { id: string } {
  return {
    id: dashboard._id?.toString() || dashboard.id || '',
    layout: dashboard.layout,
    widgets: dashboard.widgets,
    createdAt: dashboard.createdAt,
    updatedAt: dashboard.updatedAt,
  };
}


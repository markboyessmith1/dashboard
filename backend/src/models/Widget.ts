import { ObjectId } from 'mongodb';

export interface DataSourceConfig {
  type: 'rest' | 'database' | 'filesystem' | 'weather';
  config: Record<string, any>;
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
  _id?: ObjectId;
  id?: string;
  type: string;
  title: string;
  position: WidgetPosition;
  size: WidgetSize;
  dataSource: DataSourceConfig;
  refreshInterval?: number; // in seconds
  createdAt: Date;
  updatedAt: Date;
}

export function widgetToJSON(widget: Widget): Omit<Widget, '_id'> & { id: string } {
  return {
    id: widget._id?.toString() || widget.id || '',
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


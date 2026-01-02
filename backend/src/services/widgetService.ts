import { ObjectId } from 'mongodb';
import { getDatabase } from '../config/database';
import { Widget, widgetToJSON } from '../models/Widget';
import { dataSourceService } from './dataSourceService';

export class WidgetService {
  async getAllWidgets(): Promise<Omit<Widget, '_id'>[]> {
    const db = getDatabase();
    const widgets = await db.collection<Widget>('widgets').find({}).toArray();
    return widgets.map(widgetToJSON);
  }

  async getWidgetById(id: string): Promise<Omit<Widget, '_id'> | null> {
    const db = getDatabase();
    const widget = await db.collection<Widget>('widgets').findOne({ _id: new ObjectId(id) });
    return widget ? widgetToJSON(widget) : null;
  }

  async createWidget(widgetData: Omit<Widget, '_id' | 'createdAt' | 'updatedAt'>): Promise<Omit<Widget, '_id'>> {
    const db = getDatabase();
    const now = new Date();
    const widget: Widget = {
      ...widgetData,
      createdAt: now,
      updatedAt: now,
    };
    
    const result = await db.collection<Widget>('widgets').insertOne(widget);
    const created = await db.collection<Widget>('widgets').findOne({ _id: result.insertedId });
    return created ? widgetToJSON(created) : widgetToJSON(widget);
  }

  async updateWidget(id: string, updates: Partial<Widget>): Promise<Omit<Widget, '_id'> | null> {
    const db = getDatabase();
    const updateData = {
      ...updates,
      updatedAt: new Date(),
    };
    
    await db.collection<Widget>('widgets').updateOne(
      { _id: new ObjectId(id) },
      { $set: updateData }
    );
    
    return this.getWidgetById(id);
  }

  async deleteWidget(id: string): Promise<boolean> {
    const db = getDatabase();
    const result = await db.collection<Widget>('widgets').deleteOne({ _id: new ObjectId(id) });
    return result.deletedCount > 0;
  }

  async getWidgetData(id: string): Promise<any> {
    const widget = await this.getWidgetById(id);
    if (!widget) {
      throw new Error('Widget not found');
    }

    const result = await dataSourceService.fetchData(widget.dataSource);
    if (result.error) {
      throw new Error(result.error);
    }

    return result.data;
  }
}

export const widgetService = new WidgetService();


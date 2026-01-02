import { ComponentType } from 'react';
import { Widget } from './Widget';
import { WeatherWidget } from './WeatherWidget';
import { Widget as WidgetType } from '@/lib/api';

export interface WidgetComponentProps {
  widget: WidgetType;
}

type WidgetComponent = ComponentType<WidgetComponentProps>;

const widgetComponents: Record<string, WidgetComponent> = {
  weather: WeatherWidget,
};

export function registerWidget(type: string, component: WidgetComponent) {
  widgetComponents[type] = component;
}

export function getWidgetComponent(type: string): WidgetComponent | null {
  return widgetComponents[type] || null;
}

export function WidgetRegistry({ widget }: WidgetComponentProps) {
  const Component = getWidgetComponent(widget.type);
  
  if (!Component) {
    return (
      <Widget title={widget.title} error={new Error(`Unknown widget type: ${widget.type}`)}>
        <div className="text-sm text-gray-500">
          Widget type "{widget.type}" is not registered.
        </div>
      </Widget>
    );
  }
  
  return <Component widget={widget} />;
}


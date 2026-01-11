import type { ComponentType } from 'react';
import { Widget } from './Widget';
import { WeatherWidget } from './WeatherWidget';
import { TodoistWidget } from './TodoistWidget';
import { GoogleNewsWidget } from './GoogleNewsWidget';
import { StockTickerWidget } from './StockTickerWidget';
import { GoogleCalendarWidget } from './GoogleCalendarWidget';
import { CryptoWidget } from './CryptoWidget';
import { SkyNewsWidget } from './SkyNewsWidget';
import { Monocle24Widget } from './Monocle24Widget';
import { NotionWidget } from './NotionWidget';
import { LLMRankingWidget } from './LLMRankingWidget';
import type { Widget as WidgetType } from '@/lib/api';

export interface WidgetComponentProps {
  widget: WidgetType;
}

type WidgetComponent = ComponentType<WidgetComponentProps>;

const widgetComponents: Record<string, WidgetComponent> = {
  weather: WeatherWidget,
  todoist: TodoistWidget,
  googlenews: GoogleNewsWidget,
  stockticker: StockTickerWidget,
  googlecalendar: GoogleCalendarWidget,
  crypto: CryptoWidget,
  skynews: SkyNewsWidget,
  monocle24: Monocle24Widget,
  notion: NotionWidget,
  llmranking: LLMRankingWidget,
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


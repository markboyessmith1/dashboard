import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';
import type { Widget } from '@/lib/api';
import { ChatInterface } from '@/components/chat/ChatInterface';
import { Monocle24Widget } from '@/components/widgets/Monocle24Widget';
import { useMonocle24 } from '@/context/Monocle24Context';

interface DashboardProps {
  children?: ReactNode;
  className?: string;
  firstRowWidgets?: Widget[];
  secondRowWidgets?: Widget[];
  thirdRowWidgets?: Widget[];
  monocle24Widget?: Widget;
  renderWidget?: (widget: Widget) => ReactNode;
  loading?: boolean;
  error?: Error | null;
  isEmpty?: boolean;
}


interface PlacedWidget {
  widget: Widget;
  column: number;
  row: number;
  rowSpan: number;
  colSpan?: number;
}

function createCombinedGrid(secondRowWidgets: Widget[], thirdRowWidgets: Widget[], columns: number): PlacedWidget[] {
  const placed: PlacedWidget[] = [];
  
  // Combine widgets from both rows, marking their source row
  const allWidgets = [
    ...(secondRowWidgets || []).map(w => ({ widget: w, sourceRow: 1 })),
    ...(thirdRowWidgets || []).map(w => ({ widget: w, sourceRow: 2 }))
  ];
  
  // Find news widgets (googlenews or skynews) - they should span both rows
  const newsWidgets = allWidgets.filter(item => 
    item.widget.type === 'googlenews' || item.widget.type === 'skynews'
  );
  
  // Place news widgets first (they span rows)
  for (const newsItem of newsWidgets) {
    const desiredX = newsItem.widget.position.x ?? 0;
    const clampedX = Math.max(0, Math.min(desiredX, columns - 1));
    
    placed.push({
      widget: newsItem.widget,
      column: clampedX,
      row: 1,
      rowSpan: 2
    });
  }
  
  // Find calendar widgets (googlecalendar) - grid setup: row start 2 / column start 2 / row end 3 / column end 2
  // This means: row 2, column 2, row span 1, column span 1
  const calendarWidgets = allWidgets.filter(item => 
    item.widget.type === 'googlecalendar'
  );
  
  // Place calendar widgets with explicit grid positioning
  for (const calendarItem of calendarWidgets) {
    // Grid: row start 2, column start 2, row end 3, column end 2
    // In combined grid: row 2 (which is sourceRow 2, thirdRowWidgets), column 1 (x: 1)
    // Row span: 3 - 2 = 1, Column span: 2 - 2 = 0, but that doesn't make sense, so use 1
    placed.push({
      widget: calendarItem.widget,
      column: 1, // column 2 in grid (x: 1)
      row: 2, // row 2 in combined grid (sourceRow 2)
      rowSpan: 1, // row end 3 - row start 2 = 1
      colSpan: 1 // column end 2 - column start 2 = 0, but use 1 for single column
    });
  }
  
  // Group remaining widgets by column
  const columnMap = new Map<number, typeof allWidgets>();
  
  for (const item of allWidgets) {
    // Skip news widgets and calendar widgets as they're already placed
    if (newsWidgets.some(n => n.widget.id === item.widget.id)) continue;
    if (calendarWidgets.some(c => c.widget.id === item.widget.id)) continue;
    
    const desiredX = item.widget.position.x ?? 0;
    const clampedX = Math.max(0, Math.min(desiredX, columns - 1));
    
    if (!columnMap.has(clampedX)) {
      columnMap.set(clampedX, []);
    }
    columnMap.get(clampedX)!.push(item);
  }
  
  // Process each column
  for (let col = 0; col < columns; col++) {
    const columnItems = columnMap.get(col) || [];
    
    // Sort by source row, then by y position
    columnItems.sort((a, b) => {
      if (a.sourceRow !== b.sourceRow) return a.sourceRow - b.sourceRow;
      const aY = a.widget.position.y ?? 0;
      const bY = b.widget.position.y ?? 0;
      if (aY !== bY) return aY - bY;
      return a.widget.id.localeCompare(b.widget.id);
    });
    
    // Place widgets in their respective rows
    for (const item of columnItems) {
      placed.push({
        widget: item.widget,
        column: col,
        row: item.sourceRow,
        rowSpan: 1
      });
    }
  }
  
  return placed;
}

function renderCombinedGrid(placedWidgets: PlacedWidget[], renderWidget: (widget: Widget) => ReactNode): ReactNode[] {
  // Render widgets with explicit grid positioning
  // CSS Grid will automatically stack widgets in the same column but different rows
  return placedWidgets.map((placed) => {
    const gridColumnStart = placed.column + 1;
    const gridColumnEnd = placed.column + (placed.colSpan ?? 1) + 1;
    const gridRowStart = placed.row;
    const gridRowEnd = placed.row + placed.rowSpan;
    
    return (
      <div
        key={placed.widget.id}
        className="h-full min-h-0"
        style={{
          gridColumn: `${gridColumnStart} / ${gridColumnEnd}`,
          gridRow: `${gridRowStart} / ${gridRowEnd}`
        }}
      >
        {renderWidget(placed.widget)}
      </div>
    );
  });
}

interface ColumnGroup {
  columnIndex: number;
  widgets: Widget[];
}

function createGridRow(widgets: Widget[], columns: number): ColumnGroup[] {
  // Group widgets by their x position (column)
  const columnMap = new Map<number, Widget[]>();
  
  for (const widget of widgets) {
    const desiredX = widget.position.x ?? 0;
    const clampedX = Math.max(0, Math.min(desiredX, columns - 1));
    
    if (!columnMap.has(clampedX)) {
      columnMap.set(clampedX, []);
    }
    columnMap.get(clampedX)!.push(widget);
  }
  
  // Convert to array and sort widgets within each column by y position, then by id
  const columnGroups: ColumnGroup[] = [];
  for (let col = 0; col < columns; col++) {
    const columnWidgets = columnMap.get(col) || [];
    // Sort widgets in column by y position (for stacking order), then by id
    columnWidgets.sort((a, b) => {
      const aY = a.position.y ?? 0;
      const bY = b.position.y ?? 0;
      if (aY !== bY) return aY - bY;
      return a.id.localeCompare(b.id);
    });
    
    if (columnWidgets.length > 0) {
      columnGroups.push({ columnIndex: col, widgets: columnWidgets });
    }
  }
  
  return columnGroups;
}

function renderGridRow(columnGroups: ColumnGroup[], columns: number, renderWidget: (widget: Widget) => ReactNode): ReactNode[] {
  const result: ReactNode[] = [];
  
  // Render each column
  for (let col = 0; col < columns; col++) {
    const group = columnGroups.find(g => g.columnIndex === col);
    
    if (group && group.widgets.length > 0) {
      // Stack widgets vertically in this column
      result.push(
        <div 
          key={`col-${col}`}
          className="flex flex-col gap-[20px] min-h-0"
          style={{ 
            gridColumn: `${col + 1} / ${col + 2}` 
          }}
        >
          {group.widgets.map((widget) => (
            <div key={widget.id} className="flex-1 min-h-0">
              {renderWidget(widget)}
            </div>
          ))}
        </div>
      );
    } else {
      // Empty column placeholder to maintain grid structure
      result.push(
        <div 
          key={`col-${col}-empty`}
          style={{ 
            gridColumn: `${col + 1} / ${col + 2}` 
          }}
        />
      );
    }
  }
  
  return result;
}

export function Dashboard({ children, firstRowWidgets, secondRowWidgets, thirdRowWidgets, monocle24Widget: monocle24WidgetProp, renderWidget, loading, error, isEmpty, className }: DashboardProps) {
  // Get monocle24Widget from context (constant across all dashboards)
  const { monocle24Widget: monocle24WidgetFromContext } = useMonocle24();
  const monocle24Widget = monocle24WidgetProp ?? monocle24WidgetFromContext;
  
  // Create grids for each row
  const firstRowPlaced = firstRowWidgets ? createGridRow(firstRowWidgets, 4) : [];
  const combinedRowsPlaced = (secondRowWidgets || thirdRowWidgets) 
    ? createCombinedGrid(secondRowWidgets || [], thirdRowWidgets || [], 3) 
    : [];
  
  // Handle loading/error/empty states
  const backgroundStyle = {
    backgroundImage: 'url(/dashboard-background.jpg)',
    backgroundSize: 'cover',
    backgroundPosition: 'center',
    backgroundRepeat: 'no-repeat',
  };

  if (loading) {
    return (
      <div 
        className={cn(
          "flex-1 overflow-hidden p-6 h-full relative rounded-[20px]",
          className
        )}
        style={{
          ...backgroundStyle,
          display: 'grid',
          gridTemplateRows: 'auto 1fr',
          gap: '20px',
        }}
      >
        <div 
          className="flex-shrink-0 pb-2 h-[50px] flex items-center justify-between gap-4"
          style={{ gridColumn: '1 / -1' }}
        >
          <div className="flex-1 flex items-center">
            <ChatInterface />
          </div>
          {monocle24Widget && (
            <div className="flex-shrink-0 flex items-center">
              <Monocle24Widget widget={monocle24Widget} compact={true} />
            </div>
          )}
        </div>
        <div className="flex items-center justify-center" style={{ gridColumn: '1 / -1' }}>
          <div className="text-gray-500 dark:text-gray-400">Loading widgets...</div>
        </div>
      </div>
    );
  }
  
  if (error) {
    return (
      <div 
        className={cn(
          "flex-1 overflow-hidden p-6 h-full relative rounded-xl",
          className
        )}
        style={{
          ...backgroundStyle,
          display: 'grid',
          gridTemplateRows: 'auto 1fr',
          gap: '20px',
        }}
      >
        <div 
          className="flex-shrink-0 pb-2 h-[50px] flex items-center justify-between gap-4"
          style={{ gridColumn: '1 / -1' }}
        >
          <div className="flex-1 flex items-center">
            <ChatInterface />
          </div>
          {monocle24Widget && (
            <div className="flex-shrink-0 flex items-center">
              <Monocle24Widget widget={monocle24Widget} compact={true} />
            </div>
          )}
        </div>
        <div className="flex items-center justify-center" style={{ gridColumn: '1 / -1' }}>
          <div className="text-red-600 dark:text-red-400">Error: {error.message}</div>
        </div>
      </div>
    );
  }
  
  if (isEmpty) {
    return (
      <div 
        className={cn(
          "flex-1 overflow-hidden p-6 h-full relative rounded-xl",
          className
        )}
        style={{
          ...backgroundStyle,
          display: 'grid',
          gridTemplateRows: 'auto 1fr',
          gap: '20px',
        }}
      >
        <div 
          className="flex-shrink-0 pb-2 h-[50px] flex items-center justify-between gap-4"
          style={{ gridColumn: '1 / -1' }}
        >
          <div className="flex-1 flex items-center">
            <ChatInterface />
          </div>
          {monocle24Widget && (
            <div className="flex-shrink-0 flex items-center">
              <Monocle24Widget widget={monocle24Widget} compact={true} />
            </div>
          )}
        </div>
        <div className="flex items-center justify-center" style={{ gridColumn: '1 / -1' }}>
          <div className="text-center">
            <p className="text-gray-500 dark:text-gray-400 mb-4">No widgets configured</p>
            <p className="text-sm text-gray-400 dark:text-gray-500">Add widgets to get started</p>
          </div>
        </div>
      </div>
    );
  }
  
  return (
    <div 
      className={cn(
        "flex-1 overflow-hidden p-6 h-full relative rounded-xl",
        className
      )}
      style={{
        backgroundImage: 'url(/dashboard-background.jpg)',
        backgroundSize: 'cover',
        backgroundPosition: 'center',
        backgroundRepeat: 'no-repeat',
        display: 'grid',
        gridTemplateRows: 'auto 1fr 1fr',
        gap: '20px',
      }}
    >
      {/* Header with Chat interface and Monocle24 widget - spans all columns */}
      <div 
        className="flex-shrink-0 pb-2 h-[50px] flex items-center justify-between gap-4"
        style={{ gridColumn: '1 / -1' }}
      >
        <div className="flex-1 flex items-center">
          <ChatInterface />
        </div>
        {monocle24Widget && (
          <div className="flex-shrink-0 flex items-center">
            <Monocle24Widget widget={monocle24Widget} compact={true} />
          </div>
        )}
      </div>

      {/* First row: 1fr, 4 columns */}
      <div 
        className="grid grid-cols-4 gap-[20px] items-stretch min-h-0"
        style={{ gridColumn: '1 / -1' }}
      >
        {firstRowWidgets && renderWidget
          ? renderGridRow(firstRowPlaced, 4, renderWidget)
          : (children && Array.isArray(children) ? children.slice(0, 4) : null)}
      </div>
      
      {/* Combined rows 2 and 3: 3fr, 3 columns, 2 rows */}
      <div 
        className="grid grid-cols-3 gap-[20px] items-stretch min-h-0" 
        style={{ 
          gridColumn: '1 / -1',
          gridTemplateRows: '1fr 1fr' 
        }}
      >
        {combinedRowsPlaced.length > 0 && renderWidget
          ? renderCombinedGrid(combinedRowsPlaced, renderWidget)
          : (children && Array.isArray(children) ? children.slice(4) : null)}
      </div>
    </div>
  );
}


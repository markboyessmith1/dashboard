import { useEffect, useState } from 'react';
import { Dashboard } from '@/components/layout/Dashboard';
import { WidgetRegistry } from '@/components/widgets/WidgetRegistry';
import { widgetApi, dashboardApi } from '@/lib/api';
import type { Widget } from '@/lib/api';
import { useMonocle24 } from '@/context/Monocle24Context';

export function HomePage() {
  const [widgets, setWidgets] = useState<Widget[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);
  const { setMonocle24Widget } = useMonocle24();

  useEffect(() => {
    fetchWidgets();
  }, []);

  const fetchWidgets = async () => {
    try {
      setLoading(true);
      setError(null);
      const response = await widgetApi.getAll({ dashboard: 'home' });
      let widgetsList = response.data;
      
      // Sort widgets by position (y first, then x) as fallback
      widgetsList = [...widgetsList].sort((a, b) => {
        const aY = a.position.y ?? 0;
        const bY = b.position.y ?? 0;
        if (aY !== bY) return aY - bY;
        return (a.position.x ?? 0) - (b.position.x ?? 0);
      });
      
      // Ensure exactly one Google News widget exists at position {x: 0, y: 1} (bottom row)
      const googleNewsWidgets = widgetsList.filter(w => w.type === 'googlenews');
      
      // #region agent log
      fetch('http://127.0.0.1:7243/ingest/002b75fd-daf8-4504-98ae-f508ca729efa',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'HomePage.tsx:36',message:'HomePage fetchWidgets - Google News widgets check',data:{googleNewsCount:googleNewsWidgets.length,googleNewsWidgets:googleNewsWidgets.map(w=>({id:w.id,title:w.title,position:w.position}))},timestamp:Date.now(),sessionId:'debug-session',runId:'run1',hypothesisId:'H3'})}).catch(()=>{});
      // #endregion
      
      if (googleNewsWidgets.length === 0) {
        // Create Google News widget if none exists
        try {
          const newGoogleNewsWidget = await widgetApi.create({
            type: 'googlenews',
            title: 'Google News',
            position: { x: 0, y: 1 },
            size: { width: 1, height: 2 },
            dataSource: {
              type: 'googlenews',
              config: { topics: ['AI', 'Business', 'Crypto', 'Technology'] },
            },
            refreshInterval: 1800,
          });
          widgetsList = [newGoogleNewsWidget.data, ...widgetsList];
        } catch (createErr) {
          console.error('Failed to create Google News widget:', createErr);
        }
      } else if (googleNewsWidgets.length > 1) {
        // Multiple Google News widgets exist - keep only one
        // Prefer the one at position {x: 0, y: 1}, otherwise keep the first one
        const widgetToKeep = googleNewsWidgets.find(
          w => w.position.x === 0 && w.position.y === 1
        ) || googleNewsWidgets[0];
        
        // Delete all other Google News widgets
        const widgetsToDelete = googleNewsWidgets.filter(w => w.id !== widgetToKeep.id);
        for (const widget of widgetsToDelete) {
          try {
            await widgetApi.delete(widget.id);
            widgetsList = widgetsList.filter(w => w.id !== widget.id);
          } catch (deleteErr) {
            console.error(`Failed to delete Google News widget ${widget.id}:`, deleteErr);
          }
        }
        
        // Ensure the kept widget is configured correctly
        const expectedTopics = ['AI', 'Business', 'Crypto', 'Technology'];
        const currentTopics = widgetToKeep.dataSource.config.topics || [];
        const topicsMatch = JSON.stringify(currentTopics.sort()) === JSON.stringify(expectedTopics.sort());
        
        const needsUpdate = 
          widgetToKeep.title !== 'Google News' ||
          widgetToKeep.position.x !== 0 || 
          widgetToKeep.position.y !== 1 ||
          widgetToKeep.size.width !== 1 ||
          widgetToKeep.size.height !== 2 ||
          !widgetToKeep.dataSource.config.topics ||
          !topicsMatch;
        
        if (needsUpdate) {
          try {
            const updatedWidget = await widgetApi.update(widgetToKeep.id, {
              title: 'Google News',
              position: { x: 0, y: 1 },
              size: { width: 1, height: 2 },
              dataSource: {
                ...widgetToKeep.dataSource,
                config: { topics: expectedTopics },
              },
            });
            widgetsList = widgetsList.map(w => 
              w.id === widgetToKeep.id ? updatedWidget.data : w
            );
          } catch (updateErr) {
            console.error('Failed to update Google News widget:', updateErr);
          }
        }
      } else {
        // Exactly one Google News widget exists - ensure it's configured correctly
        const googleNewsWidget = googleNewsWidgets[0];
        const expectedTopics = ['AI', 'Business', 'Crypto', 'Technology'];
        const currentTopics = googleNewsWidget.dataSource.config.topics || [];
        const topicsMatch = JSON.stringify([...currentTopics].sort()) === JSON.stringify([...expectedTopics].sort());
        
        const needsUpdate = 
          googleNewsWidget.title !== 'Google News' ||
          googleNewsWidget.position.x !== 0 || 
          googleNewsWidget.position.y !== 1 ||
          googleNewsWidget.size.width !== 1 ||
          googleNewsWidget.size.height !== 2 ||
          !googleNewsWidget.dataSource.config.topics ||
          !topicsMatch;
        
        // #region agent log
        if (needsUpdate) {
          fetch('http://127.0.0.1:7243/ingest/002b75fd-daf8-4504-98ae-f508ca729efa',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'HomePage.tsx:121',message:'HomePage fetchWidgets - updating Google News widget',data:{widgetId:googleNewsWidget.id,currentTitle:googleNewsWidget.title,needsTitleUpdate:googleNewsWidget.title !== 'Google News',position:googleNewsWidget.position,needsUpdate},timestamp:Date.now(),sessionId:'debug-session',runId:'post-fix',hypothesisId:'H4'})}).catch(()=>{});
        }
        // #endregion
        
        if (needsUpdate) {
          try {
            const updatedWidget = await widgetApi.update(googleNewsWidget.id, {
              title: 'Google News',
              position: { x: 0, y: 1 },
              size: { width: 1, height: 2 },
              dataSource: {
                ...googleNewsWidget.dataSource,
                config: { topics: expectedTopics },
              },
            });
            widgetsList = widgetsList.map(w => 
              w.id === googleNewsWidget.id ? updatedWidget.data : w
            );
            // #region agent log
            fetch('http://127.0.0.1:7243/ingest/002b75fd-daf8-4504-98ae-f508ca729efa',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({location:'HomePage.tsx:138',message:'HomePage fetchWidgets - Google News widget updated',data:{widgetId:googleNewsWidget.id,newTitle:updatedWidget.data.title},timestamp:Date.now(),sessionId:'debug-session',runId:'post-fix',hypothesisId:'H4'})}).catch(()=>{});
            // #endregion
          } catch (updateErr) {
            console.error('Failed to update Google News widget:', updateErr);
          }
        }
      }
      
      // Ensure exactly one weather widget exists at position {x: 0, y: 0} (first row, first column)
      const weatherWidgets = widgetsList.filter(w => w.type === 'weather');
      
      if (weatherWidgets.length === 0) {
        // Create weather widget if none exists
        try {
          const newWeatherWidget = await widgetApi.create({
            type: 'weather',
            title: 'Weather',
            position: { x: 0, y: 0 },
            size: { width: 1, height: 1 },
            dataSource: {
              type: 'weather',
              config: { locations: ['York', 'London'] },
            },
            refreshInterval: 300,
          });
          widgetsList = [newWeatherWidget.data, ...widgetsList];
        } catch (createErr) {
          console.error('Failed to create weather widget:', createErr);
        }
      } else if (weatherWidgets.length > 1) {
        // Multiple weather widgets exist - keep only one
        // Prefer the one at position {x: 0, y: 0}, otherwise keep the first one
        const widgetToKeep = weatherWidgets.find(
          w => w.position.x === 0 && w.position.y === 0
        ) || weatherWidgets[0];
        
        // Delete all other weather widgets
        const widgetsToDelete = weatherWidgets.filter(w => w.id !== widgetToKeep.id);
        for (const widget of widgetsToDelete) {
          try {
            await widgetApi.delete(widget.id);
            widgetsList = widgetsList.filter(w => w.id !== widget.id);
          } catch (deleteErr) {
            console.error(`Failed to delete weather widget ${widget.id}:`, deleteErr);
          }
        }
        
        // Ensure the kept widget is configured correctly
        const needsUpdate = 
          widgetToKeep.position.x !== 0 || 
          widgetToKeep.position.y !== 0 ||
          widgetToKeep.size.width !== 1 ||
          !widgetToKeep.dataSource.config.locations ||
          JSON.stringify(widgetToKeep.dataSource.config.locations) !== JSON.stringify(['York', 'London']);
        
        if (needsUpdate) {
          try {
            const updatedWidget = await widgetApi.update(widgetToKeep.id, {
              position: { x: 0, y: 0 },
              size: { width: 1, height: widgetToKeep.size.height || 1 },
              dataSource: {
                ...widgetToKeep.dataSource,
                config: { locations: ['York', 'London'] },
              },
            });
            widgetsList = widgetsList.map(w => 
              w.id === widgetToKeep.id ? updatedWidget.data : w
            );
          } catch (updateErr) {
            console.error('Failed to update weather widget:', updateErr);
          }
        }
      } else {
        // Exactly one weather widget exists - ensure it's configured correctly
        const weatherWidget = weatherWidgets[0];
        const needsUpdate = 
          weatherWidget.position.x !== 0 || 
          weatherWidget.position.y !== 0 ||
          weatherWidget.size.width !== 1 ||
          !weatherWidget.dataSource.config.locations ||
          JSON.stringify(weatherWidget.dataSource.config.locations) !== JSON.stringify(['York', 'London']);
        
        if (needsUpdate) {
          try {
            const updatedWidget = await widgetApi.update(weatherWidget.id, {
              position: { x: 0, y: 0 },
              size: { width: 1, height: weatherWidget.size.height || 1 },
              dataSource: {
                ...weatherWidget.dataSource,
                config: { locations: ['York', 'London'] },
              },
            });
            widgetsList = widgetsList.map(w => 
              w.id === weatherWidget.id ? updatedWidget.data : w
            );
          } catch (updateErr) {
            console.error('Failed to update weather widget:', updateErr);
          }
        }
      }
      
      // Delete any existing single FTSE and SPY stock ticker widgets (but keep multi-index widget)
      const stockTickersToDelete = widgetsList.filter(w => 
        w.type === 'stockticker' && 
        (w.dataSource?.config?.symbol === 'SPY' || 
         (w.dataSource?.config?.symbol === '^FTSE' && !Array.isArray(w.dataSource?.config?.symbols)))
      );

      for (const widget of stockTickersToDelete) {
        try {
          await widgetApi.delete(widget.id);
          widgetsList = widgetsList.filter(w => w.id !== widget.id);
        } catch (deleteErr) {
          console.error(`Failed to delete stock ticker widget ${widget.id}:`, deleteErr);
        }
      }
      
      // Ensure exactly one multi-index stock ticker widget exists
      // Check for widgets with symbols array containing FTSE (multi-index format)
      const multiIndexWidgets = widgetsList.filter(w => 
        w.type === 'stockticker' && 
        Array.isArray(w.dataSource?.config?.symbols) && 
        w.dataSource.config.symbols.includes('^FTSE')
      );
      
      if (multiIndexWidgets.length === 0) {
        // Create multi-index stock ticker widget if none exists
        try {
          const newFtseWidget = await widgetApi.create({
            type: 'stockticker',
            title: 'Major Indices',
            position: { x: 1, y: 0 },
            size: { width: 1, height: 1 },
            dataSource: {
              type: 'stock',
              config: { symbols: ['^FTSE', '^IXIC', '^GSPC'] },
            },
            refreshInterval: 60,
          });
          widgetsList = [newFtseWidget.data, ...widgetsList];
        } catch (createErr) {
          console.error('Failed to create multi-index stock ticker widget:', createErr);
        }
      } else if (multiIndexWidgets.length > 1) {
        // Multiple multi-index widgets exist - keep only one at position (1,0)
        const widgetToKeep = multiIndexWidgets.find(
          w => w.position.x === 1 && w.position.y === 0
        ) || multiIndexWidgets[0];
        
        // Delete all other multi-index widgets
        const widgetsToDelete = multiIndexWidgets.filter(w => w.id !== widgetToKeep.id);
        for (const widget of widgetsToDelete) {
          try {
            await widgetApi.delete(widget.id);
            widgetsList = widgetsList.filter(w => w.id !== widget.id);
          } catch (deleteErr) {
            console.error(`Failed to delete multi-index widget ${widget.id}:`, deleteErr);
          }
        }
        
        // Ensure the kept widget is configured correctly
        const expectedSymbols = ['^FTSE', '^IXIC', '^GSPC'];
        const currentSymbols = Array.isArray(widgetToKeep.dataSource?.config?.symbols) 
          ? widgetToKeep.dataSource.config.symbols 
          : [];
        const symbolsMatch = JSON.stringify([...currentSymbols].sort()) === JSON.stringify([...expectedSymbols].sort());
        
        const needsUpdate = 
          widgetToKeep.position.x !== 1 || 
          widgetToKeep.position.y !== 0 ||
          widgetToKeep.size.width !== 1 ||
          !symbolsMatch ||
          widgetToKeep.title !== 'Major Indices';
        
        if (needsUpdate) {
          try {
            const updatedWidget = await widgetApi.update(widgetToKeep.id, {
              position: { x: 1, y: 0 },
              size: { width: 1, height: 1 },
              title: 'Major Indices',
              dataSource: {
                ...widgetToKeep.dataSource,
                config: { 
                  ...widgetToKeep.dataSource.config,
                  symbols: ['^FTSE', '^IXIC', '^GSPC'],
                  symbol: undefined, // Remove old symbol field
                },
              },
              refreshInterval: 60,
            });
            widgetsList = widgetsList.map(w => 
              w.id === widgetToKeep.id ? updatedWidget.data : w
            );
          } catch (updateErr) {
            console.error('Failed to update multi-index stock ticker widget:', updateErr);
          }
        }
      } else {
        // Exactly one multi-index widget exists - ensure it's configured correctly
        const ftseWidget = multiIndexWidgets[0];
        const expectedSymbols = ['^FTSE', '^IXIC', '^GSPC'];
        const currentSymbols = Array.isArray(ftseWidget.dataSource?.config?.symbols) 
          ? ftseWidget.dataSource.config.symbols 
          : [];
        const symbolsMatch = JSON.stringify([...currentSymbols].sort()) === JSON.stringify([...expectedSymbols].sort());
        
        const needsUpdate = 
          ftseWidget.position.x !== 1 || 
          ftseWidget.position.y !== 0 ||
          ftseWidget.size.width !== 1 ||
          !symbolsMatch ||
          ftseWidget.title !== 'Major Indices';
        
        if (needsUpdate) {
          try {
            const updatedWidget = await widgetApi.update(ftseWidget.id, {
              position: { x: 1, y: 0 },
              size: { width: 1, height: 1 },
              title: 'Major Indices',
              dataSource: {
                ...ftseWidget.dataSource,
                config: { 
                  ...ftseWidget.dataSource.config,
                  symbols: ['^FTSE', '^IXIC', '^GSPC'],
                  symbol: undefined, // Remove old symbol field
                },
              },
              refreshInterval: 60,
            });
            widgetsList = widgetsList.map(w => 
              w.id === ftseWidget.id ? updatedWidget.data : w
            );
          } catch (updateErr) {
            console.error('Failed to update multi-index stock ticker widget:', updateErr);
          }
        }
      }
      
      // Ensure exactly one crypto widget exists at position {x: 2, y: 0}
      const cryptoWidgets = widgetsList.filter(w => w.type === 'crypto');
      
      if (cryptoWidgets.length === 0) {
        // Create crypto widget if none exists
        try {
          const newCryptoWidget = await widgetApi.create({
            type: 'crypto',
            title: 'Crypto',
            position: { x: 2, y: 0 },
            size: { width: 1, height: 1 },
            dataSource: {
              type: 'crypto' as const,
              config: { symbols: ['BTC-USD', 'ETH-USD'] },
            },
            refreshInterval: 60,
          });
          widgetsList = [newCryptoWidget.data, ...widgetsList];
        } catch (createErr) {
          console.error('Failed to create crypto widget:', createErr);
        }
      } else if (cryptoWidgets.length > 1) {
        // Multiple crypto widgets exist - keep only one at position (2,0)
        const widgetToKeep = cryptoWidgets.find(
          w => w.position.x === 2 && w.position.y === 0
        ) || cryptoWidgets[0];
        
        // Delete all other crypto widgets
        const widgetsToDelete = cryptoWidgets.filter(w => w.id !== widgetToKeep.id);
        for (const widget of widgetsToDelete) {
          try {
            await widgetApi.delete(widget.id);
            widgetsList = widgetsList.filter(w => w.id !== widget.id);
          } catch (deleteErr) {
            console.error(`Failed to delete crypto widget ${widget.id}:`, deleteErr);
          }
        }
        
        // Ensure the kept widget is configured correctly
        const expectedSymbols = ['BTC-USD', 'ETH-USD'];
        const currentSymbols = Array.isArray(widgetToKeep.dataSource?.config?.symbols) 
          ? widgetToKeep.dataSource.config.symbols 
          : [];
        const symbolsMatch = JSON.stringify([...currentSymbols].sort()) === JSON.stringify([...expectedSymbols].sort());
        
        const needsUpdate = 
          widgetToKeep.position.x !== 2 || 
          widgetToKeep.position.y !== 0 ||
          widgetToKeep.size.width !== 1 ||
          !symbolsMatch;
        
        if (needsUpdate) {
          try {
            const updatedWidget = await widgetApi.update(widgetToKeep.id, {
              position: { x: 2, y: 0 },
              size: { width: 1, height: 1 },
              dataSource: {
                ...widgetToKeep.dataSource,
                config: { 
                  ...widgetToKeep.dataSource.config,
                  symbols: ['BTC-USD', 'ETH-USD'],
                },
              },
              refreshInterval: 60,
            });
            widgetsList = widgetsList.map(w => 
              w.id === widgetToKeep.id ? updatedWidget.data : w
            );
          } catch (updateErr) {
            console.error('Failed to update crypto widget:', updateErr);
          }
        }
      } else {
        // Exactly one crypto widget exists - ensure it's configured correctly
        const cryptoWidget = cryptoWidgets[0];
        const expectedSymbols = ['BTC-USD', 'ETH-USD'];
        const currentSymbols = Array.isArray(cryptoWidget.dataSource?.config?.symbols) 
          ? cryptoWidget.dataSource.config.symbols 
          : [];
        const symbolsMatch = JSON.stringify([...currentSymbols].sort()) === JSON.stringify([...expectedSymbols].sort());
        
        const needsUpdate = 
          cryptoWidget.position.x !== 2 || 
          cryptoWidget.position.y !== 0 ||
          cryptoWidget.size.width !== 1 ||
          !symbolsMatch;
        
        if (needsUpdate) {
          try {
            const updatedWidget = await widgetApi.update(cryptoWidget.id, {
              position: { x: 2, y: 0 },
              size: { width: 1, height: 1 },
              dataSource: {
                ...cryptoWidget.dataSource,
                type: 'crypto' as const,
                config: { 
                  ...cryptoWidget.dataSource.config,
                  symbols: ['BTC-USD', 'ETH-USD'],
                },
              },
              refreshInterval: 60,
            });
            widgetsList = widgetsList.map(w => 
              w.id === cryptoWidget.id ? updatedWidget.data : w
            );
          } catch (updateErr) {
            console.error('Failed to update crypto widget:', updateErr);
          }
        }
      }
      
      // Ensure Sky News widget exists at position {x: 3, y: 0} (first row, fourth column)
      const skyNewsWidgets = widgetsList.filter(w => w.type === 'skynews');
      
      if (skyNewsWidgets.length === 0) {
        // Create Sky News widget if none exists
        try {
          const newSkyNewsWidget = await widgetApi.create({
            type: 'skynews',
            title: 'Sky News Live',
            position: { x: 3, y: 0 },
            size: { width: 1, height: 1 },
            dataSource: {
              type: 'skynews',
              config: {},
            },
            refreshInterval: 3600,
          });
          widgetsList = [newSkyNewsWidget.data, ...widgetsList];
        } catch (createErr) {
          console.error('Failed to create Sky News widget:', createErr);
        }
      } else if (skyNewsWidgets.length > 1) {
        // Multiple Sky News widgets exist - keep only one
        // Prefer the one at position {x: 3, y: 0}, otherwise keep the first one
        const widgetToKeep = skyNewsWidgets.find(
          w => w.position.x === 3 && w.position.y === 0
        ) || skyNewsWidgets[0];
        
        // Delete all other Sky News widgets
        const widgetsToDelete = skyNewsWidgets.filter(w => w.id !== widgetToKeep.id);
        for (const widget of widgetsToDelete) {
          try {
            await widgetApi.delete(widget.id);
            widgetsList = widgetsList.filter(w => w.id !== widget.id);
          } catch (deleteErr) {
            console.error(`Failed to delete Sky News widget ${widget.id}:`, deleteErr);
          }
        }
        
        // Ensure the kept widget is configured correctly
        const needsUpdate = 
          widgetToKeep.position.x !== 3 || 
          widgetToKeep.position.y !== 0 ||
          widgetToKeep.size.width !== 1;
        
        if (needsUpdate) {
          try {
            const updatedWidget = await widgetApi.update(widgetToKeep.id, {
              position: { x: 3, y: 0 },
              size: { width: 1, height: widgetToKeep.size.height || 1 },
            });
            widgetsList = widgetsList.map(w => 
              w.id === widgetToKeep.id ? updatedWidget.data : w
            );
          } catch (updateErr) {
            console.error('Failed to update Sky News widget:', updateErr);
          }
        }
      } else {
        // Exactly one Sky News widget exists - ensure it's configured correctly
        const skyNewsWidget = skyNewsWidgets[0];
        const needsUpdate = 
          skyNewsWidget.position.x !== 3 || 
          skyNewsWidget.position.y !== 0 ||
          skyNewsWidget.size.width !== 1;
        
        if (needsUpdate) {
          try {
            const updatedWidget = await widgetApi.update(skyNewsWidget.id, {
              position: { x: 3, y: 0 },
              size: { width: 1, height: skyNewsWidget.size.height || 1 },
            });
            widgetsList = widgetsList.map(w => 
              w.id === skyNewsWidget.id ? updatedWidget.data : w
            );
          } catch (updateErr) {
            console.error('Failed to update Sky News widget:', updateErr);
          }
        }
      }
      
      // Ensure exactly one Todoist widget exists at position {x: 1, y: 1} (bottom row)
      const todoistWidgets = widgetsList.filter(w => w.type === 'todoist');
      
      if (todoistWidgets.length === 0) {
        // Create Todoist widget if none exists
        try {
          const newTodoistWidget = await widgetApi.create({
            type: 'todoist',
            title: 'Todoist',
            position: { x: 1, y: 1 },
            size: { width: 1, height: 2 },
            dataSource: {
              type: 'todoist',
              config: {},
            },
            refreshInterval: 300,
          });
          widgetsList = [newTodoistWidget.data, ...widgetsList];
        } catch (createErr) {
          console.error('Failed to create Todoist widget:', createErr);
        }
      } else if (todoistWidgets.length > 1) {
        // Multiple Todoist widgets exist - keep only one
        // Prefer the one at position {x: 1, y: 1}, otherwise keep the first one
        const widgetToKeep = todoistWidgets.find(
          w => w.position.x === 1 && w.position.y === 1
        ) || todoistWidgets[0];
        
        // Delete all other Todoist widgets
        const widgetsToDelete = todoistWidgets.filter(w => w.id !== widgetToKeep.id);
        for (const widget of widgetsToDelete) {
          try {
            await widgetApi.delete(widget.id);
            widgetsList = widgetsList.filter(w => w.id !== widget.id);
          } catch (deleteErr) {
            console.error(`Failed to delete Todoist widget ${widget.id}:`, deleteErr);
          }
        }
        
        // Ensure the kept widget is configured correctly
        const needsUpdate = 
          widgetToKeep.position.x !== 1 || 
          widgetToKeep.position.y !== 1 ||
          widgetToKeep.size.width !== 1 ||
          widgetToKeep.size.height !== 2;
        
        if (needsUpdate) {
          try {
            const updatedWidget = await widgetApi.update(widgetToKeep.id, {
              position: { x: 1, y: 1 },
              size: { width: 1, height: 2 },
            });
            widgetsList = widgetsList.map(w => 
              w.id === widgetToKeep.id ? updatedWidget.data : w
            );
          } catch (updateErr) {
            console.error('Failed to update Todoist widget:', updateErr);
          }
        }
      } else {
        // Exactly one Todoist widget exists - ensure it's configured correctly
        const todoistWidget = todoistWidgets[0];
        const needsUpdate = 
          todoistWidget.position.x !== 1 || 
          todoistWidget.position.y !== 1 ||
          todoistWidget.size.width !== 1 ||
          todoistWidget.size.height !== 2;
        
        if (needsUpdate) {
          try {
            const updatedWidget = await widgetApi.update(todoistWidget.id, {
              position: { x: 1, y: 1 },
              size: { width: 1, height: 2 },
            });
            widgetsList = widgetsList.map(w => 
              w.id === todoistWidget.id ? updatedWidget.data : w
            );
          } catch (updateErr) {
            console.error('Failed to update Todoist widget:', updateErr);
          }
        }
      }
      
      // Ensure exactly one Google Calendar widget exists at position {x: 1, y: 2} (grid: row start 2 / column start 2 / row end 3 / column end 2)
      // Grid setup: row start 2, column start 2, row end 3, column end 2
      // Position: x: 1 (column 2), y: 2 (row 2 in combined grid), size: width 1, height 1
      const googleCalendarWidgets = widgetsList.filter(w => w.type === 'googlecalendar');
      
      if (googleCalendarWidgets.length === 0) {
        // Create Google Calendar widget if none exists
        try {
          const newGoogleCalendarWidget = await widgetApi.create({
            type: 'googlecalendar',
            title: 'Google Calendar',
            position: { x: 1, y: 2 },
            size: { width: 1, height: 1 },
            dataSource: {
              type: 'googlecalendar',
              config: {},
            },
            refreshInterval: 300,
          });
          widgetsList = [newGoogleCalendarWidget.data, ...widgetsList];
        } catch (createErr) {
          console.error('Failed to create Google Calendar widget:', createErr);
        }
      } else if (googleCalendarWidgets.length > 1) {
        // Multiple Google Calendar widgets exist - keep only one
        // Prefer the one at position {x: 1, y: 2}, otherwise keep the first one
        const widgetToKeep = googleCalendarWidgets.find(
          w => w.position.x === 1 && w.position.y === 2
        ) || googleCalendarWidgets[0];
        
        // Delete all other Google Calendar widgets
        const widgetsToDelete = googleCalendarWidgets.filter(w => w.id !== widgetToKeep.id);
        for (const widget of widgetsToDelete) {
          try {
            await widgetApi.delete(widget.id);
            widgetsList = widgetsList.filter(w => w.id !== widget.id);
          } catch (deleteErr) {
            console.error(`Failed to delete Google Calendar widget ${widget.id}:`, deleteErr);
          }
        }
        
        // Ensure the kept widget is configured correctly
        const needsUpdate = 
          widgetToKeep.position.x !== 1 || 
          widgetToKeep.position.y !== 2 ||
          widgetToKeep.size.width !== 1 ||
          widgetToKeep.size.height !== 1;
        
        if (needsUpdate) {
          try {
            const updatedWidget = await widgetApi.update(widgetToKeep.id, {
              position: { x: 1, y: 2 },
              size: { width: 1, height: 1 },
            });
            widgetsList = widgetsList.map(w => 
              w.id === widgetToKeep.id ? updatedWidget.data : w
            );
          } catch (updateErr) {
            console.error('Failed to update Google Calendar widget:', updateErr);
          }
        }
      } else {
        // Exactly one Google Calendar widget exists - ensure it's configured correctly
        const googleCalendarWidget = googleCalendarWidgets[0];
        const needsUpdate = 
          googleCalendarWidget.position.x !== 1 || 
          googleCalendarWidget.position.y !== 2 ||
          googleCalendarWidget.size.width !== 1 ||
          googleCalendarWidget.size.height !== 1;
        
        if (needsUpdate) {
          try {
            const updatedWidget = await widgetApi.update(googleCalendarWidget.id, {
              position: { x: 1, y: 2 },
              size: { width: 1, height: 1 },
            });
            widgetsList = widgetsList.map(w => 
              w.id === googleCalendarWidget.id ? updatedWidget.data : w
            );
          } catch (updateErr) {
            console.error('Failed to update Google Calendar widget:', updateErr);
          }
        }
      }
      
      // Ensure exactly one Notion widget exists at position {x: 2, y: 1} (column 3, row 2)
      const notionWidgets = widgetsList.filter(w => w.type === 'notion');
      
      if (notionWidgets.length === 0) {
        // Create Notion widget if none exists
        try {
          const newNotionWidget = await widgetApi.create({
            type: 'notion',
            title: 'Notes',
            position: { x: 2, y: 1 },
            size: { width: 1, height: 1 },
            dataSource: {
              type: 'notion',
              config: {},
            },
            refreshInterval: 600,
          });
          widgetsList = [newNotionWidget.data, ...widgetsList];
        } catch (createErr) {
          console.error('Failed to create Notion widget:', createErr);
        }
      } else if (notionWidgets.length > 1) {
        // Multiple Notion widgets exist - keep only one
        // Prefer the one at position {x: 2, y: 1}, otherwise keep the first one
        const widgetToKeep = notionWidgets.find(
          w => w.position.x === 2 && w.position.y === 1
        ) || notionWidgets[0];
        
        // Delete all other Notion widgets
        const widgetsToDelete = notionWidgets.filter(w => w.id !== widgetToKeep.id);
        for (const widget of widgetsToDelete) {
          try {
            await widgetApi.delete(widget.id);
            widgetsList = widgetsList.filter(w => w.id !== widget.id);
          } catch (deleteErr) {
            console.error(`Failed to delete Notion widget ${widget.id}:`, deleteErr);
          }
        }
        
        // Ensure the kept widget is configured correctly
        const needsUpdate = 
          widgetToKeep.position.x !== 2 || 
          widgetToKeep.position.y !== 1 ||
          widgetToKeep.size.width !== 1 ||
          widgetToKeep.size.height !== 1;
        
        if (needsUpdate) {
          try {
            const updatedWidget = await widgetApi.update(widgetToKeep.id, {
              position: { x: 2, y: 1 },
              size: { width: 1, height: 1 },
            });
            widgetsList = widgetsList.map(w => 
              w.id === widgetToKeep.id ? updatedWidget.data : w
            );
          } catch (updateErr) {
            console.error('Failed to update Notion widget:', updateErr);
          }
        }
      } else {
        // Exactly one Notion widget exists - ensure it's configured correctly
        const notionWidget = notionWidgets[0];
        const needsUpdate = 
          notionWidget.position.x !== 2 || 
          notionWidget.position.y !== 1 ||
          notionWidget.size.width !== 1 ||
          notionWidget.size.height !== 1;
        
        if (needsUpdate) {
          try {
            const updatedWidget = await widgetApi.update(notionWidget.id, {
              position: { x: 2, y: 1 },
              size: { width: 1, height: 1 },
            });
            widgetsList = widgetsList.map(w => 
              w.id === notionWidget.id ? updatedWidget.data : w
            );
          } catch (updateErr) {
            console.error('Failed to update Notion widget:', updateErr);
          }
        }
      }
      
      // Re-sort after any changes
      widgetsList = [...widgetsList].sort((a, b) => {
        const aY = a.position.y ?? 0;
        const bY = b.position.y ?? 0;
        if (aY !== bY) return aY - bY;
        return (a.position.x ?? 0) - (b.position.x ?? 0);
      });
      
      // Ensure all widgets are associated with 'home' dashboard
      try {
        const dashboardResponse = await dashboardApi.getByName('home');
        const dashboard = dashboardResponse.data;
        const widgetIds = widgetsList.map(w => w.id);
        
        // Update dashboard if widget list has changed
        if (dashboard) {
          const currentWidgetIds = dashboard.widgets || [];
          const idsMatch = JSON.stringify([...currentWidgetIds].sort()) === JSON.stringify([...widgetIds].sort());
          
          if (!idsMatch) {
            await dashboardApi.update(
              { widgets: widgetIds },
              { name: 'home' }
            );
          }
        }
      } catch (dashboardErr) {
        console.error('Failed to update home dashboard widgets:', dashboardErr);
      }
      
      // Update monocle24Widget in context
      const monocle24Widget = widgetsList.find(w => w.type === 'monocle24');
      setMonocle24Widget(monocle24Widget);
      
      setWidgets(widgetsList);
    } catch (err: any) {
      // Extract error message from axios response if available
      const errorMessage = err?.response?.data?.error || err?.message || 'Failed to fetch widgets';
      setError(new Error(errorMessage));
    } finally {
      setLoading(false);
    }
  };

  // Filter widgets by row position (backend already filters by dashboard)
  const firstRowFiltered = !loading && !error
    ? widgets.filter(w => 
        (w.position.y ?? 0) === 0 && 
        w.type !== 'monocle24'
      )
    : undefined;
  
  const secondRowFiltered = !loading && !error
    ? widgets.filter(w => 
        (w.position.y ?? 0) === 1 && 
        w.type !== 'monocle24'
      )
    : undefined;

  return (
    <Dashboard
      firstRowWidgets={firstRowFiltered}
      secondRowWidgets={secondRowFiltered}
      thirdRowWidgets={
        !loading && !error
          ? widgets.filter(w => 
              (w.position.y ?? 0) === 2 && 
              w.type !== 'monocle24'
            )
          : undefined
      }
      renderWidget={(widget) => <WidgetRegistry key={widget.id} widget={widget} />}
      loading={loading}
      error={error}
      isEmpty={!loading && !error && widgets.length === 0}
    />
  );
}


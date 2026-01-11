# Architecture Documentation

## System Overview

The Productivity Dashboard is a full-stack application built with React (frontend) and Express.js (backend), using MongoDB for data persistence. The system follows a modular widget-based architecture where each widget can connect to different data sources and render independently.

## High-Level Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                        Frontend (React)                      │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌──────────┐  │
│  │ Sidebar  │  │  TopBar  │  │ Dashboard│  │ Widgets  │  │
│  └──────────┘  └──────────┘  └──────────┘  └──────────┘  │
│       │              │              │              │        │
│       └──────────────┴──────────────┴──────────────┘        │
│                          │                                   │
│                    ┌─────▼─────┐                            │
│                    │ API Client│                            │
│                    └─────┬─────┘                            │
└──────────────────────────┼──────────────────────────────────┘
                           │ HTTP/REST
┌──────────────────────────┼──────────────────────────────────┐
│                    ┌─────▼─────┐                            │
│                    │  Express  │                            │
│                    │    API    │                            │
│                    └─────┬─────┘                            │
│                          │                                   │
│  ┌──────────┐  ┌─────────▼────────┐  ┌──────────┐          │
│  │ Widget   │  │ Data Source      │  │ Dashboard│          │
│  │ Service  │  │ Service          │  │ Service  │          │
│  └────┬─────┘  └─────────┬────────┘  └────┬─────┘          │
│       │                  │                  │                │
│       └──────────────────┴──────────────────┘                │
│                          │                                   │
│                    ┌─────▼─────┐                            │
│                    │  MongoDB  │                            │
│                    └───────────┘                            │
└─────────────────────────────────────────────────────────────┘
```

## Component Architecture

### Frontend Components

#### Layout Components
- **Sidebar** (`components/layout/Sidebar.tsx`)
  - Collapsible navigation panel
  - Icon-based navigation matching Plane design
  - State managed locally with React hooks

- **TopBar** (`components/layout/TopBar.tsx`)
  - Masthead displaying current date
  - Minimalist design with clean typography

- **Dashboard** (`components/layout/Dashboard.tsx`)
  - Grid container for widgets
  - Responsive grid layout (1-4 columns based on screen size)
  - Handles widget rendering and positioning

#### Widget System
- **Widget** (`components/widgets/Widget.tsx`)
  - Base component providing common functionality
  - Handles loading, error, and success states
  - Provides consistent styling and structure

- **WidgetRegistry** (`components/widgets/WidgetRegistry.tsx`)
  - Central registry for widget types
  - Dynamic widget rendering based on type
  - Extensible registration system

- **WeatherWidget** (`components/widgets/WeatherWidget.tsx`)
  - Example widget implementation
  - Demonstrates data fetching and rendering patterns

#### Hooks
- **useWidgetData** (`hooks/useWidgetData.ts`)
  - Custom hook for fetching widget data
  - Supports polling/refresh intervals
  - Handles loading and error states

#### API Client
- **api.ts** (`lib/api.ts`)
  - Axios-based API client
  - Type-safe API methods
  - Centralized error handling

### Backend Architecture

#### Routes Layer
- **widgets.ts** - Widget CRUD operations
- **dashboard.ts** - Dashboard layout management
- **data-sources.ts** - Data source connector endpoints

#### Services Layer
- **widgetService.ts**
  - Business logic for widget operations
  - Database interactions
  - Data fetching orchestration

- **dataSourceService.ts**
  - Abstract data source connector
  - Supports REST APIs, database queries, filesystem, weather
  - Extensible for new data source types

- **weatherService.ts**
  - Example data source implementation
  - Mock weather data (can be extended to real API)

#### Models Layer
- **Widget.ts** - Widget data model and schema
- **Dashboard.ts** - Dashboard layout model and schema

#### Configuration
- **database.ts** - MongoDB connection management

## Data Flow

### Widget Data Fetching Flow

```
User View → Widget Component
    ↓
useWidgetData Hook
    ↓
API Client (axios)
    ↓
Express Route (/api/widgets/:id/data)
    ↓
Widget Service
    ↓
Data Source Service
    ↓
External Data Source / Database
    ↓
Response flows back up the chain
```

### Widget Creation Flow

```
User Action → API Call
    ↓
POST /api/widgets
    ↓
Widget Service
    ↓
MongoDB Insert
    ↓
Return Widget Object
    ↓
Frontend Updates State
    ↓
Widget Renders
```

## Database Schema

### Widget Collection
```typescript
{
  _id: ObjectId,
  type: string,              // Widget type identifier
  title: string,             // Display title
  position: {                // Grid position
    x: number,
    y: number
  },
  size: {                    // Widget dimensions
    width: number,
    height: number
  },
  dataSource: {              // Data source configuration
    type: 'rest' | 'database' | 'filesystem' | 'weather',
    config: Record<string, any>
  },
  refreshInterval?: number,  // Refresh interval in seconds
  createdAt: Date,
  updatedAt: Date
}
```

### Dashboard Collection
```typescript
{
  _id: ObjectId,
  layout: {                  // Grid layout configuration
    columns: number,
    rows: number
  },
  widgets: string[],         // Array of widget IDs
  createdAt: Date,
  updatedAt: Date
}
```

## Extension Points

### Adding New Widget Types

1. Create widget component in `frontend/src/components/widgets/`
2. Register in `WidgetRegistry.tsx`
3. Optionally create backend service if custom data fetching needed
4. Add data source type to `dataSourceService.ts` if new data source type

### Adding New Data Sources

1. Add new type to `DataSourceConfig` interface
2. Implement fetch logic in `dataSourceService.ts`
3. Create service file if complex (like `weatherService.ts`)
4. Update frontend types if needed

## Technology Decisions

### Frontend
- **React 18**: Modern React with hooks for state management
- **Vite**: Fast build tool and dev server
- **TypeScript**: Type safety across the application
- **Tailwind CSS**: Utility-first CSS for rapid styling
- **Axios**: HTTP client with interceptors and error handling

### Backend
- **Express.js**: Minimalist web framework
- **MongoDB**: NoSQL database for flexible schema
- **TypeScript**: Type safety on backend
- **Native MongoDB Driver**: Direct database access without ORM overhead

### Design Patterns
- **Component Composition**: Widgets composed from base components
- **Service Layer**: Business logic separated from routes
- **Repository Pattern**: Database access abstracted through services
- **Hook Pattern**: Reusable data fetching logic

## Security Considerations

- CORS enabled for frontend-backend communication
- Input validation needed for widget configuration
- Data source credentials should be stored securely
- Rate limiting recommended for production
- Authentication/authorization not yet implemented (future enhancement)

## Performance Considerations

- Widget data fetching supports polling intervals
- MongoDB indexes should be added for frequently queried fields
- Frontend uses React's built-in optimization (memoization opportunities)
- API responses can be cached (future enhancement)

## Scalability

- Widget system is horizontally scalable
- MongoDB can be scaled with replica sets or sharding
- Frontend can be deployed as static assets (CDN)
- Backend can be load balanced
- Consider Redis for caching in production







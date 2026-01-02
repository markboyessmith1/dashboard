# Productivity Dashboard

A React-based personal productivity dashboard with a widget system, MongoDB backend, and Express API server. The design follows the Plane dashboard aesthetic with a collapsible left sidebar and top toolbar.

## Features

- **Widget System**: Pluggable widget architecture with data source connectors
- **Data Sources**: Support for REST APIs, database queries, filesystem access, and weather data
- **Minimalist Design**: Clean, uncluttered interface inspired by Plane
- **Collapsible Sidebar**: Left-hand navigation that can be collapsed
- **Top Toolbar**: Masthead with today's date displayed

## Technology Stack

- **Frontend**: React 18, Vite, TypeScript, Tailwind CSS, Shadcn UI
- **Backend**: Express.js, TypeScript, MongoDB
- **State Management**: React hooks
- **HTTP Client**: Axios

## Project Structure

```
dashboard/
├── frontend/          # React frontend application
├── backend/           # Express API server
└── package.json       # Root workspace configuration
```

## Getting Started

### Prerequisites

- Node.js 18+ and npm
- MongoDB (running locally or connection string)

### Installation

1. Install dependencies:
```bash
npm install
```

2. Set up environment variables:
```bash
cd backend
cp .env.example .env
# Edit .env with your MongoDB connection string
```

3. Start MongoDB (if running locally):
```bash
mongod
```

### Development

Run both frontend and backend in development mode:

```bash
npm run dev
```

This will start:
- Frontend on http://localhost:5173
- Backend API on http://localhost:3001

### Building

Build both frontend and backend:

```bash
npm run build
```

## API Endpoints

### Widgets
- `GET /api/widgets` - List all widgets
- `GET /api/widgets/:id` - Get widget by ID
- `POST /api/widgets` - Create widget
- `PUT /api/widgets/:id` - Update widget
- `DELETE /api/widgets/:id` - Delete widget
- `GET /api/widgets/:id/data` - Fetch widget data

### Dashboard
- `GET /api/dashboard` - Get dashboard layout
- `PUT /api/dashboard` - Update dashboard layout

### Data Sources
- `POST /api/data-sources/fetch` - Fetch data from a data source

## Widget Configuration

Widgets are configured with:
- `type`: Widget type (e.g., "weather")
- `title`: Widget display title
- `position`: Grid coordinates (x, y)
- `size`: Widget dimensions (width, height)
- `dataSource`: Data source configuration
  - `type`: "rest" | "database" | "filesystem" | "weather"
  - `config`: Data source specific configuration
- `refreshInterval`: Optional refresh interval in seconds

## Adding New Widgets

1. Create a new widget component in `frontend/src/components/widgets/`
2. Register it in `WidgetRegistry.tsx`
3. Implement the data fetching logic in the backend service if needed

## License

MIT


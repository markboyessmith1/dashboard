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
# Edit .env with your configuration:
# - Supabase database credentials
# - OpenWeatherMap API key (get a free key at https://openweathermap.org/api)
# - OpenAI API key (for ChatGPT chat interface):
#   OPENAI_API_KEY=your_openai_api_key
#   OPENAI_MODEL=gpt-3.5-turbo (optional, defaults to gpt-3.5-turbo)
# - Google OAuth credentials (for Google Calendar widget):
#   GOOGLE_CLIENT_ID=your_client_id
#   GOOGLE_CLIENT_SECRET=your_client_secret
#   GOOGLE_REDIRECT_URI=https://localhost:3001/api/auth/google/callback
#   FRONTEND_URL=https://localhost:5173
```

   **Important for Google OAuth**: The redirect URI must be set to the **backend** URL:
   - ✅ Correct: `https://localhost:3001/api/auth/google/callback`
   - ❌ Wrong: `https://localhost:5173` (this is the frontend URL)
   
   In Google Cloud Console:
   1. Go to [Google Cloud Console](https://console.cloud.google.com/)
   2. Select your project → APIs & Services → Credentials
   3. Edit your OAuth 2.0 Client ID
   4. Add `https://localhost:3001/api/auth/google/callback` to "Authorized redirect URIs"
   5. Save the changes

3. Generate SSL certificates for HTTPS (required):
```bash
cd backend
./scripts/generate-certs.sh
```

   Alternatively, you can manually generate certificates:
   ```bash
   mkdir -p backend/certs
   openssl req -x509 -newkey rsa:4096 -nodes \
     -keyout backend/certs/server.key \
     -out backend/certs/server.crt \
     -days 365 \
     -subj "/CN=localhost" \
     -addext "subjectAltName=DNS:localhost,DNS:*.localhost,IP:127.0.0.1,IP:::1"
   ```

   **Note**: For production, use proper SSL certificates from a trusted Certificate Authority (CA). Self-signed certificates are only for development.

4. Start MongoDB (if running locally):
```bash
mongod
```

### Development

Run both frontend and backend in development mode:

```bash
npm run dev
```

This will start:
- Frontend on https://localhost:5173
- Backend API on https://localhost:3001

**Important**: Your browser will show a security warning for self-signed certificates. This is normal for development. To proceed:

1. When you see the security warning, click "Advanced" or "Show Details"
2. Click "Proceed to localhost" or "Accept the Risk and Continue"
3. You may need to do this for both the frontend (port 5173) and backend (port 3001) URLs

**Troubleshooting**: If you see "ERR_SSL_PROTOCOL_ERROR" or "cannot create secure connection":
- Make sure SSL certificates are generated: `cd backend && npm run generate-certs`
- Verify certificates exist: `ls backend/certs/`
- Restart both frontend and backend servers
- Clear your browser cache and try again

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



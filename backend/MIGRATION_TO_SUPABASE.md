# Migration from MongoDB to Supabase - Complete ✅

## Changes Made

1. ✅ Updated `package.json` - Replaced `mongodb` with `pg` (PostgreSQL client)
2. ✅ Updated `src/config/database.ts` - Changed from MongoDB to Supabase PostgreSQL connection
3. ✅ Updated `src/models/Widget.ts` - Removed MongoDB ObjectId, using UUID strings
4. ✅ Updated `src/models/Dashboard.ts` - Removed MongoDB ObjectId, using UUID strings
5. ✅ Updated `src/services/widgetService.ts` - Converted all MongoDB queries to SQL
6. ✅ Updated `src/routes/dashboard.ts` - Converted all MongoDB queries to SQL
7. ✅ Updated `src/server.ts` - Changed error messages from MongoDB to Supabase
8. ✅ Installed new dependencies (`pg` and `@types/pg`)

## Next Steps

### 1. Create Database Schema in Supabase

Go to your Supabase Dashboard → SQL Editor and run the SQL from `supabase-schema.sql`:

```sql
-- Widgets table
CREATE TABLE IF NOT EXISTS widgets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  type VARCHAR(255) NOT NULL,
  title VARCHAR(255) NOT NULL,
  position JSONB NOT NULL,
  size JSONB NOT NULL,
  data_source JSONB NOT NULL,
  refresh_interval INTEGER,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

-- Dashboards table
CREATE TABLE IF NOT EXISTS dashboards (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  layout JSONB NOT NULL,
  widgets TEXT[] DEFAULT '{}',
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_widgets_created_at ON widgets(created_at);
CREATE INDEX IF NOT EXISTS idx_dashboards_created_at ON dashboards(created_at);

-- Create updated_at trigger function
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Create triggers to auto-update updated_at
CREATE TRIGGER update_widgets_updated_at BEFORE UPDATE ON widgets
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_dashboards_updated_at BEFORE UPDATE ON dashboards
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
```

### 2. (Optional) Create .env file for better security

Create `backend/.env`:

```bash
SUPABASE_DB_HOST=db.pxgeatgafwitbkptkopx.supabase.co
SUPABASE_DB_PORT=5432
SUPABASE_DB_NAME=postgres
SUPABASE_DB_USER=postgres
SUPABASE_DB_PASSWORD=qI18WnndZ779Jb5X
```

Then update `src/config/database.ts` to use `process.env.SUPABASE_DB_HOST` etc. instead of hardcoded values.

### 3. Restart Your Backend Server

```bash
cd backend
npm run dev
```

The server should now connect to Supabase automatically!

## Connection Details

- **Supabase URL**: https://pxgeatgafwitbkptkopx.supabase.co
- **Database Host**: db.pxgeatgafwitbkptkopx.supabase.co
- **Port**: 5432
- **Database**: postgres
- **User**: postgres

## What Changed

- **Database**: MongoDB → PostgreSQL (Supabase)
- **Client Library**: `mongodb` → `pg`
- **ID Type**: MongoDB ObjectId → UUID strings
- **Queries**: MongoDB queries → SQL queries
- **Connection**: Direct MongoDB connection → Supabase PostgreSQL connection with SSL

## Testing

After running the schema and restarting the server, test the API:

```bash
# Health check
curl http://localhost:3001/health

# Get widgets (should return empty array initially)
curl http://localhost:3001/api/widgets

# Get dashboard (should create default dashboard)
curl http://localhost:3001/api/dashboard
```






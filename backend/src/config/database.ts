import { Pool } from 'pg';
import dotenv from 'dotenv';

dotenv.config();

// Require environment variables - fail fast if missing
const SUPABASE_DB_HOST = process.env.SUPABASE_DB_HOST;
const SUPABASE_DB_PORT = process.env.SUPABASE_DB_PORT || '5432';
const SUPABASE_DB_NAME = process.env.SUPABASE_DB_NAME || 'postgres';
const SUPABASE_DB_USER = process.env.SUPABASE_DB_USER;
const SUPABASE_DB_PASSWORD = process.env.SUPABASE_DB_PASSWORD;

// Validate required environment variables
if (!SUPABASE_DB_HOST) {
  throw new Error(
    'SUPABASE_DB_HOST environment variable is required. ' +
    'Please create a .env file in the backend directory with your Supabase connection details. ' +
    'See .env.example for reference.'
  );
}

if (!SUPABASE_DB_USER) {
  throw new Error(
    'SUPABASE_DB_USER environment variable is required. ' +
    'Please create a .env file in the backend directory with your Supabase connection details. ' +
    'See .env.example for reference.'
  );
}

if (!SUPABASE_DB_PASSWORD) {
  throw new Error(
    'SUPABASE_DB_PASSWORD environment variable is required. ' +
    'Please create a .env file in the backend directory with your Supabase connection details. ' +
    'See .env.example for reference.'
  );
}

let pool: Pool | null = null;

export async function connectDatabase(): Promise<Pool> {
  if (pool) {
    return pool;
  }

  try {
    pool = new Pool({
      host: SUPABASE_DB_HOST,
      port: parseInt(SUPABASE_DB_PORT),
      database: SUPABASE_DB_NAME,
      user: SUPABASE_DB_USER,
      password: SUPABASE_DB_PASSWORD,
      ssl: { rejectUnauthorized: false }, // Required for Supabase
    });
    
    // Test connection
    await pool.query('SELECT NOW()');
    console.log('Connected to Supabase PostgreSQL');
    return pool;
  } catch (error) {
    console.error('Failed to connect to Supabase:', error);
    throw error;
  }
}

export async function closeDatabase(): Promise<void> {
  if (pool) {
    await pool.end();
    pool = null;
    console.log('Disconnected from Supabase');
  }
}

export function getDatabase(): Pool {
  if (!pool) {
    throw new Error('Database is not connected. Please ensure Supabase is configured and restart the server.');
  }
  return pool;
}

export async function initializeSchema(): Promise<void> {
  const db = getDatabase();
  
  try {
    // Create widgets table
    await db.query(`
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
      )
    `);

    // Create dashboards table
    await db.query(`
      CREATE TABLE IF NOT EXISTS dashboards (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        name VARCHAR(255) UNIQUE,
        layout JSONB NOT NULL,
        widgets TEXT[] DEFAULT '{}',
        created_at TIMESTAMP DEFAULT NOW(),
        updated_at TIMESTAMP DEFAULT NOW()
      )
    `);

    // Add name column if it doesn't exist (for existing databases)
    await db.query(`
      DO $$ 
      BEGIN
        IF NOT EXISTS (
          SELECT 1 FROM information_schema.columns 
          WHERE table_name = 'dashboards' AND column_name = 'name'
        ) THEN
          ALTER TABLE dashboards ADD COLUMN name VARCHAR(255) UNIQUE;
        END IF;
      END $$;
    `);

    // Create indexes
    await db.query(`
      CREATE INDEX IF NOT EXISTS idx_widgets_created_at ON widgets(created_at)
    `);
    await db.query(`
      CREATE INDEX IF NOT EXISTS idx_dashboards_created_at ON dashboards(created_at)
    `);
    await db.query(`
      CREATE INDEX IF NOT EXISTS idx_dashboards_name ON dashboards(name)
    `);

    // Create updated_at trigger function
    await db.query(`
      CREATE OR REPLACE FUNCTION update_updated_at_column()
      RETURNS TRIGGER AS $$
      BEGIN
          NEW.updated_at = NOW();
          RETURN NEW;
      END;
      $$ language 'plpgsql'
    `);

    // Create triggers (drop first if exists to avoid errors)
    await db.query(`
      DROP TRIGGER IF EXISTS update_widgets_updated_at ON widgets
    `);
    await db.query(`
      CREATE TRIGGER update_widgets_updated_at BEFORE UPDATE ON widgets
          FOR EACH ROW EXECUTE FUNCTION update_updated_at_column()
    `);

    await db.query(`
      DROP TRIGGER IF EXISTS update_dashboards_updated_at ON dashboards
    `);
    await db.query(`
      CREATE TRIGGER update_dashboards_updated_at BEFORE UPDATE ON dashboards
          FOR EACH ROW EXECUTE FUNCTION update_updated_at_column()
    `);

    console.log('Database schema initialized successfully');
  } catch (error) {
    console.error('Failed to initialize database schema:', error);
    throw error;
  }
}


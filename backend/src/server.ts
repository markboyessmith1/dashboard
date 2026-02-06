import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import https from 'https';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { connectDatabase, initializeSchema } from './config/database';
import widgetRoutes from './routes/widgets';
import dashboardRoutes from './routes/dashboard';
import dataSourceRoutes from './routes/data-sources';
import authRoutes from './routes/auth';
import chatRoutes from './routes/chat';

dotenv.config();

// Validate Supabase environment variables
const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY;

if (!SUPABASE_URL) {
  console.warn('Warning: SUPABASE_URL environment variable is not set. Supabase client operations will fail.');
}

if (!SUPABASE_ANON_KEY) {
  console.warn('Warning: SUPABASE_ANON_KEY environment variable is not set. Supabase client operations will fail.');
}

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3001;

// Middleware
app.use(cors({
  origin: process.env.FRONTEND_URL || 'https://localhost:5173',
  credentials: true,
}));
app.use(express.json());
app.use(express.urlencoded({ extended: true })); // Support form submissions

// Routes
app.use('/api/widgets', widgetRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/data-sources', dataSourceRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/chat', chatRoutes);

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'ok' });
});

// Error handling middleware
app.use((err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
  res.status(500).json({ error: err?.message || 'Internal server error' });
});

// SSL certificate configuration
const getSSLConfig = () => {
  const certPath = process.env.SSL_CERT_PATH || path.join(__dirname, '../certs/server.crt');
  const keyPath = process.env.SSL_KEY_PATH || path.join(__dirname, '../certs/server.key');

  // Check if certificates exist
  if (fs.existsSync(certPath) && fs.existsSync(keyPath)) {
    return {
      cert: fs.readFileSync(certPath),
      key: fs.readFileSync(keyPath),
    };
  }

  // If certificates don't exist, log warning and return null
  console.warn(`SSL certificates not found at ${certPath} and ${keyPath}`);
  console.warn('Please generate SSL certificates or set SSL_CERT_PATH and SSL_KEY_PATH environment variables.');
  console.warn('For development, you can generate self-signed certificates using:');
  console.warn('  mkdir -p backend/certs');
  console.warn('  openssl req -x509 -newkey rsa:4096 -nodes -keyout backend/certs/server.key -out backend/certs/server.crt -days 365 -subj "/CN=localhost"');
  return null;
};

// Start server
async function startServer() {
  const sslConfig = getSSLConfig();

  if (!sslConfig) {
    console.error('Cannot start HTTPS server without SSL certificates.');
    process.exit(1);
  }

  // Create HTTPS server
  const httpsServer = https.createServer(sslConfig, app);

  // Start HTTPS server
  httpsServer.listen(PORT, async () => {
    console.log(`HTTPS server running on https://localhost:${PORT}`);
    console.log(`\n⚠️  IMPORTANT: Google OAuth redirect URI must be set to HTTPS:`);
    console.log(`   https://localhost:${PORT}/api/auth/google/callback`);
    console.log(`\n   If Google is redirecting to HTTP, update your Google Cloud Console:`);
    console.log(`   1. Go to https://console.cloud.google.com/`);
    console.log(`   2. APIs & Services → Credentials`);
    console.log(`   3. Edit your OAuth 2.0 Client ID`);
    console.log(`   4. Update redirect URI to: https://localhost:${PORT}/api/auth/google/callback`);
    console.log(`   5. Remove any HTTP redirect URIs\n`);
    
    // Connect to database in background
    try {
      await connectDatabase();
      console.log('Database connected');
      
      // Initialize schema (creates tables if they don't exist)
      await initializeSchema();
    } catch (error) {
      console.error('Warning: Failed to connect to Supabase. Server is running but database operations will fail.');
      console.error('Error:', error instanceof Error ? error.message : error);
      console.error('Please check your Supabase connection settings in the environment variables.');
    }
  });

  // Graceful shutdown
  const shutdown = async () => {
    console.log('\nShutting down server...');
    httpsServer.close(async () => {
      console.log('Server closed');
      try {
        await connectDatabase().then(() => {
          // Close database connection if needed
          process.exit(0);
        });
      } catch {
        process.exit(0);
      }
    });
  };

  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
}

startServer();


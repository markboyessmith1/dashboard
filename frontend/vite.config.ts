import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'path'
import fs from 'fs'

// https://vite.dev/config/
export default defineConfig({
  // @ts-ignore - Workspace hoisting causes type conflict between root and frontend vite types
  plugins: [react()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  server: {
    port: 5173,
    // @ts-expect-error - Vite's https type expects true | ServerOptions but our union type doesn't match exactly
    https: (() => {
      const certPath = path.resolve(__dirname, '../backend/certs/server.crt')
      const keyPath = path.resolve(__dirname, '../backend/certs/server.key')
      
      // Use shared certificates if they exist, otherwise let Vite auto-generate
      if (fs.existsSync(certPath) && fs.existsSync(keyPath)) {
        return {
          cert: fs.readFileSync(certPath),
          key: fs.readFileSync(keyPath),
        }
      }
      
      // Vite will auto-generate certificates if https is true
      return true
    })(),
    proxy: {
      '/api': {
        target: 'https://localhost:3001',
        changeOrigin: true,
        secure: false, // Allow self-signed certificates in development
      },
    },
  },
})

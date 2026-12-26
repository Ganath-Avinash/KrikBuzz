import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// In dev the API/WebSocket live on :8080; the proxy keeps the browser same-origin.
export default defineConfig({
  plugins: [react()],
  server: { proxy: { '/api': 'http://localhost:8080', '/ws': { target: 'ws://localhost:8080', ws: true } } },
});

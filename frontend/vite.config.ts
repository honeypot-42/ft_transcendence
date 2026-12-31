import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// Set by docker-compose.dev.yml: behind Nginx the browser opens the HMR WebSocket
// on the HTTPS port. Without it (npm run dev), Vite uses its own port.
const hmrClientPort = process.env.HMR_CLIENT_PORT;

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    host: true,
    port: 3000,
    strictPort: true,
    allowedHosts: ['localhost'],
    hmr: hmrClientPort ? { clientPort: Number(hmrClientPort), protocol: 'wss' } : undefined,
  },
});

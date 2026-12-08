import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Em desenvolvimento, /api vai para o PHP local (`php -S localhost:8080 -t ../api/public`).
// Em produção, front e API ficam no mesmo domínio da HostGator, então não há CORS.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: { '/api': { target: 'http://localhost:8080', changeOrigin: true } },
  },
});

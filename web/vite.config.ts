import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { copyFileSync } from 'node:fs';

// Em desenvolvimento, /api vai para o PHP local (`php -S localhost:8080 -t ../api/public`).
// Em produção, front e API ficam no mesmo domínio da HostGator, então não há CORS.
export default defineConfig({
  // No GitHub Pages o site fica em /backoffice_qa/; na HostGator, na raiz.
  base: process.env.VITE_BASE || '/',
  plugins: [
    react(),
    {
      // O GitHub Pages não tem rewrite: o 404.html igual ao index.html faz /uptime, /execucoes etc. abrirem.
      name: 'spa-404',
      closeBundle() {
        try {
          copyFileSync('dist/index.html', 'dist/404.html');
        } catch {
          /* dev server: não há dist */
        }
      },
    },
  ],
  server: {
    port: 5173,
    proxy: { '/api': { target: 'http://localhost:8080', changeOrigin: true } },
  },
});

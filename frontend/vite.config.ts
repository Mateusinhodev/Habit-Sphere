import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    // em desenvolvimento, /api vai para a API Node
    proxy: { '/api': { target: 'http://localhost:3333', rewrite: (p) => p.replace(/^\/api/, '') } },
  },
});

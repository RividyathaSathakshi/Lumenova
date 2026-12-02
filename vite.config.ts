import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  // "/" normally, "/<repo>/" on GitHub Pages (set by the Pages workflow).
  base: process.env.BASE_PATH || '/',
  plugins: [react()],
  server: {
    // During `npm run dev`, send /api to the FastAPI backend.
    proxy: { '/api': { target: process.env.API_PROXY || 'http://localhost:8000', changeOrigin: false } },
  },
});

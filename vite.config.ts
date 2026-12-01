import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  // "/" on Netlify, "/<repo>/" on GitHub Pages (set by the Pages workflow).
  base: process.env.BASE_PATH || '/',
  plugins: [react()],
});

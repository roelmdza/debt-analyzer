import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const cacheDir = process.env.VITE_CACHE_DIR;

export default defineConfig({
  ...(cacheDir ? { cacheDir } : {}),
  plugins: [react()],
  server: {
    port: 5173
  }
});

import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';

// `vite build --mode artifact` → single-file-name bundle with relative paths, for publishing as a claude.ai artifact
export default defineConfig(({ mode }) => ({
  plugins: [react()],
  base: mode === 'artifact' ? './' : '/',
  resolve: { alias: { '@shared': path.resolve(__dirname, '../shared') } },
  server: {
    port: 5173,
    fs: { allow: [path.resolve(__dirname, '..')] },
    proxy: { '/api': 'http://127.0.0.1:4310' },
  },
  build:
    mode === 'artifact'
      ? {
          outDir: 'dist-artifact',
          chunkSizeWarningLimit: 1800,
          rollupOptions: { output: { entryFileNames: 'assets/app.js', assetFileNames: 'assets/[name][extname]' } },
        }
      : { chunkSizeWarningLimit: 1800 },
}));

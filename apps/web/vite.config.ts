import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

const API_URL = 'http://localhost:3000';

export default defineConfig({
  plugins: [react()],
  resolve: {
    // Use utils from source: no build step, and no CommonJS in the browser.
    alias: {
      '@knowledge-hub/utils': fileURLToPath(new URL('../utils/src/index.ts', import.meta.url)),
    },
  },
  server: {
    // Same-origin requests in dev, so the API's session cookie just works.
    proxy: {
      '/auth': API_URL,
      '/files': API_URL,
    },
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test-setup.ts'],
  },
});

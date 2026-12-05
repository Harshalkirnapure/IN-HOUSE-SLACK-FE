import react from '@vitejs/plugin-react';
import path from 'node:path';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react()],
  resolve: {
    // @teamflow/shared is vendored under packages/shared as source (the
    // monorepo workspace package is not published to npm).
    alias: {
      '@teamflow/shared': path.resolve(__dirname, 'packages/shared/src/index.ts'),
    },
  },
  server: {
    port: 5173,
    strictPort: true,
  },
});

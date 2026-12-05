import path from 'node:path';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: {
    // Keep the vendored source in scope for the unit tests too.
    alias: {
      '@teamflow/shared': path.resolve(__dirname, 'packages/shared/src/index.ts'),
    },
  },
  test: {
    // The suites cover the store and the socket middleware, not the DOM.
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
});

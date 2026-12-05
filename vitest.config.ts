import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    // The suites cover the store and the socket middleware, not the DOM.
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
});

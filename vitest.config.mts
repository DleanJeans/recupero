import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    globals: true,
    setupFiles: ['.jest/setup.ts'],
    include: ['.jest/**/*.test.ts'],
  },
});

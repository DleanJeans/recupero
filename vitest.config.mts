import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    globals: true,
    // Same as CI: some tests place a day in London and cut it at the computer's own midnight
    env: { TZ: 'UTC' },
    setupFiles: ['.jest/setup.ts'],
    include: ['.jest/**/*.test.ts'],
  },
});

import { defineConfig } from 'vitest/config';

// Same zone on every machine: some fixtures put London coordinates inside the local day, which only holds near UTC.
// Set here, not in a setup file, so the test workers start with it.
process.env.TZ = 'UTC';

export default defineConfig({
  test: {
    environment: 'node',
    globals: true,
    setupFiles: ['.jest/setup.ts'],
    include: ['.jest/**/*.test.ts'],
  },
});

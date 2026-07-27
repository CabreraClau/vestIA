import { defineConfig } from 'vitest/config';
import { fileURLToPath, URL } from 'node:url';

export default defineConfig({
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  test: {
    clearMocks: true,
    restoreMocks: true,
    include: ['src/**/*.test.{ts,tsx}', 'server/**/*.test.ts'],
  },
});

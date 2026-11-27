import adapter from '@sveltejs/adapter-static';
import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [
    sveltekit({
      compilerOptions: {
        // Force runes mode for the project, except for libraries. Can be removed in svelte 6.
        runes: ({ filename }) =>
          filename.split(/[/\\]/).includes('node_modules') ? undefined : true,
      },

      // Client-only SPA: Evolu runs SQLite in the browser, so nothing is prerendered.
      adapter: adapter({ fallback: 'index.html' }),
    }),
  ],
  optimizeDeps: {
    // Workaround for https://github.com/vitejs/vite/issues/13314#issuecomment-1560745780
    exclude: ['@evolu/sqlite-wasm', 'kysely'],
  },
  test: {
    include: ['src/**/*.test.ts'],
  },
});

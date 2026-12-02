import { execSync } from 'node:child_process';
import { sentryVitePlugin } from '@sentry/bundler-plugins/vite';
import adapter from '@sveltejs/adapter-static';
import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vitest/config';

// One version for the app, its service worker cache and the Sentry release.
// shortcut: without a git checkout (a source tarball) this throws, set WORKERS_CI_COMMIT_SHA instead.
const release =
  process.env.WORKERS_CI_COMMIT_SHA ?? execSync('git rev-parse HEAD').toString().trim();

// Releases and source maps are only uploaded when a token is set, e.g. in the deploy environment.
const sentryAuthToken = process.env.SENTRY_AUTH_TOKEN;

export default defineConfig({
  build: { sourcemap: sentryAuthToken ? 'hidden' : false },
  plugins: [
    sveltekit({
      compilerOptions: {
        // Force runes mode for the project, except for libraries. Can be removed in svelte 6.
        runes: ({ filename }) =>
          filename.split(/[/\\]/).includes('node_modules') ? undefined : true,
      },

      version: { name: release },

      // Registered from the root layout instead, so a failed registration is caught and reported.
      serviceWorker: { register: false },

      // Client-only SPA: Evolu runs SQLite in the browser, so nothing is prerendered.
      adapter: adapter({ fallback: 'index.html' }),
    }),
    // Must come after the other plugins.
    sentryVitePlugin({
      org: 'hank-de-lang',
      project: 'pushups',
      authToken: sentryAuthToken,
      disable: !sentryAuthToken,
      release: { name: release },
      sourcemaps: {
        filesToDeleteAfterUpload: ['./build/**/*.map', './.svelte-kit/output/**/*.map'],
      },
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

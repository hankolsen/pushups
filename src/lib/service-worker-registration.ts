import { captureException } from '@sentry/svelte';

// Googlebot's renderer stubs `navigator.serviceWorker.register` to reject with this message.
// Crawlers can't use a service worker anyway, so that rejection is expected and harmless.
const CRAWLER_REJECTION = 'Rejected';

export const isCrawlerRejection = (error: unknown) =>
  error instanceof Error && error.message === CRAWLER_REJECTION;

// Replaces SvelteKit's inline registration (`serviceWorker.register: false` in vite.config.ts),
// which has no catch, so any failure surfaced as an unhandled promise rejection.
export async function registerServiceWorker(
  scriptUrl: string,
  container: ServiceWorkerContainer | undefined = typeof navigator === 'undefined'
    ? undefined
    : navigator.serviceWorker,
  report: typeof captureException = captureException,
): Promise<ServiceWorkerRegistration | undefined> {
  if (!container) return undefined;
  try {
    return await container.register(scriptUrl, { type: 'module' });
  } catch (error) {
    if (!isCrawlerRejection(error)) {
      report(error, {
        tags: { 'service_worker.registration': 'failed' },
        extra: { scriptUrl },
      });
    }
    return undefined;
  }
}

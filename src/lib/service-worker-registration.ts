import { captureException } from '@sentry/svelte';

// Googlebot's renderer stubs `navigator.serviceWorker.register` to reject with this message.
// Crawlers can't use a service worker anyway, so that rejection is expected and harmless.
const CRAWLER_REJECTION = 'Rejected';

export const isCrawlerRejection = (error: unknown) =>
  error instanceof Error && error.message === CRAWLER_REJECTION;

// An app's embedded browser on iOS (WKWebView) reports WebKit but, unlike Safari, no `Safari/` token.
export const isIosInAppWebView = (userAgent: string) =>
  /\b(iPhone|iPad|iPod)\b/.test(userAgent) &&
  /AppleWebKit\//.test(userAgent) &&
  !/Safari\//.test(userAgent);

// WKWebView only runs service workers for the host app's App-Bound Domains, so elsewhere
// WebKit can't load the script and rejects with "Script <url> load failed".
export const isWebViewScriptLoadFailure = (error: unknown, userAgent: string) =>
  error instanceof TypeError && /load failed/i.test(error.message) && isIosInAppWebView(userAgent);

// Replaces SvelteKit's inline registration (`serviceWorker.register: false` in vite.config.ts),
// which has no catch, so any failure surfaced as an unhandled promise rejection.
export async function registerServiceWorker(
  scriptUrl: string,
  container: ServiceWorkerContainer | undefined = typeof navigator === 'undefined'
    ? undefined
    : navigator.serviceWorker,
  report: typeof captureException = captureException,
  userAgent: string = typeof navigator === 'undefined' ? '' : navigator.userAgent,
): Promise<ServiceWorkerRegistration | undefined> {
  if (!container) return undefined;
  try {
    return await container.register(scriptUrl, { type: 'module' });
  } catch (error) {
    if (isCrawlerRejection(error)) return undefined;
    if (isWebViewScriptLoadFailure(error, userAgent)) {
      // Expected in in-app browsers: the app still works there, just without offline caching.
      // Reported as a warning in its own group so real registration failures stand out.
      report(error, {
        level: 'warning',
        tags: {
          'service_worker.registration': 'failed',
          'service_worker.environment': 'in-app-webview',
        },
        fingerprint: ['service-worker-registration', 'in-app-webview'],
        extra: { scriptUrl, userAgent },
      });
      return undefined;
    }
    report(error, {
      tags: { 'service_worker.registration': 'failed' },
      extra: { scriptUrl },
    });
    return undefined;
  }
}

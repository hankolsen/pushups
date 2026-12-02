import { describe, expect, it, vi } from 'vitest';

vi.mock('@sentry/svelte', () => ({ captureException: vi.fn() }));

import { registerServiceWorker } from './service-worker-registration';

const containerRejecting = (error: unknown) =>
  ({ register: vi.fn().mockRejectedValue(error) }) as unknown as ServiceWorkerContainer;

describe('registerServiceWorker', () => {
  it('registers the worker as a module', async () => {
    const registration = {} as ServiceWorkerRegistration;
    const register = vi.fn().mockResolvedValue(registration);
    const container = { register } as unknown as ServiceWorkerContainer;
    const report = vi.fn();
    await expect(registerServiceWorker('/service-worker.js', container, report)).resolves.toBe(
      registration,
    );
    expect(register).toHaveBeenCalledWith('/service-worker.js', { type: 'module' });
    expect(report).not.toHaveBeenCalled();
  });

  it('does nothing without service worker support', async () => {
    const report = vi.fn();
    await expect(registerServiceWorker('/service-worker.js', undefined, report)).resolves.toBe(
      undefined,
    );
    expect(report).not.toHaveBeenCalled();
  });

  it('swallows the rejection from crawlers that block service workers', async () => {
    const report = vi.fn();
    await expect(
      registerServiceWorker(
        '/service-worker.js',
        containerRejecting(new Error('Rejected')),
        report,
      ),
    ).resolves.toBe(undefined);
    expect(report).not.toHaveBeenCalled();
  });

  it('reports real registration failures with the script URL', async () => {
    const report = vi.fn();
    const error = new TypeError('Failed to register a ServiceWorker: script 404');
    await expect(
      registerServiceWorker('/service-worker.js', containerRejecting(error), report),
    ).resolves.toBe(undefined);
    expect(report).toHaveBeenCalledWith(error, {
      tags: { 'service_worker.registration': 'failed' },
      extra: { scriptUrl: '/service-worker.js' },
    });
  });
  const WEBVIEW_UA =
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148';
  const SAFARI_UA =
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.7 Mobile/15E148 Safari/604.1';
  const loadFailed = () =>
    new TypeError('Script https://pushups.win/service-worker.js load failed');

  it('reports load failures in iOS in-app WebViews as warnings', async () => {
    const report = vi.fn();
    const error = loadFailed();
    await expect(
      registerServiceWorker('/service-worker.js', containerRejecting(error), report, WEBVIEW_UA),
    ).resolves.toBe(undefined);
    expect(report).toHaveBeenCalledWith(error, {
      level: 'warning',
      tags: {
        'service_worker.registration': 'failed',
        'service_worker.environment': 'in-app-webview',
      },
      fingerprint: ['service-worker-registration', 'in-app-webview'],
      extra: { scriptUrl: '/service-worker.js', userAgent: WEBVIEW_UA },
    });
  });

  it('still reports load failures in Safari as errors', async () => {
    const report = vi.fn();
    const error = loadFailed();
    await registerServiceWorker('/service-worker.js', containerRejecting(error), report, SAFARI_UA);
    expect(report).toHaveBeenCalledWith(error, {
      tags: { 'service_worker.registration': 'failed' },
      extra: { scriptUrl: '/service-worker.js' },
    });
  });
});

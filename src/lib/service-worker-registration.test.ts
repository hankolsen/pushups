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
});

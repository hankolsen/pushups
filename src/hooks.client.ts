import type { HandleClientError } from '@sveltejs/kit/hooks';
import * as Sentry from '@sentry/svelte';
import { version } from '$app/env';
import { SENTRY_DSN } from '$app/env/public';

if (SENTRY_DSN) {
  Sentry.init({
    dsn: SENTRY_DSN,
    release: version,
    dataCollection: { userInfo: false },
    enhanceFetchErrorMessages: 'report-only',
    // Group invite keys sit in the URL fragment, so no URL may leave the device with its `#`.
    // Breadcrumbs (navigation, clicks, console) are dropped: they carry URLs and on-screen text.
    beforeBreadcrumb: () => null,
    beforeSend(event) {
      if (event.request?.url) event.request.url = event.request.url.split('#')[0];
      return event;
    },
  });
}

export const handleError: HandleClientError = ({ error }) => {
  Sentry.captureException(error);
};

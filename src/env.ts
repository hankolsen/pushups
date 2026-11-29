import { defineEnvVars } from '@sveltejs/kit/env';

export const variables = defineEnvVars({
  RELAY_URL: {
    public: true,
    static: true,
    description: 'Evolu relay to sync through, e.g. wss://relay.example.com',
    schema: (value) => value || undefined,
  },
  SENTRY_DSN: {
    public: true,
    static: true,
    description: 'Sentry DSN for error reports. Leave unset to send nothing.',
    schema: (value) => value || undefined,
  },
});

import { defineEnvVars } from '@sveltejs/kit/env';

export const variables = defineEnvVars({
  RELAY_URL: {
    public: true,
    static: true,
    description: 'Evolu relay to sync through, e.g. wss://relay.example.com',
    schema: (value) => value || undefined,
  },
});

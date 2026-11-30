/** Turns Evolu's plain-object errors into something Sentry can report usefully. */

/** The shape of Evolu's `UnknownError`: a plain object, so it clones between workers. */
export interface UnknownErrorLike {
  readonly type: 'UnknownError';
  readonly error: unknown;
}

const describe = (value: unknown): string => {
  if (value instanceof Error) return value.message || value.name;
  if (typeof value === 'string') return value;
  if (Array.isArray(value)) return value.map(describe).filter(Boolean).join(' ');
  if (value && typeof value === 'object') {
    const { message, name } = value as { message?: unknown; name?: unknown };
    if (typeof message === 'string' && message) return message;
    if (typeof name === 'string' && name) return name;
    try {
      return JSON.stringify(value);
    } catch {
      return Object.prototype.toString.call(value);
    }
  }
  if (typeof value === 'number' || typeof value === 'boolean' || typeof value === 'bigint')
    return value.toString();
  return typeof value === 'symbol' ? value.toString() : '';
};

/**
 * A real `Error` for an Evolu `UnknownError`. Its message describes the underlying
 * failure and its `cause` holds the original value, so Sentry groups and shows it
 * instead of "Object captured as exception".
 */
export const unknownErrorToError = (error: UnknownErrorLike): Error => {
  const detail = describe(error.error);
  const result = new Error(`Evolu UnknownError: ${detail || 'no details'}`, { cause: error.error });
  result.name = 'EvoluUnknownError';
  return result;
};

/** Browser features Evolu needs to run its local database. */
export const missingEvoluCapabilities = (
  scope: {
    SharedWorker?: unknown;
    navigator?: { storage?: { getDirectory?: unknown }; locks?: unknown };
  } = globalThis,
): string[] => {
  const missing: string[] = [];
  if (typeof scope.SharedWorker !== 'function') missing.push('SharedWorker');
  if (typeof scope.navigator?.storage?.getDirectory !== 'function') missing.push('OPFS');
  if (!scope.navigator?.locks) missing.push('WebLocks');
  return missing;
};

/** Turns Evolu's plain-object errors into something Sentry can report usefully. */

/** The shape of Evolu's `UnknownError`: a plain object, so it clones between workers. */
export interface UnknownErrorLike {
  readonly type: 'UnknownError';
  readonly error: unknown;
}

const MAX_MESSAGE_LENGTH = 500;

type ErrorLikeFields = {
  message?: unknown;
  name?: unknown;
  error?: unknown;
  suppressed?: unknown;
  errors?: unknown;
  cause?: unknown;
};

/**
 * A `SuppressedError`, native or the plain object Evolu's `createUnknownError` makes
 * of it when posting it between workers. `error` is the disposal failure and
 * `suppressed` the original failure it hid.
 */
const isSuppressedErrorLike = (value: object): value is ErrorLikeFields =>
  (value as ErrorLikeFields).name === 'SuppressedError' &&
  ('error' in value || 'suppressed' in value);

const describe = (value: unknown, seen: Set<object> = new Set()): string => {
  if (typeof value === 'string') return value;
  if (value && typeof value === 'object') {
    // Evolu keeps reference cycles through errors and arrays, so don't loop forever.
    if (seen.has(value)) return '';
    seen.add(value);
    if (Array.isArray(value))
      return value
        .map((item) => describe(item, seen))
        .filter(Boolean)
        .join(' ');
    if (isSuppressedErrorLike(value)) {
      // The wrapper's own message ("An error was suppressed during disposal.") says
      // nothing about what failed, so describe both errors it carries instead.
      const disposal = describe(value.error, seen) || 'no details';
      const original = describe(value.suppressed, seen) || 'no details';
      return `disposal failed: ${disposal}; original: ${original}`;
    }
    const { message, name, errors, cause } = value as ErrorLikeFields;
    let text =
      typeof message === 'string' && message ? message : typeof name === 'string' ? name : '';
    if (Array.isArray(errors) && errors.length > 0) {
      const inner = describe(errors, seen);
      if (inner) text = text ? `${text}: ${inner}` : inner;
    }
    if (cause !== undefined) {
      const described = describe(cause, seen);
      if (described) text = text ? `${text} (cause: ${described})` : described;
    }
    if (text || value instanceof Error) return text;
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

const nameOf = (value: unknown): string | undefined => {
  if (!value || typeof value !== 'object') return undefined;
  const { name } = value as ErrorLikeFields;
  return typeof name === 'string' && name ? name : undefined;
};

/**
 * The names of an `UnknownError`'s error and of the failure inside it, such as a
 * `SuppressedError`'s original error, so reports of different failures can be told apart.
 */
export const unknownErrorNames = (error: UnknownErrorLike): { name: string; innerName: string } => {
  const value = error.error;
  let inner: unknown;
  if (value && typeof value === 'object') {
    if (isSuppressedErrorLike(value)) inner = value.suppressed ?? value.error;
    else {
      const { errors, cause } = value as ErrorLikeFields;
      inner = Array.isArray(errors) && errors.length > 0 ? errors[0] : cause;
    }
  }
  return { name: nameOf(value) ?? typeof value, innerName: nameOf(inner) ?? 'none' };
};

/**
 * A real `Error` for an Evolu `UnknownError`. Its message describes the underlying
 * failure and its `cause` holds the original value, so Sentry groups and shows it
 * instead of "Object captured as exception".
 */
export const unknownErrorToError = (error: UnknownErrorLike): Error => {
  let detail = describe(error.error) || 'no details';
  if (detail.length > MAX_MESSAGE_LENGTH) detail = `${detail.slice(0, MAX_MESSAGE_LENGTH - 1)}…`;
  const result = new Error(`Evolu UnknownError: ${detail}`, { cause: error.error });
  result.name = 'EvoluUnknownError';
  return result;
};

const SQLITE_WASM_COMPILE_ERROR = 'SqliteWasmCompileError';

/**
 * Whether the app failed to start because the SQLite wasm couldn't be loaded, such
 * as Safari's `TypeError: Load failed` when the fetch got no response. Evolu wraps
 * it in errors (`getOrThrow`, `UnknownError`), so it walks their causes.
 */
export const isSqliteWasmLoadFailure = (value: unknown, seen: Set<object> = new Set()): boolean => {
  if (!value || typeof value !== 'object' || seen.has(value)) return false;
  seen.add(value);
  const { message, name, error, suppressed, errors, cause } = value as ErrorLikeFields;
  if (
    (value as { type?: unknown }).type === SQLITE_WASM_COMPILE_ERROR ||
    message === SQLITE_WASM_COMPILE_ERROR ||
    name === SQLITE_WASM_COMPILE_ERROR
  )
    return true;
  const inner: unknown[] = [cause, error, suppressed];
  if (Array.isArray(errors)) inner.push(...(errors as unknown[]));
  return inner.some((item) => isSqliteWasmLoadFailure(item, seen));
};

/**
 * A real `Error` for a failed app start. Evolu's `run.orThrow` throws a bare
 * `Error("getOrThrow")` that hides the failure in its `cause`, so describe the cause
 * in the message and keep the original as `cause`.
 */
export const startupFailureToError = (error: unknown): Error => {
  const inner = error instanceof Error && error.message === 'getOrThrow' ? error.cause : error;
  // An Evolu `UnknownError` carries the failure in `error`.
  const failure =
    inner && typeof inner === 'object' && (inner as { type?: unknown }).type === 'UnknownError'
      ? (inner as UnknownErrorLike).error
      : inner;
  let detail = describe(failure) || 'no details';
  if (detail.length > MAX_MESSAGE_LENGTH) detail = `${detail.slice(0, MAX_MESSAGE_LENGTH - 1)}…`;
  const result = new Error(`Evolu failed to start: ${detail}`, { cause: error });
  result.name = 'EvoluStartupError';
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

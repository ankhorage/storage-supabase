import type { StorageAdapterError } from '@ankhorage/contracts/storage';

export interface StorageFailure {
  readonly ok: false;
  readonly error: StorageAdapterError;
}
export interface StorageSuccess<T> {
  readonly ok: true;
  readonly data: T;
}

/*** Translate a Supabase provider error into the portable storage result shape. */
export function providerError(operation: string, providerError: unknown): StorageFailure {
  return error(
    'provider_error',
    providerMessage(providerError) ?? 'Supabase Storage returned an error.',
    {
      operation,
      error: providerError,
    },
  );
}

/*** Preserve provider transport failures as portable storage errors. */
export function networkError(cause: unknown): StorageFailure {
  return error('network_error', 'Unable to reach Supabase Storage.', cause);
}

/*** Construct one portable storage failure. */
export function error(code: string, message: string, cause?: unknown): StorageFailure {
  return cause === undefined
    ? { ok: false, error: { code, message } }
    : { ok: false, error: { code, message, cause } };
}

/*** Extract a readable message from Supabase errors. */
function providerMessage(value: unknown): string | undefined {
  if (typeof value === 'string' && value.length > 0) return value;
  if (!isRecord(value)) return undefined;
  return [
    value.message,
    value.msg,
    value.error_description,
    value.error,
    value.error_code,
    value.code,
    value.statusText,
  ].find((candidate): candidate is string => typeof candidate === 'string' && candidate.length > 0);
}

/*** Narrow unknown values to property records. */
export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

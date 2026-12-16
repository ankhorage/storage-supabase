import type { StorageReadInput, StorageReadResult } from '@ankhorage/contracts/storage-read';

import {
  error,
  isRecord,
  networkError,
  providerError,
  type StorageFailure,
  type StorageSuccess,
} from './storageResult.js';

/*** Minimal Supabase bucket surface needed to download one object directly. */
export interface DownloadableBucket {
  download(path: string): PromiseLike<{ data: unknown; error: unknown }>;
}

/*** Download one object's bytes through the authorized provider client and enforce `maxBytes`. */
export async function readStorageObject(
  bucketApi: DownloadableBucket,
  target: { readonly bucket: string; readonly path: string },
  input: StorageReadInput,
): Promise<StorageSuccess<StorageReadResult> | StorageFailure> {
  const limit = normalizeMaxBytes(input.maxBytes);
  if (!limit.ok) return limit;
  try {
    const response = await bucketApi.download(target.path);
    if (response.error) {
      return isNotFound(response.error)
        ? error('not_found', 'Storage object was not found.', response.error)
        : providerError('read', response.error);
    }
    if (!(response.data instanceof Blob)) {
      return providerError('read', 'Supabase Storage returned an invalid download response.');
    }
    // Check the declared size first so an oversized object is never copied into memory.
    if (exceeds(response.data.size, limit.data)) return sizeLimitExceeded(limit.data);
    const body = new Uint8Array(await response.data.arrayBuffer());
    if (exceeds(body.byteLength, limit.data)) return sizeLimitExceeded(limit.data);
    const contentType = response.data.type.length > 0 ? response.data.type : undefined;
    return {
      ok: true,
      data: {
        ...(input.storageId === undefined ? {} : { storageId: input.storageId }),
        bucket: target.bucket,
        path: target.path,
        body,
        sizeBytes: body.byteLength,
        ...(contentType === undefined ? {} : { contentType }),
      },
    };
  } catch (cause) {
    return networkError(cause);
  }
}

/*** Validate the optional byte ceiling. */
function normalizeMaxBytes(
  value: number | undefined,
): StorageSuccess<number | undefined> | StorageFailure {
  return value === undefined || (Number.isSafeInteger(value) && value >= 0)
    ? { ok: true, data: value }
    : error('validation_error', 'Storage read maxBytes must be a non-negative integer.');
}

/*** Report whether a byte count is above the optional ceiling. */
function exceeds(size: number, limit: number | undefined): boolean {
  return limit !== undefined && size > limit;
}

/*** Build the canonical size-limit failure without any object bytes. */
function sizeLimitExceeded(limit: number | undefined): StorageFailure {
  return error(
    'size_limit_exceeded',
    `Storage object exceeds the requested maximum of ${String(limit)} bytes.`,
  );
}

/*** Recognize Supabase's missing-object responses. */
function isNotFound(value: unknown): boolean {
  return (
    isRecord(value) &&
    (value.status === 404 ||
      value.statusCode === '404' ||
      value.statusCode === 404 ||
      value.code === 'NoSuchKey')
  );
}

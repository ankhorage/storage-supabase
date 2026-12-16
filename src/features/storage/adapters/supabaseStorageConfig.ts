import type { SupabaseStorageAdapterConfig } from '../../../types/supabaseStorage.js';
import { error, type StorageFailure, type StorageSuccess } from './storageResult.js';

export interface Config {
  readonly url: string;
  readonly anonKey: string;
  readonly bucket?: string;
  readonly accessToken?: () => Promise<string>;
}

/*** Validate Supabase credentials and normalize its endpoint once. */
export function normalizeConfig(
  input: SupabaseStorageAdapterConfig,
): StorageSuccess<Config> | StorageFailure {
  if (input.url.trim().length === 0)
    return error('invalid_config', 'Supabase Storage URL is required.');
  if (input.anonKey.trim().length === 0)
    return error('invalid_config', 'Supabase anon key is required.');
  try {
    const url = new URL(input.url.trim()).toString().replace(/\/+$/, '');
    const accessToken = normalizeAccessToken(input.accessToken);
    if (!accessToken.ok) return accessToken;
    return {
      ok: true,
      data: {
        url,
        anonKey: input.anonKey.trim(),
        bucket: input.bucket,
        ...(accessToken.data === undefined ? {} : { accessToken: accessToken.data }),
      },
    };
  } catch (cause) {
    return error('invalid_config', 'Supabase Storage URL must be a valid URL.', cause);
  }
}

/*** Normalize the caller-scoped credential into a provider token supplier that never falls back to the anonymous key. */
function normalizeAccessToken(
  value: SupabaseStorageAdapterConfig['accessToken'],
): StorageSuccess<(() => Promise<string>) | undefined> | StorageFailure {
  if (value === undefined) return { ok: true, data: undefined };
  if (typeof value === 'string' && value.trim().length === 0)
    return error('invalid_config', 'Supabase caller access token must not be empty.');
  const supply = typeof value === 'string' ? () => value : value;
  return {
    ok: true,
    data: async () => {
      const token = await supply();
      if (typeof token !== 'string' || token.trim().length === 0)
        throw new Error('Supabase caller access token is unavailable.');
      return token.trim();
    },
  };
}

import type { MediaStorageAdapter } from '@ankhorage/contracts/storage';
import { expect, it } from 'bun:test';

import {
  type CreateClientCall,
  createSupabaseClientStub,
  mockSupabaseModule,
} from '../../../createSupabaseStorageAdapter.testSupport.js';

/*** Build a tested adapter with a deterministic Supabase client stub. */
async function createFixture() {
  const calls: CreateClientCall[] = [];
  const supabase = createSupabaseClientStub();
  mockSupabaseModule({ calls, supabase });
  const { createSupabaseStorageAdapter } = await import('./createSupabaseStorageAdapter.js');
  return {
    calls,
    supabase,
    adapter: createSupabaseStorageAdapter({
      url: 'https://example.supabase.co/',
      anonKey: 'anon',
      bucket: 'media',
    }),
  };
}

async function expectResolved(actual: Promise<unknown>, expected: unknown) {
  await Promise.resolve().then(() => expect(actual).resolves.toEqual(expected));
}

const heroListResponse = {
  data: [
    {
      id: 'hero',
      name: 'hero.png',
      created_at: '2026-10-11T10:00:00.000Z',
      updated_at: null,
      metadata: { mimetype: 'image/png', size: 3, eTag: 'etag-1' },
    },
  ],
  error: null,
};

it('implements the four neutral storage operations without provider capability identities', async () => {
  const { adapter, supabase } = await createFixture();
  const body = new Uint8Array([1, 2, 3]);
  supabase.bucket.listResponse = heroListResponse;

  await expectResolved(
    adapter.upload({ storageId: 'primary', bucket: 'media', path: '/hero.png', body }),
    {
      ok: true,
      data: {
        asset: {
          storageId: 'primary',
          bucket: 'media',
          path: 'hero.png',
          publicUrl: 'https://cdn.example/public/media/hero.png',
        },
      },
    },
  );
  await expectResolved(
    adapter.remove({ storageId: 'primary', bucket: 'media', path: '/hero.png' }),
    {
      ok: true,
    },
  );
  await expectResolved(
    adapter.list({ storageId: 'primary', bucket: 'media', prefix: '/authoring/', limit: 2 }),
    {
      ok: true,
      data: {
        objects: [
          {
            storageId: 'primary',
            bucket: 'media',
            path: 'authoring/hero.png',
            contentType: 'image/png',
            sizeBytes: 3,
            createdAt: '2026-10-11T10:00:00.000Z',
            etag: 'etag-1',
          },
        ],
      },
    },
  );
});

it('resolves public objects without changing the neutral storage identity', async () => {
  const { adapter } = await createFixture();

  await expectResolved(
    adapter.resolve({ storageId: 'primary', bucket: 'media', path: '/hero.png', access: 'public' }),
    {
      ok: true,
      data: {
        asset: {
          storageId: 'primary',
          bucket: 'media',
          path: 'hero.png',
          url: 'https://cdn.example/public/media/hero.png',
          access: 'public',
        },
      },
    },
  );
});
it('uses one resolve operation for signed URLs and preserves expiry', async () => {
  const { adapter, supabase } = await createFixture();

  await expectResolved(
    adapter.resolve({
      storageId: 'primary',
      bucket: 'media',
      path: '/hero.png',
      expiresInSeconds: 600,
    }),
    {
      ok: true,
      data: {
        asset: {
          storageId: 'primary',
          bucket: 'media',
          path: 'hero.png',
          url: 'https://signed.example/hero.png',
          access: 'signed',
        },
      },
    },
  );
  expect(supabase.bucket.createSignedUrlCalls).toEqual([['hero.png', 600]]);
});

it('returns configuration failures through the neutral port', async () => {
  const calls: CreateClientCall[] = [];
  const supabase = createSupabaseClientStub();
  mockSupabaseModule({ calls, supabase });
  const { createSupabaseStorageAdapter } = await import('./createSupabaseStorageAdapter.js');
  const adapter = createSupabaseStorageAdapter({ url: '', anonKey: '' });

  await expectResolved(adapter.list({ bucket: 'media' }), {
    ok: false,
    error: { code: 'invalid_config', message: 'Supabase Storage URL is required.' },
  });
  expect(calls).toEqual([]);
});

it('is assignable to the canonical media storage contract and resolves public URLs', async () => {
  const { adapter, supabase } = await createFixture();
  const canonical: MediaStorageAdapter = adapter;

  await expectResolved(
    canonical.publicUrl({ storageId: 'primary', bucket: 'media', path: '/hero.png' }),
    { ok: true, data: { publicUrl: 'https://cdn.example/public/media/hero.png' } },
  );
  expect(supabase.bucket.getPublicUrlCalls).toEqual([['hero.png']]);
});

it('does not overwrite existing objects unless upsert is requested', async () => {
  const { adapter, supabase } = await createFixture();
  const body = new Uint8Array([1]);

  await adapter.upload({ bucket: 'media', path: 'a.png', body });
  await adapter.upload({ bucket: 'media', path: 'b.png', body, upsert: true });

  expect(supabase.bucket.uploadCalls.map(([, , options]) => options.upsert)).toEqual([
    undefined,
    true,
  ]);
});

it('authorizes provider requests with the caller-scoped access token', async () => {
  const calls: CreateClientCall[] = [];
  mockSupabaseModule({ calls, supabase: createSupabaseClientStub() });
  const { createSupabaseStorageAdapter } = await import('./createSupabaseStorageAdapter.js');
  const tokens = ['caller-a', ' caller-b '];
  createSupabaseStorageAdapter({
    url: 'https://example.supabase.co',
    anonKey: 'anon',
    accessToken: () => tokens.shift() ?? '',
  });

  const { accessToken } = calls[0]?.options as { accessToken: () => Promise<string> };
  await expectResolved(accessToken(), 'caller-a');
  await expectResolved(accessToken(), 'caller-b');
  await Promise.resolve().then(() =>
    expect(accessToken()).rejects.toThrow('caller access token is unavailable'),
  );
  expect(calls[0]?.anonKey).toBe('anon');
});

it('accepts a static caller token and rejects an empty one without creating a client', async () => {
  const calls: CreateClientCall[] = [];
  mockSupabaseModule({ calls, supabase: createSupabaseClientStub() });
  const { createSupabaseStorageAdapter } = await import('./createSupabaseStorageAdapter.js');

  createSupabaseStorageAdapter({
    url: 'https://example.supabase.co',
    anonKey: 'a',
    accessToken: 't',
  });
  const { accessToken } = calls[0]?.options as { accessToken: () => Promise<string> };
  await expectResolved(accessToken(), 't');

  const invalid = createSupabaseStorageAdapter({
    url: 'https://example.supabase.co',
    anonKey: 'a',
    accessToken: ' ',
  });
  await expectResolved(invalid.list({ bucket: 'media' }), {
    ok: false,
    error: { code: 'invalid_config', message: 'Supabase caller access token must not be empty.' },
  });
  expect(calls).toHaveLength(1);
});

it('does not attach a caller token option when none is configured', async () => {
  const { calls } = await createFixture();
  expect(calls[0]?.options).not.toHaveProperty('accessToken');
});

# Public API

## createSupabaseStorageAdapter

Kind: `function`
Module: `src/features/storage/adapters/createSupabaseStorageAdapter.ts`
Source: `src/features/storage/adapters/createSupabaseStorageAdapter.ts:27:1`

Create the canonical media storage adapter implemented by Supabase Storage.

### Signatures

- `(config: SupabaseStorageAdapterConfig) => MediaStorageAdapter & StorageReadAdapter`
  - config: `SupabaseStorageAdapterConfig`
  - returns: `MediaStorageAdapter & StorageReadAdapter`

## SupabaseStorageAdapterConfig

Kind: `type`
Module: `src/types/supabaseStorage.ts`
Source: `src/types/supabaseStorage.ts:8:1`

Configure the credentials and optional default bucket for a Supabase storage adapter.

When `accessToken` is supplied by trusted host composition, every storage request is authorized
with that server-verified caller token so Supabase storage RLS can enforce tenant and project
isolation. The token, or the supplier's result, must be non-empty; the adapter never falls back to
the anonymous key as the caller identity and never uses a privileged service credential.

### Members

| Name | Kind | Type | Required | Description |
| --- | --- | --- | --- | --- |
| accessToken | property | `string \| (() => string \| Promise<string>) \| undefined` | no |  |
| anonKey | property | `string` | yes |  |
| bucket | property | `string \| undefined` | no |  |
| url | property | `string` | yes |  |

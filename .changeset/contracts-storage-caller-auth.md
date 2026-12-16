---
'@ankhorage/storage-supabase': minor
---

Align the adapter with the canonical `MediaStorageAdapter` contract from `@ankhorage/contracts/storage`, including `publicUrl` and stable `storageId` identity, and accept a server-verified caller `accessToken` so Supabase storage RLS can enforce tenant and project isolation. Uploads remain non-overwriting unless `upsert` is requested.

Implement the canonical `StorageReadAdapter` from `@ankhorage/contracts/storage-read`: `read` downloads complete object bytes directly from Supabase Storage with the caller-scoped authorization, preserves `storageId`, `bucket` and `path`, honors `maxBytes`, and reports `not_found` and `size_limit_exceeded` without returning partial bytes.

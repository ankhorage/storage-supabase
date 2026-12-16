---
'@ankhorage/storage-supabase': minor
---

Align the adapter with the canonical `MediaStorageAdapter` contract from `@ankhorage/contracts/storage`, including `publicUrl` and stable `storageId` identity, and accept a server-verified caller `accessToken` so Supabase storage RLS can enforce tenant and project isolation. Uploads remain non-overwriting unless `upsert` is requested.

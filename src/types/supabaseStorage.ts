/*** Configure the credentials and optional default bucket for a Supabase storage adapter.

When `accessToken` is supplied by trusted host composition, every storage request is authorized
with that server-verified caller token so Supabase storage RLS can enforce tenant and project
isolation. The token, or the supplier's result, must be non-empty; the adapter never falls back to
the anonymous key as the caller identity and never uses a privileged service credential.
*/
export interface SupabaseStorageAdapterConfig {
  readonly url: string;
  readonly anonKey: string;
  readonly bucket?: string;
  readonly accessToken?: string | (() => string | Promise<string>);
}

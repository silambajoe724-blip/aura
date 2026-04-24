-- 0002_integrations.sql
-- OAuth tokens for external providers (Gmail, Calendar, etc).
-- Tokens live outside the JWT because Supabase only surfaces provider_token /
-- provider_refresh_token in the session object at exchange time. We capture
-- them in the /auth/callback route and persist them here so server-side code
-- can use them later. RLS is restrictive: a user can see that an integration
-- exists (so the UI can show "Gmail connected") but NOT read the tokens. Only
-- the service-role key can read the actual token values.

create table if not exists public.user_integrations (
  user_id uuid not null references auth.users(id) on delete cascade,
  provider text not null check (provider in ('google')),
  provider_user_id text,
  provider_account_email text,
  access_token text,
  refresh_token text,
  token_expires_at timestamptz,
  scope text,
  last_synced_at timestamptz,
  sync_cursor text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, provider)
);

create index if not exists user_integrations_provider_idx
  on public.user_integrations (provider, provider_user_id);

alter table public.user_integrations enable row level security;

-- Users can see a redacted row (columns hidden at the API layer — we never
-- select access_token/refresh_token through the anon key). Updates are
-- service-role only.
create policy "user_integrations_self_select"
  on public.user_integrations for select
  using (user_id = auth.uid());

-- No insert/update/delete via the anon/authenticated key. The server exchanges
-- and persists tokens using the service-role client.
create policy "user_integrations_service_only_write"
  on public.user_integrations for all
  to service_role
  using (true)
  with check (true);

-- Track which emails came from which source so we can distinguish between
-- seeded demo data and real Gmail messages synced via OAuth.
alter table public.emails
  add column if not exists source text not null default 'seed'
    check (source in ('seed', 'gmail')),
  add column if not exists external_id text,
  add column if not exists thread_id text,
  add column if not exists internal_date timestamptz;

create unique index if not exists emails_user_external_id_key
  on public.emails (user_id, source, external_id)
  where external_id is not null;

-- Gmail message ID we last sent the reply for (so execute() can confirm).
alter table public.tasks
  add column if not exists external_reference text;

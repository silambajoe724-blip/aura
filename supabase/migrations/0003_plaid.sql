-- 0003_plaid.sql
-- Plaid integration: bank-transaction-backed subscription detection.
-- A single user can link multiple bank "Items" (one per institution), so we
-- use a dedicated table keyed on item_id rather than shoehorning everything
-- into user_integrations (which is keyed on (user_id, provider) and would
-- collapse multiple banks into one row).

create table if not exists public.plaid_items (
  item_id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  access_token text not null,
  institution_id text,
  institution_name text,
  cursor text,
  last_synced_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists plaid_items_user_idx
  on public.plaid_items (user_id);

alter table public.plaid_items enable row level security;

-- Users can see which banks are linked (metadata only — the access_token
-- column is never exposed via the anon key because the server-side reads
-- use the service-role client).
create policy "plaid_items_self_select"
  on public.plaid_items for select
  using (user_id = auth.uid());

create policy "plaid_items_service_only_write"
  on public.plaid_items for all
  to service_role
  using (true)
  with check (true);

-- Extend subscriptions so we can attribute a row to its detection source.
-- 'seed' (demo), 'plaid' (bank recurring stream), 'gmail' (receipt parser).
alter table public.subscriptions
  add column if not exists source text not null default 'seed'
    check (source in ('seed', 'plaid', 'gmail', 'manual')),
  add column if not exists external_id text,
  add column if not exists plaid_item_id text references public.plaid_items(item_id) on delete set null,
  add column if not exists merchant_name text,
  add column if not exists category text,
  add column if not exists first_charged_at timestamptz,
  add column if not exists next_charge_at timestamptz;

-- Dedup recurring streams on re-sync: each Plaid stream has a stable ID.
create unique index if not exists subscriptions_user_source_external_id_key
  on public.subscriptions (user_id, source, external_id)
  where external_id is not null;

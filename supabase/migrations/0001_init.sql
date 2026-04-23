-- Aura initial schema.
-- Run via Supabase CLI: `supabase db push`
-- Or paste into the Supabase SQL editor.

create extension if not exists "uuid-ossp";

-- ------------------------------------------------------------------
-- profiles
-- ------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  full_name text,
  energy_level int not null default 5 check (energy_level between 1 and 10),
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

create policy "profiles_self_select"
  on public.profiles for select
  using (id = auth.uid());

create policy "profiles_self_upsert"
  on public.profiles for insert
  with check (id = auth.uid());

create policy "profiles_self_update"
  on public.profiles for update
  using (id = auth.uid());

-- Auto-create a profile row for every new user.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ------------------------------------------------------------------
-- tasks  (pending actions queued by the agent, awaiting approval)
-- ------------------------------------------------------------------
create table if not exists public.tasks (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in (
    'email_reply',
    'email_decline',
    'cancel_subscription',
    'schedule_meeting',
    'purchase'
  )),
  title text not null,
  description text,
  payload jsonb not null default '{}'::jsonb,
  status text not null default 'pending' check (status in (
    'pending', 'approved', 'rejected', 'executed', 'failed'
  )),
  is_approved boolean not null default false,
  result jsonb,
  created_at timestamptz not null default now(),
  approved_at timestamptz,
  executed_at timestamptz
);

create index if not exists tasks_user_status_idx
  on public.tasks (user_id, status, created_at desc);

alter table public.tasks enable row level security;

create policy "tasks_self_all"
  on public.tasks for all
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- ------------------------------------------------------------------
-- subscriptions
-- ------------------------------------------------------------------
create table if not exists public.subscriptions (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  amount_cents int not null default 0,
  currency text not null default 'USD',
  billing_cycle text not null default 'monthly' check (billing_cycle in (
    'monthly', 'yearly', 'weekly', 'quarterly'
  )),
  last_used_at timestamptz,
  status text not null default 'active' check (status in ('active','cancelled')),
  created_at timestamptz not null default now()
);

create index if not exists subscriptions_user_idx
  on public.subscriptions (user_id, status);

alter table public.subscriptions enable row level security;

create policy "subscriptions_self_all"
  on public.subscriptions for all
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- ------------------------------------------------------------------
-- emails  (simulated Gmail mirror)
-- ------------------------------------------------------------------
create table if not exists public.emails (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid not null references auth.users(id) on delete cascade,
  from_email text not null,
  from_name text,
  subject text not null,
  snippet text not null,
  priority text not null default 'medium' check (priority in ('high','medium','low')),
  handled boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists emails_user_handled_idx
  on public.emails (user_id, handled, created_at desc);

alter table public.emails enable row level security;

create policy "emails_self_all"
  on public.emails for all
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

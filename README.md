# Aura — The End of Admin

> Agentic Life OS. A Ghost Employee for your personal life.

Aura doesn't ask you what to do — it does the work, drafts the outcome, and
asks for **"Permission to Proceed."** Every external action (send email,
cancel subscription, schedule meeting, buy something) lands on your dashboard
as a Pending Action you can approve with one tap.

## Stack

- **Next.js 16** (App Router, TypeScript)
- **Tailwind v4** + glassmorphism, dark by default
- **Framer Motion** for motion
- **Supabase** — Auth (magic-link OTP) + Postgres + RLS
- **Vercel AI SDK 6** + `@ai-sdk/anthropic` (Claude 3.5 Sonnet) for the agent
- **Zod** tool schemas
- **Human-in-the-loop** enforced in two places — the agent never calls
  external APIs directly, and `execute()` refuses to run unless the row is
  explicitly `is_approved = true`.

## Project layout

```
src/
  app/
    layout.tsx              Root layout (dark mode, glassmorphism ambient bg)
    page.tsx                Marketing landing
    login/                  Magic-link sign-in
    auth/callback/          OAuth / OTP callback
    dashboard/              Zero-noise command center
    api/
      agent/chat            Streaming AI chat (ActionAgent)
      agent/scan            Proactive scan — queues new pending actions
      tasks/[id]/approve    Flip is_approved → run `execute()`
      tasks/[id]/reject     Dismiss without running
  components/               GlassCard, CommandBar, PendingActionCard, …
  lib/
    agents/
      ActionAgent.ts        chat() + execute() — the brain
      tools.ts              Tool schemas (propose_*). Never execute directly.
      gmail.ts              Simulated Gmail seeding
      subscriptions.ts      Simulated subscription tracking
    supabase/
      client.ts             Browser client
      server.ts             Server client (async cookies() for Next 16)
      proxy.ts              Session refresh + route gating
    types.ts
    utils.ts
  proxy.ts                  Next.js 16 proxy (was `middleware` in Next 15)
supabase/
  migrations/0001_init.sql  profiles / tasks / subscriptions / emails + RLS
```

## Running locally

### 1. Install

```bash
npm install
```

### 2. Create a Supabase project

Sign up at https://supabase.com, create a new project, and grab the URL and
anon key from **Project Settings → API**.

### 3. Apply the schema

Open the **SQL Editor** in the Supabase dashboard and paste the contents of
`supabase/migrations/0001_init.sql`. Run it.

(Or, if you use the Supabase CLI: `supabase db push`.)

### 4. Environment variables

Copy `.env.example` to `.env.local` and fill in:

```
NEXT_PUBLIC_SUPABASE_URL=...
NEXT_PUBLIC_SUPABASE_ANON_KEY=...
ANTHROPIC_API_KEY=...
NEXT_PUBLIC_SITE_URL=http://localhost:3000
```

### 5. Run

```bash
npm run dev
```

Open http://localhost:3000 and sign in with a magic link. On first load,
Aura will seed a realistic-looking inbox and a set of subscriptions so the
dashboard isn't empty — then you can talk to the agent in the command bar
(`⌘K`) and approve / dismiss the pending actions it queues.

## The Human-in-the-Loop Invariant

The agent has **no tools** that touch external systems directly. Every
tool is named `propose_*` and simply inserts a row into `public.tasks` with
`status = 'pending'` and `is_approved = false`. The real side-effect only
runs from `src/lib/agents/ActionAgent.ts::execute()`, which is only called
from `POST /api/tasks/[id]/approve` — and that handler first flips the row
to `status='approved', is_approved=true`. `execute()` refuses to run
unless both are true:

```ts
if (!task.is_approved || task.status !== "approved") {
  throw new Error("Refusing to execute: not approved");
}
```

So: the model can think, draft, and propose. It cannot send, cancel, buy,
or schedule. You can.

## Try the command bar

Press `⌘K` (or click the input) and try:

- `Summarize my inbox`
- `Cancel subscriptions I haven't used in 30 days`
- `Find me the cheapest Sony WH-1000XM5 online`
- `Schedule 30 min with jess@acme.com next week`

Each of these should result in one or more cards showing up in the
**Pending Actions** list.

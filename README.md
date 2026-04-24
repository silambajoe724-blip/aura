# Nexus — AI Without Limits

> General-purpose AI assistant platform. All models, all capabilities, completely free.

Nexus is a fully functional AI agent that turns your thoughts into results.
Research, code, write, analyze, brainstorm — choose your model, pick your
mode, and get real work done.

## Features

- **Multi-Model AI** — Claude 3.5 Sonnet, Claude 3.5 Haiku, GPT-4o, GPT-4o Mini. Pick per-task.
- **6 Agent Modes** — General, Research, Code, Writer, Analyst, Creative. Each with specialized prompts and tools.
- **Real Streaming Chat** — Full streaming responses with markdown rendering, code highlighting, and copy support.
- **Conversation Management** — Sidebar with search, pin, delete. Auto-titled from first message.
- **Custom Instructions** — Set persistent instructions that Nexus follows in every conversation.
- **Template Library** — Quick-start templates for common tasks.
- **Auth** — Email magic link + Google sign-in via Supabase.
- **Settings** — Profile, default model, custom instructions.
- **All Free** — No paywalls, no premium tiers.

## Stack

- **Next.js 16** (App Router, TypeScript)
- **Tailwind v4** + glassmorphism, dark by default
- **Framer Motion** for motion
- **Supabase** — Auth (magic-link OTP + Google OAuth) + Postgres + RLS
- **Vercel AI SDK 6** + `@ai-sdk/anthropic` + `@ai-sdk/openai` for multi-model streaming
- **Zod** tool schemas
- **react-markdown** + remark-gfm for rich message rendering

## Project layout

```
src/
  app/
    layout.tsx              Root layout (dark mode, Nexus branding)
    page.tsx                Marketing landing page
    login/                  Auth (email + Google sign-in)
    auth/callback/          OAuth / OTP callback
    chat/
      layout.tsx            Chat layout with sidebar
      page.tsx              New conversation
      [id]/page.tsx         Existing conversation
    settings/               User settings (model, instructions)
    api/
      agent/chat            Streaming AI chat (multi-model)
      conversations/        CRUD conversations
      conversations/[id]    Update/delete conversation
  components/
    Logo.tsx                Nexus geometric hexagon logo
    ChatSidebar.tsx         Conversation list + search
    ChatView.tsx            Main chat interface
    ModelSelector.tsx       Per-message model picker
    AgentModeSelector.tsx   Mode switcher (6 modes)
    MarkdownRenderer.tsx    Rich markdown rendering
    GlassCard.tsx           Glass morphism card
  lib/
    agents/
      NexusAgent.ts         Multi-model streaming chat
      tools.ts              Agent tools (search, code, docs, analysis)
      prompts.ts            Mode-specific system prompts
    supabase/
      client.ts             Browser client
      server.ts             Server client
      proxy.ts              Session refresh + route gating
    types.ts                Types, models, modes, templates
    utils.ts                Utility functions
  proxy.ts                  Next.js 16 proxy
supabase/
  migrations/
    0001_init.sql           Profiles + legacy tables
    0002_nexus.sql          Conversations, messages, user_preferences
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
both migration files in `supabase/migrations/`. Run them in order.

### 4. Enable Google OAuth (optional)

In the Supabase dashboard: **Authentication → Providers → Google**. Add your
Google OAuth client ID and secret.

### 5. Environment variables

Copy `.env.example` to `.env.local` and fill in:

```
NEXT_PUBLIC_SUPABASE_URL=...
NEXT_PUBLIC_SUPABASE_ANON_KEY=...
ANTHROPIC_API_KEY=...
OPENAI_API_KEY=...          # Optional — for GPT-4o models
NEXT_PUBLIC_SITE_URL=http://localhost:3000
```

### 6. Run

```bash
npm run dev
```

Open http://localhost:3000. Sign in, then start chatting with Nexus.

## Agent Modes

| Mode | Description |
|------|-------------|
| General | All-purpose assistant — adapts to any task |
| Research | Deep research with structured reports and citations |
| Code | Production-ready code generation, debugging, review |
| Writer | Publication-ready content creation and editing |
| Analyst | Data analysis, trends, insights, recommendations |
| Creative | Brainstorming, ideation, innovation consulting |

## Tools

The agent has access to these tools:
- **web_search** — Search the web for information
- **generate_document** — Create structured documents (markdown/HTML/plain)
- **analyze_data** — Statistical analysis and insights
- **execute_code** — Sandboxed code execution
- **deep_research** — Comprehensive multi-source research (Research mode)
- **review_code** — Code review for bugs, performance, security (Code mode)

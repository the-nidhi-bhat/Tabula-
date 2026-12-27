# Tabula

Tabula is an editorial discussion lab for structured inquiry. Instead of an endless chat feed, every lab is a framed question with typed contributions, linked arguments, an argument map, light moderation, and a neutral AI reader that summarizes rather than takes sides.

Built with Next.js 16 (App Router), React 19, Tailwind CSS v4, Supabase (Postgres + Auth + Realtime), TanStack Query, and the Vercel AI Gateway.

## Features

- **Labs (rooms)** — public or private spaces anchored by a framing question, context brief, and ground rules. Members hold one of four roles: host, moderator, participant, observer.
- **Typed contributions** — theses, evidence, counterarguments, questions, and syntheses, each with headline, body, optional source link, and Markdown rendering.
- **Threads and links** — replies nest into threads, and contributions can be linked across threads with a relation (`supports`, `challenges`, `responds_to`, `synthesizes`, `raises_question`).
- **Argument map** — a column-per-type canvas of contributions and their links, with pan/zoom, node inspection, and a linear outline table alternative.
- **Endorsements** — four lightweight reactions (`endorse`, `well_sourced`, `thoughtful`, `crux`).
- **Moderation** — flagging, hiding, restoring, pinning, resolving, plus a moderation queue, member role management, and invite-code rotation.
- **AI Lab** — AI synthesis of a lab, a steelman of the strongest opposing case, and a tone check for drafts. Summaries are persisted per lab; drafts stay transient.
- **Realtime** — contributions, links, reactions, flags, membership, and AI summaries update live through Supabase Realtime.
- **Profiles** — display name, short bio, and a preferred default view (thread or map).

## Tech stack

| Layer | Choice |
| --- | --- |
| Framework | Next.js 16 (App Router, Turbopack) + React 19 |
| Styling | Tailwind CSS v4, shadcn/ui components on Base UI primitives |
| Data | Supabase Postgres with Row Level Security, RPC functions, Realtime |
| Auth | Supabase Auth (email + password) with `@supabase/ssr` cookie sessions |
| Client state | TanStack Query for server state, React context for auth and workspace |
| AI | AI SDK + Vercel AI Gateway (structured output via Zod schemas) |
| Forms | react-hook-form + Zod resolvers |

## Getting started

```bash
pnpm install
cp .env.example .env.local   # fill in the values described below
pnpm dev
```

Open http://localhost:3000.

### Environment variables

| Variable | Required | Purpose |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | yes | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | yes | Supabase anon (publishable) key; safe for the browser |
| `SUPABASE_SERVICE_ROLE_KEY` | yes | Server-only key used by trusted route handlers to persist AI summaries |
| `NEXT_PUBLIC_DEV_SUPABASE_REDIRECT_URL` | no | Redirect target for sign-up confirmation emails during local development |
| `AI_GATEWAY_MODEL` | no | Overrides the synthesis model (default `anthropic/claude-sonnet-5.5`) |
| `AI_GATEWAY_QUICK_MODEL` | no | Overrides the quick model (default `anthropic/claude-haiku-5.5`) |

AI requests go through the Vercel AI Gateway. On Vercel (including v0 previews) the gateway authenticates automatically through OIDC, so no API key is required. If you run the app outside Vercel, provide gateway credentials for the AI SDK, for example `AI_GATEWAY_API_KEY` in your local env file.

### Database

The Postgres schema lives in `supabase/migrations/`:

| Migration | Purpose |
| --- | --- |
| `20261227161945_tabula_core_schema.sql` | Enums, tables, triggers, RPC functions, Row Level Security policies, and the Realtime publication |
| `20261227163253_join_public_room_observer_upgrade.sql` | Lets an existing observer take a participant seat in an active public lab whose default join role is participant |
| `20261227163435_qualify_pgcrypto_in_rpcs.sql` | Qualifies `pgcrypto` calls inside security-definer RPCs so invite-code and slug generation work with a pinned `search_path` |

Apply them with the Supabase CLI (`supabase link` then `supabase db push`) or by running the SQL files in order from the Supabase SQL editor.

Core tables: `profiles`, `rooms`, `room_members`, `contributions`, `contribution_links`, `reactions`, `contribution_flags`, `ai_summaries`.

All authorization is enforced in the database. Row Level Security policies rely on the helper functions `can_view_room`, `room_role`, `is_room_member`, `is_room_moderator`, and `can_post_in_room`, which gate every read and write. Mutations that touch several tables (creating a lab, joining by invite code, moderating, rotating invite codes) go through security-definer RPCs rather than multi-step client writes.

After applying the schema, add your app origin to **Authentication → URL Configuration** in Supabase, with `http://localhost:3000/auth/callback` (and the production equivalent) in the redirect allow list.

### Demo account

Tabula has a one-click demo: **Try the demo lab** on the landing page or **Enter the demo lab** on the sign-in page signs the visitor in to a shared Supabase Auth account and opens the seeded public lab *Should cities price curb parking by demand?* (`slug: pricing-the-curb`).

| Field | Value |
| --- | --- |
| Email | `demo@tabula.example.com` |
| Password | `TabulaDemo!2026` |
| Demo lab role | moderator — posting, linking, reacting, and the moderation queue work; the host seat belongs to a non-shared seed account, so the lab itself cannot be deleted |

The credentials are public by design and live in `lib/demo.ts`. The demo account is a real auth user, so it runs through the same RLS policies and RPCs as any other member. To rebuild the demo on a fresh Supabase project, apply the migrations, create four confirmed auth users (`demo@`, `maya@`, `daniel@`, `priya@tabula.example.com`), and seed the `pricing-the-curb` lab with its contributions, links, reactions, one open flag, and sample AI readings. If the lab is missing, the demo button falls back to the dashboard. Public labs, including the demo, stay readable without signing in.

## Project structure

```text
app/
  page.tsx                 Landing page
  auth/                    Sign-in / sign-up page and OAuth-style code callback
  dashboard/               Lab directory
  rooms/new/               New Lab studio
  rooms/[roomId]/          Lab workspace (thread, map, AI lab, moderation)
  settings/                Profile settings
  api/ai/                  summarize, steelman, tone-check route handlers
components/
  ai/                      AI synthesis panel and inline tone-check banner
  auth/                    Auth view
  dashboard/               Directory view
  discussion/              Composer, thread, cards, reactions, link/flag dialogs, argument map
  landing/                 Landing page sections
  layout/                  Editorial header, page container, protected route
  rooms/                   Workspace shell, sidebar, room settings, moderation queue, invite dialog
  settings/                Profile settings view
  states/                  Empty, loading, and error states
  ui/                      Shared shadcn/ui primitives
hooks/                     TanStack Query hooks for rooms, workspace data, profiles, AI lab, and Realtime
lib/
  ai/                      Prompt schemas, AI Gateway service, server context loader
  supabase/                Browser, server, admin, and session-refresh clients
  auth-context.tsx         Session state and auth actions
  tabula.ts                Domain metadata, permissions, and validation
  types.ts                 Database-aligned domain types
  errors.ts / format.ts    Error mapping and formatting helpers
supabase/migrations/       Postgres schema, RLS policies, and RPCs
tests/                     Vitest unit tests for domain rules, schemas, and helpers
proxy.ts                   Next.js 16 proxy that refreshes Supabase sessions
next.config.mjs            Response headers and report-only CSP
```

## Scripts

| Command | Description |
| --- | --- |
| `pnpm dev` | Start the development server |
| `pnpm build` | Production build (fails on TypeScript errors) |
| `pnpm start` | Serve the production build |
| `pnpm lint` | ESLint with `eslint-config-next` (core-web-vitals + TypeScript) |
| `pnpm typecheck` | `tsc --noEmit` |
| `pnpm test` | Vitest unit tests (role permissions, validation schemas, formatting, error mapping) |

## AI routes

| Route | Purpose | Persisted |
| --- | --- | --- |
| `POST /api/ai/summarize` | Neutral synthesis of a lab (themes, tensions, open questions) | Yes, in `ai_summaries` |
| `POST /api/ai/steelman` | Strongest good-faith case against the lab's leading position | Yes, in `ai_summaries` |
| `POST /api/ai/tone-check` | Quick tone hint for a draft contribution | No |

Each route authenticates the caller with their Supabase session, so Row Level Security decides which private labs and hidden contributions the prompt context may include. Model output is validated against Zod schemas before it is returned or stored.

## Security notes

- `SUPABASE_SERVICE_ROLE_KEY` is only imported by `lib/supabase/admin.ts`, which is used solely by the AI route handlers after the caller's session and membership have been verified.
- Markdown is rendered through `react-markdown` without raw HTML passthrough.
- `next.config.mjs` sends `X-Content-Type-Options`, `Referrer-Policy`, HSTS, `X-Frame-Options`, `Permissions-Policy`, and a `Content-Security-Policy-Report-Only` policy that allows the configured Supabase origin (HTTP and WebSocket).
- `proxy.ts` refreshes Supabase auth cookies on navigation.

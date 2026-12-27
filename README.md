# PayloadPulse

Lightweight webhook and AI agent tool-call drift linter that samples live JSON payloads, redacts PII before storage, diffs structural contracts via SHA-256 fingerprints, and generates copy-pasteable Zod and TypeScript patches.

- **Live:** [payloadpulse.vercel.app](https://payloadpulse.vercel.app)
- **Source:** [github.com/dorukaysor/PayloadPulse](https://github.com/dorukaysor/PayloadPulse)

---

## Features

- **Ingestion API (`POST /api/ingest`)** — Accepts raw webhook bodies (`X-PayloadPulse-Stream` header / `?stream=<name>`) and `{ stream, payload }` JSON envelopes, enforces a strict `128KB` streamed body cap, rate limits per project, and dispatches alerts post-response via Next.js `after()`.
- **Automatic PII & Secret Redaction** — Strips emails, Bearer tokens, JWTs, API keys (`sk_live_`, `whsec_`, `ghp_`, `AKIA...`, `xox...`), Luhn-valid payment cards, phone numbers, and high-entropy strings before persistence while preserving JSON structural types.
- **Canonical Structural Fingerprinting & Diff Engine** — Infers recursive ASTs, hashes canonical sorted schemas with SHA-256, classifies `breaking` vs. `non_breaking` drift, and supports exact/wildcard field muting (`$.meta.*`).
- **One-Click Zod & TypeScript Patches** — Auto-generates Zod validators, TypeScript interfaces, and unified diffs for every drift event.
- **Client-Side Zod Generator (`/tools/zod-generator`)** — Paste raw JSON, multiline `curl` commands, or HAR archives to generate Zod schemas locally with zero signup.
- **Dashboard (`/dashboard`)** — Overview metrics, searchable streams table, side-by-side diff viewer, **Accept as new baseline**, **Mute field**, **Mute event**, Slack/Discord/HTTPS webhook alert channels (with SSRF protection and 1-hour deduplication), and one-time `pp_live_...` API key rotation.

---

## Stack

- **Framework:** Next.js 16 (App Router, TypeScript, Tailwind CSS v4)
- **Database & Auth:** Supabase (Postgres + Auth + RLS) with Drizzle ORM
- **Rate Limiting & Cache:** Upstash Redis
- **Hosting & Cron:** Vercel
- **Local / Demo Mode:** Built-in in-memory fallback when env vars are unset

---

## Local Quickstart

```bash
npm install
npm run dev
```

Without `.env.local`, PayloadPulse runs in **local demo mode** with seeded streams (`stripe.invoice.paid`, `agent.search_customers`, `github.pull_request`) and a dev API key:

```bash
curl -X POST http://localhost:3000/api/ingest \
  -H "Authorization: Bearer pp_live_dev_demo_key_payloadpulse_01" \
  -H "X-PayloadPulse-Stream: stripe.invoice.paid" \
  -d '{"amount":"59.00","customer_email":"buyer@acme.io"}'
```

### Verification Commands

```bash
npm test          # Vitest unit tests (32 tests across 11 files)
npm run typecheck # Next typegen + tsc --noEmit
npm run lint      # ESLint
npm run build     # Production build
```

---

## Deployment

1. Import this repository into [Vercel](https://vercel.com/new).
2. Add environment variables from [`.env.example`](.env.example):
   - `NEXT_PUBLIC_APP_URL=https://payloadpulse.vercel.app`
   - Optional for persistence: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `DATABASE_URL`, `DIRECT_DATABASE_URL`, `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`, `CRON_SECRET`.
3. Push the Drizzle schema and apply RLS policies:
   ```bash
   npm run db:generate
   npm run db:migrate
   # Run supabase/migrations/0001_rls.sql in Supabase SQL Editor
   ```
4. `vercel.json` automatically schedules the daily retention cleanup cron (`/api/cron/cleanup`).

---

## Routes

| Route | Purpose |
| :--- | :--- |
| `/` | Landing page with interactive diff bench & redaction table |
| `/tools/zod-generator` | Client-side cURL / JSON / HAR → Zod generator |
| `/docs` | Ingest API reference & self-hosting guide |
| `/dashboard` | Workspace overview, streams, diff timeline, alerts & settings |
| `/api/ingest` | `POST` payload ingestion endpoint |
| `/api/cron/cleanup` | Scheduled retention cleanup (`CRON_SECRET`) |
| `/api/webhooks/billing` | Optional Stripe webhook sync |

---

## License

MIT

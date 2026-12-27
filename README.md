<div align='center'>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="public/logo-wordmark-dark.svg" />
  <source media="(prefers-color-scheme: light)" srcset="public/logo-wordmark-light.svg" />
  <img alt="PayloadPulse" src="public/logo-wordmark-dark.svg" width="240" />
</picture>

Webhook and AI agent tool-call drift linter. Samples live JSON payloads, redacts PII/secrets before storage, computes canonical SHA-256 schema fingerprints, detects breaking vs. non-breaking drift, sends deduplicated alerts, and generates Zod/TypeScript patches.

[![visit the website](https://img.shields.io/badge/visit_the_website-%23000000.svg?style=for-the-badge&logo=website)](https://payloadpulse.vercel.app)

<br />

![hero](public/screenshots//hero.png)

</div>

## What it does

- **`POST /api/ingest`** — Accepts raw webhook bodies (`X-PayloadPulse-Stream` header or `?stream=<name>`) and `{ stream, payload }` envelopes. Bearer API key auth (`pp_live_...`), per-project sliding-window rate limiting, strict `128KB` streamed body cap, and post-response alert dispatch via `after()`.
- **Pre-persistence redaction** — Strips sensitive keys, Bearer tokens, JWTs, provider API keys, emails, Luhn-valid card numbers, phone numbers, and high-entropy strings while preserving JSON types.
- **Fingerprinting & diffing** — Canonicalizes object keys and unions, hashes with SHA-256, classifies `breaking` vs. `non_breaking` drift, supports exact/wildcard field muting (`$.meta.*`), and deduplicates repeated open drift events.
- **Patch generation** — Emits copyable Zod schemas, TypeScript interfaces, and unified diffs.
- **Alert routing** — Slack, Discord, and generic HTTPS webhooks with SSRF protection, `5s` timeout, and 1-hour deduplication locks.
- **`/tools/zod-generator`** — Client-side JSON, cURL, and HAR to Zod/TypeScript converter (no signup, nothing uploaded).
- **`/dashboard`** — Project overview, streams table, side-by-side diff viewer, baseline promotion, field/event muting, alert channel management, and one-time API key rotation.
- **Themes** — Light/dark modes, 5 accent presets, and switchable liquid-glass materials (`hybrid`, `frosted`, `liquid`).

![dif bench](public/screenshots/diff-bench.png)
![free zod generator](public/screenshots/zod-generator.png)

## Stack

- Next.js 16 (App Router, TypeScript, Tailwind CSS v4)
- Supabase (Postgres, Auth, RLS) + Drizzle ORM
- Upstash Redis (rate limiting + alert deduplication)
- Vercel (hosting + daily retention cleanup cron)

Without database/Redis environment variables, the app runs locally or on Vercel using its built-in seeded in-memory store.

## Local setup

```bash
npm install
npm run dev
```

Send a sample payload in demo mode:

```bash
curl -X POST http://localhost:3000/api/ingest \
  -H "Authorization: Bearer pp_live_dev_demo_key_payloadpulse_01" \
  -H "X-PayloadPulse-Stream: stripe.invoice.paid" \
  -H "Content-Type: application/json" \
  -d '{"amount":"59.00","customer_email":"buyer@acme.io"}'
```

## Scripts

```bash
npm test          # Vitest unit tests
npm run typecheck # next typegen && tsc --noEmit
npm run lint      # ESLint
npm run build     # Production build
npm run db:generate
npm run db:migrate
```

## Environment variables

Copy `.env.example` to `.env.local` (or configure in Vercel):

| Variable                        | Required        | Purpose                                      |
| :------------------------------ | :-------------- | :------------------------------------------- |
| `NEXT_PUBLIC_APP_URL`           | Yes             | Base URL (`https://payloadpulse.vercel.app`) |
| `NEXT_PUBLIC_SUPABASE_URL`      | For persistence | Supabase project URL                         |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | For persistence | Supabase anon key                            |
| `SUPABASE_SERVICE_ROLE_KEY`     | For persistence | Server-only Supabase service role key        |
| `DATABASE_URL`                  | For persistence | Pooled Postgres connection URL (port `6543`) |
| `DIRECT_DATABASE_URL`           | For migrations  | Direct Postgres URL (port `5432`)            |
| `UPSTASH_REDIS_REST_URL`        | For Redis       | Upstash REST URL                             |
| `UPSTASH_REDIS_REST_TOKEN`      | For Redis       | Upstash REST token                           |
| `CRON_SECRET`                   | For cron        | Bearer secret for `GET /api/cron/cleanup`    |
| `STRIPE_*`                      | Optional        | Only if enabling Stripe subscription sync    |

When enabling Supabase, run `npm run db:generate && npm run db:migrate`, apply `supabase/migrations/0001_rls.sql` in the SQL Editor, and add `https://payloadpulse.vercel.app/auth/callback` to Supabase Auth redirect URLs.

## Routes

| Route                   | Description                                            |
| :---------------------- | :----------------------------------------------------- |
| `/`                     | Landing page and interactive diff bench                |
| `/tools/zod-generator`  | Client-side JSON / cURL / HAR to Zod converter         |
| `/docs`                 | Ingest API reference and self-hosting guide            |
| `/dashboard`            | Overview, streams, diff timeline, alerts, and settings |
| `/login`, `/signup`     | Authentication pages                                   |
| `/api/ingest`           | `POST` payload ingestion endpoint                      |
| `/api/cron/cleanup`     | `GET` retention cleanup cron                           |
| `/api/webhooks/billing` | Optional Stripe webhook handler                        |

## License

[MIT](LICENSE.md)

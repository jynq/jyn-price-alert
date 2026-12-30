# jyn-price-alert

**English** | [Polski](README.pl.md)

Tracks product prices and stock in online shops, keeps a 60-day history and alerts when a price drops or a product returns. Supports Media Expert, Morele, x-kom and Ceneo, in Polish and English.

![Price chart, alert settings and change log of a product](docs/panel.png)

## Features

- Add a product by link with a price preview
- Alerts by e-mail, Discord or in the panel; checks from every 15 minutes to daily
- Polite reading: one request per 5 s and shop, blocked requests are not worked around
- Built-in test shop that changes prices on demand

Stack: Next.js, TypeScript, PostgreSQL, Drizzle, pg-boss.

## Installation

Requires Node.js 22 or newer and Docker.

```bash
git clone https://github.com/jynq/jyn-price-alert.git
cd jyn-price-alert
npm install
cp .env.example .env
docker compose up -d database
npm run db:migrate
npm run dev   # http://localhost:3000, test shop at /en/shop
```

## Checks and build

```bash
npm run lint
npm run typecheck
npm test          # database tests need TEST_DATABASE_URL and erase it
npm run build
```

## Configuration

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | PostgreSQL connection string |
| `APP_URL` | Address of the app |
| `WORKER_ENABLED` | `true` checks due products every minute |
| `WORKER_SECRET` | Protects `POST /api/worker` for external schedulers |
| `SMTP_URL`, `ALERT_EMAIL_FROM`, `ALERT_EMAIL_TO` | E-mail alerts |
| `DISCORD_WEBHOOK_URL` | Discord alerts |
| `DEMO_MODE`, `CRON_SECRET` | Public demo and its daily reset |

The panel has no login: keep it on a private network or publish it with `DEMO_MODE=true`.

## Run at home

`docker compose up -d --build` starts the database, panel and worker at http://localhost:3000.

## Demo on Vercel

Create a role (`create role price_alert login password '<password>'; grant create on database postgres to price_alert;`), run `npm run db:migrate` with it, then set `DATABASE_URL`, `DEMO_MODE=true` and `CRON_SECRET` in Vercel. On Supabase use the transaction pooler with user `price_alert.<project-ref>` and `?uselibpqcompat=true&sslmode=require`.

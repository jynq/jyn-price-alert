# jyn-price-alert

Tracks product prices and stock in online shops, keeps a 60-day history and sends an alert when a price drops or a product returns.

![Price chart, alert settings and change log of a product](docs/panel.png)

- Add a product by link, with a preview of the price before saving
- Alerts for a price below an amount, a percentage drop or a return to stock, by e-mail, Discord or in the panel
- Checks from every 15 minutes to once a day
- Light and dark theme
- Built-in test shop that changes prices on demand, so everything can be tried without a real shop
- Polish and English interface

Supported shops: Media Expert, Morele, x-kom and Ceneo.

## How it works

```mermaid
flowchart LR
  schedule[Every minute] --> worker[Worker]
  worker --> queue[(Queue in PostgreSQL)]
  worker -->|one request per 5 s and shop| shops[Shop pages]
  worker --> database[(Prices and history)]
  worker --> channels[E-mail, Discord, panel]
  database --> panel[Panel]
```

- **Reading prices.** Shops publish the price and stock as JSON-LD, so one reader handles all of them. It only contacts shops from `src/pricing/shops.ts`, checks every redirect against that list and marks prices that need a coupon.
- **Checks.** Temporary failures are retried three times with growing delays. A blocked request is not retried or worked around. A price change above 50% needs a second reading.
- **Alerts.** An alert is sent once, when its condition becomes true, and again only after the condition stops being true. Failed messages are retried up to five times.

Stack: Next.js, TypeScript, PostgreSQL, Drizzle ORM, pg-boss, next-intl and Vitest.

## Development

Requires Node.js 22+ and Docker.

```sh
cp .env.example .env
docker compose up -d database
npm install
npm run db:migrate
npm run dev
```

The app runs at http://localhost:3000 and the test shop at http://localhost:3000/en/shop.

| Command | Purpose |
| --- | --- |
| `npm run db:generate` | New migration after a change in `src/database/schema.ts` |
| `npm run lint` | ESLint, including a ban on untranslated text in components |
| `npm run typecheck` | TypeScript |
| `npm test` | Vitest; database tests need `TEST_DATABASE_URL` and erase the data in that database |
| `npm run build` | Production build |

Interface texts live in `messages/`, one file per language.

## Configuration

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | PostgreSQL connection string |
| `APP_URL` | Address of the app; on Vercel it defaults to the production domain |
| `WORKER_ENABLED` | `true` checks the products that are due every minute, as long as the app runs |
| `WORKER_SECRET` | Protects `POST /api/worker` |
| `SMTP_URL`, `ALERT_EMAIL_FROM`, `ALERT_EMAIL_TO` | E-mail alerts, for example `smtps://user:password@host:465` |
| `DISCORD_WEBHOOK_URL` | Discord alerts |
| `DEMO_MODE` | `true` turns the app into a public demo |
| `CRON_SECRET` | Protects the daily reset of the demo |

The panel has no login. Run it on a private network, or publish it with `DEMO_MODE=true`.

Without `WORKER_ENABLED`, any scheduler can start the checks:

```sh
curl -X POST -H "Authorization: Bearer $WORKER_SECRET" http://localhost:3000/api/worker
```

## Run at home

Real shops are meant to be read from a home computer. This starts the database, the panel and the worker:

```sh
docker compose up -d --build
```

The panel is at http://localhost:3000 and is reachable only from that computer. The containers come back after a restart, if Docker starts at login. To send alerts by e-mail or Discord, put their variables in `.env` and run the command again. `docker compose logs -f app` shows the checks.

## Demo on Vercel

With `DEMO_MODE=true` the app reads only its own test shop, blocks changes to products and alerts, and resets its data once a day.

1. Create a database role. All tables live in the `price_alert` and `price_alert_queue` schemas, so the database can be shared with other projects:

   ```sql
   create role price_alert login password '<password>';
   grant create on database postgres to price_alert;
   ```

2. Run `npm run db:migrate` with `DATABASE_URL` set to that role.
3. Import the repository in Vercel and set `DATABASE_URL`, `DEMO_MODE=true` and `CRON_SECRET`.

For Supabase, take the transaction pooler address from the Connect dialog, use `price_alert.<project-ref>` as the user and add `?uselibpqcompat=true&sslmode=require`.

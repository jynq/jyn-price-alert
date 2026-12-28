# jyn-price-alert

Product price and stock monitor with change history and alerts. Work in progress.

## Development

Requires Node.js 22+ and Docker.

```sh
cp .env.example .env
docker compose up -d
npm install
npm run db:migrate
npm run dev
```

The app runs at http://localhost:3000 and the database check at http://localhost:3000/api/health.

| Command | Purpose |
| --- | --- |
| `npm run db:generate` | New migration after a change in `src/database/schema.ts` |
| `npm run lint` | ESLint, including a ban on untranslated text in components |
| `npm run typecheck` | TypeScript |
| `npm test` | Vitest; database tests need `TEST_DATABASE_URL` and erase the data in that database |
| `npm run build` | Production build |

Interface texts live in `messages/`, one file per language.

## Reading prices

`src/pricing` fetches a product page and reads the price and stock from its JSON-LD. It only contacts the shops listed in `src/pricing/shops.ts`, checks every redirect against that list, and marks prices that need a coupon.

The built-in test shop at `/en/shop` changes prices and stock on demand. Set `APP_URL` to the address of the app so the reader accepts it.

## Worker

`POST /api/worker` checks every product that is due, then stops. It runs for up to 4 minutes, so any scheduler can wake it:

```sh
curl -X POST -H "Authorization: Bearer $WORKER_SECRET" http://localhost:3000/api/worker
```

Jobs live in PostgreSQL through pg-boss. Temporary failures are retried three times with growing delays, requests to one shop are at least 5 seconds apart, and a price change above 50% needs a second reading.

## Alerts

Alerts are sent through the channels configured in `.env`:

| Channel | Variables |
| --- | --- |
| E-mail | `SMTP_URL` (`smtps://user:password@host:465`), `ALERT_EMAIL_FROM`, `ALERT_EMAIL_TO` |
| Discord | `DISCORD_WEBHOOK_URL` |

## Sharing a database

All tables live in the `price_alert` and `price_alert_queue` schemas, so the app can share a PostgreSQL database with other projects. Give it its own role:

```sql
create role price_alert login password '<password>';
grant create on database postgres to price_alert;
```

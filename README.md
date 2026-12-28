# jyn-price-alert

Product price and stock monitor with change history and alerts. Work in progress.

## Development

Requires Node.js 22+ and Docker.

```sh
cp .env.example .env
docker compose up -d
npm install
npm run dev
```

The app runs at http://localhost:3000 and the database check at http://localhost:3000/api/health.

| Command | Purpose |
| --- | --- |
| `npm run lint` | ESLint, including a ban on untranslated text in components |
| `npm run typecheck` | TypeScript |
| `npm test` | Vitest |
| `npm run build` | Production build |

Interface texts live in `messages/`, one file per language.

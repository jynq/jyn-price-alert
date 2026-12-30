# jyn-price-alert

[English](README.md) | **Polski**

Śledzi ceny i dostępność produktów w sklepach internetowych, trzyma 60 dni historii i powiadamia, gdy cena spada lub produkt wraca. Obsługuje Media Expert, Morele, x-kom i Ceneo, po polsku i angielsku.

![Wykres ceny, ustawienia alertów i dziennik zmian produktu](docs/panel.png)

## Funkcje

- dodawanie produktu linkiem z podglądem ceny
- alerty e-mailem, na Discordzie lub w panelu; sprawdzanie od co 15 minut do raz dziennie
- ostrożne odczytywanie: jedno żądanie na 5 s na sklep, blokad nie obchodzimy
- wbudowany sklep testowy, który zmienia ceny na żądanie

Stos: Next.js, TypeScript, PostgreSQL, Drizzle, pg-boss.

## Instalacja

Wymaga Node.js 22 lub nowszego i Dockera.

```bash
git clone https://github.com/jynq/jyn-price-alert.git
cd jyn-price-alert
npm install
cp .env.example .env
docker compose up -d database
npm run db:migrate
npm run dev   # http://localhost:3000, test shop at /en/shop
```

## Testy i build

```bash
npm run lint
npm run typecheck
npm test          # database tests need TEST_DATABASE_URL and erase it
npm run build
```

## Konfiguracja

| Zmienna | Do czego |
| --- | --- |
| `DATABASE_URL` | Adres bazy PostgreSQL |
| `APP_URL` | Adres aplikacji |
| `WORKER_ENABLED` | `true` sprawdza co minutę produkty, na które przyszła pora |
| `WORKER_SECRET` | Chroni `POST /api/worker` dla zewnętrznego harmonogramu |
| `SMTP_URL`, `ALERT_EMAIL_FROM`, `ALERT_EMAIL_TO` | Alerty e-mail |
| `DISCORD_WEBHOOK_URL` | Alerty na Discordzie |
| `DEMO_MODE`, `CRON_SECRET` | Publiczne demo i jego codzienny reset |

Panel nie ma logowania: trzymaj go w sieci prywatnej albo publikuj z `DEMO_MODE=true`.

## Uruchomienie w domu

`docker compose up -d --build` uruchamia bazę, panel i workera pod http://localhost:3000.

## Demo na Vercel

Utwórz rolę (`create role price_alert login password '<hasło>'; grant create on database postgres to price_alert;`), uruchom z nią `npm run db:migrate`, a w Vercel ustaw `DATABASE_URL`, `DEMO_MODE=true` i `CRON_SECRET`. W Supabase użyj transaction poolera z użytkownikiem `price_alert.<project-ref>` i `?uselibpqcompat=true&sslmode=require`.

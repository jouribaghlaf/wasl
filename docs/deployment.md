# Deployment

The UI is a static SPA (Vite build, `HashRouter`, relative `base: './'`), so it runs on any static host **without a backend**: the engine and domain logic run in the browser and state is kept in `localStorage`.

## Build locally

```bash
npm ci
```

```bash
npm run build
```

```bash
npm run preview
```

Output: `dist/`. Open `http://localhost:4173`.

## Static hosting (free tiers)

Config files are included; **no deployment has been made from this build** (the build environment had no network access to Vercel/Netlify and no account credentials). Deploying publicly requires the project owner's approval and their own login.

| Host | File | Notes |
|---|---|---|
| Vercel | `vercel.json` | framework `vite`, output `dist`, security headers |
| Netlify | `netlify.toml` | `npm run build`, publish `dist`, security headers |
| GitHub Pages | — | upload `dist/` (works thanks to `HashRouter` + relative base) |

Steps (Vercel example, run by the owner):

```bash
npx vercel login
```

```bash
npx vercel --prod
```

After a real URL exists, generate the QR code from that URL only:

```bash
npx qrcode -o docs/qr-demo.png "https://<your-real-url>"
```

## Optional API server

```bash
cp .env.example .env
```

```bash
npm run server
```

* Node ≥ 22.5 (uses the built-in `node:sqlite`; Node prints an "experimental" warning).
* `WASL_DB_PATH` — SQLite file (default `server/database/wasl.db`, git-ignored).
* `WASL_API_KEY` — optional shared key for `/api/*`.
* Hosting the API (e.g. a container platform) is outside the free static deployment and was not done.

## CI

`.github/workflows/ci.yml` runs on push/PR: install → typecheck → lint → unit & integration tests → engine evaluation → build → Playwright e2e (Chromium).

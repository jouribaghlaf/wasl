# WASL (وَصْل) — Execution Plan

Hackathon prototype for the Elm hackathon track «ذكاء التشغيل وتكامل منظومة الحج والعمرة».

## Environment findings (checked at start)

| Item | Result | Consequence |
|---|---|---|
| Node / npm | 22.23 / 10.9 | `node:sqlite` is built in, so the server needs no native DB build |
| npm registry | reachable | all libraries installed locally |
| elm.sa | blocked by sandbox network policy | official Elm logo **not** downloaded; a slot is provided in `public/assets/logos/` and the config |
| OpenStreetMap tiles | blocked | operational map is an offline SVG schematic (labelled as a schematic) |
| Hugging Face | blocked | no neural embedding model can be downloaded; the engine uses a pluggable embedding interface with a local concept-vector model |
| Vercel / Netlify APIs | blocked, no credentials | deployment config prepared; live deploy needs the owner's login |
| GitHub CLI | installed, token invalid | repository creation needs the owner to sign in |

## Phases

1. **Foundation** — scaffold (Vite + React + TS strict + Tailwind v4), central config, design tokens, seeded data generator (≥100 complaints, ground truth, operational data, knowledge base).
2. **Core intelligence** — `src/engine`: Arabic normalisation → concept vectors + char n-gram TF-IDF → multi-factor relationship scoring with evidence → clustering → issue detection → hypotheses → recommendations (RAG over knowledge base) → evaluation (precision/recall/F1 on a held-out split).
3. **Core UX** — shell (sidebar, top bar, search, alerts, roles), dashboard, complaints, issues, issue detail, relationship graph, recommendations.
4. **Demo experience** — guided 11-step presentation, simulated CRM complaint, live analysis, approval, impact, reset.
5. **Additional** — operational map, reports/KPIs, settings & integration, About WASL, CSV export.
6. **QA** — Vitest unit + integration (REST API), Playwright e2e + screenshots, lint, typecheck, build.
7. **Delivery** — docs, README (EN/AR), CI, deploy config, ZIP backup; GitHub/deploy/QR once credentials exist.

## Key decisions

- One **domain service** (`src/services/domain.ts`) holds all state transitions. The browser uses it directly (so a static deploy works with no backend); the Express server wraps the same functions as REST and persists to SQLite.
- The engine never closes or deletes complaints; linking is a relationship record with status `suggested | confirmed | rejected`.
- Scores are shown as **evidence strength** bands (قوية/متوسطة/ضعيفة), not as calibrated probabilities.

## Status (end of build session)

| Phase | Status |
|---|---|
| 1–5 | done — all pages, demo mode, map, reports, settings, About |
| 6 QA | done — typecheck, lint, build; Vitest unit + API integration; Playwright e2e + screenshots |
| 7 Delivery | docs, READMEs, CI, templates, deploy configs, ZIP backup done; **GitHub repo, public deploy and QR pending the owner's login and approval** |

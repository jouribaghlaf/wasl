<div align="center">
  <img src="public/assets/logos/wasl-logo.svg" alt="WASL logo" width="220" />

  <h1>وَصْل — WASL</h1>

  <p><b>نربط الشكاوى، لنكتشف المشكلة، ونصل إلى الحل.</b><br/>
  <i>Multiple complaints, one shared problem, one coordinated response.</i></p>

  <p>Elm hackathon · Track: «ذكاء التشغيل وتكامل منظومة الحج والعمرة»</p>
</div>

[![CI](https://github.com/jouribaghlaf/wasl/actions/workflows/ci.yml/badge.svg)](https://github.com/jouribaghlaf/wasl/actions/workflows/ci.yml)

**Live demo:** https://wasl-hajj-intelligence.vercel.app · [QR code](docs/qr/wasl-vercel-qr.png)

> **Disclaimer.** Independent hackathon prototype. It is **not** an official product of Elm or of the Ministry of Hajj and Umrah and has **no** connection to any real CRM. All data is fictional and all procedures and actions are simulated. [Arabic README](README.ar.md)

## The problem

Pilgrims report issues through the unified number; agents record each one as text in the beneficiary CRM, where it is handled as a separate case. Yet several complaints with different wording and different categories — *the bus didn't come*, *we arrived late to our housing*, *we missed lunch*, *we're waiting in the sun* — often come from **one operational failure**. Treating them separately duplicates effort and delays fixing the root cause.

## What WASL does

An AI layer **on top of** the CRM (it does not replace it):

1. Understands Arabic complaints and links them **semantically, temporally, geographically and operationally** — across categories.
2. Avoids linking complaints that look alike but come from a different place or time; sends ambiguous ones to **human review**.
3. Groups linked complaints into a **shared operational issue** with priority and an anomaly signal.
4. Proposes a **possible** root cause with explainable evidence — never presented as certain.
5. Retrieves **recommendations** (RAG over a knowledge base) for people to approve, reject, edit, assign and execute.
6. Tracks **impact** after the intervention; closing requires the responsible official's confirmation.

![Analysis result](docs/screenshots/04-analysis-result.png)

| | |
|---|---|
| ![Overview](docs/screenshots/01-overview.png) | ![Issue detail](docs/screenshots/05-issue-detail.png) |
| ![Relationship graph](docs/screenshots/07-relationship-graph.png) | ![Recommendations](docs/screenshots/08-recommendations.png) |
| ![Monitoring](docs/screenshots/09-monitoring.png) | ![Reports](docs/screenshots/11-reports.png) |

More in [`docs/screenshots`](docs/screenshots).

## Quick start

```bash
git clone https://github.com/jouribaghlaf/wasl.git && cd wasl
```

```bash
npm install
```

```bash
npm run dev
```

Open http://localhost:5173 and click **«بدء العرض التجريبي»** for the guided 11-step demo ([demo guide](docs/demo-guide.md)). No API keys or backend needed.

Optional mock CRM API (Express + SQLite):

```bash
npm run server
```

## Architecture

```mermaid
flowchart RL
    CRM["CRM (simulated)"] --> V["Validation"] --> N["Arabic NLP"] --> S["Semantic analysis"] --> R["Contextual relationships"]
    R --> C["Clustering"] --> I["Operational issue"] --> H["Possible root cause"] --> K["Recommendations (RAG)"]
    K --> A["Human approval"] --> D["Dashboard"] --> M["Impact monitoring"]
```

Details: [architecture](docs/architecture.md) · [AI engine](docs/ai-engine.md) · [API](docs/api.md) · [deployment](docs/deployment.md) · [security](docs/security.md) · [limitations & roadmap](docs/limitations.md) · [business model & Elm alignment](docs/business-model.md)

**Stack:** React 19 · TypeScript (strict) · Vite · Tailwind CSS v4 · zustand · Zod · Recharts · React Flow · Express 5 · SQLite (`node:sqlite`) · Vitest · Testing Library · Playwright.

## Real vs simulated

| Real (implemented & tested) | Simulated / fictional |
|---|---|
| Arabic normalisation, concept extraction, vector similarity | CRM integration (mock adapter) |
| Multi-factor relationship scoring with evidence and context gates | All complaints, sites, groups, providers |
| Clustering, issue detection, hypotheses, RAG recommendations | Operational records and knowledge base |
| Issue lifecycle, roles/permissions, audit log, KPIs | Post-intervention impact projections |
| Evaluation (Precision / Recall / F1 on a held-out split) | Roles (no authentication), notifications |
| REST API with validation and SQLite | |

The default engine is explainable NLP + rules — **not a neural model**.

## Results on fictional ground truth

`npm run evaluate` — pairwise linking quality:

| Split | Precision | Recall | F1 | Decoys wrongly linked | Ambiguous auto-linked |
|---|---|---|---|---|---|
| tuning (52 complaints) | 1.000 | 1.000 | 1.000 | 0/4 | 0/4 |
| **held-out test (54)** | **1.000** | **0.821** | **0.902** | 0/3 | 0/4 |

These are measured on synthetic data written for the prototype; real accuracy requires a pilot on anonymised real complaints.

**Initial project targets (المستهدفات الأولية للمشروع — goals, not results):** −50 % time to detect · −30 % time to resolve · −40 % duplicated handling · −25 % recurrence.

## Quality checks

| Command | What |
|---|---|
| `npm run typecheck` | TypeScript strict (app, server, tests) |
| `npm run lint` | ESLint |
| `npm test` | Vitest unit + API integration tests |
| `npm run test:e2e` | Playwright (demo journey, intake, navigation/RTL, roles, search) — run `npm run build` first |
| `npm run screenshots` | regenerates `docs/screenshots` |
| `npm run evaluate` | engine metrics per split |

## Limitations & roadmap

See [docs/limitations.md](docs/limitations.md). In short: synthetic data, lexicon-based semantics, simulated CRM/impact, no real authentication. Next: pilot on anonymised data, local Arabic embeddings, read-only CRM adapter, learning from human feedback, production hardening.

## Team

| Name | Specialty | Role |
|---|---|---|
| جوري ماجد بغلف — Team lead | AI | Project leadership, product management, analysis of operational needs |
| رفال أحمد زين الدين | AI | AI engine and semantic analysis |
| غدير سامي نفادي | AI | Data analysis, relationship discovery, model evaluation |
| رغد عناد الشريف | Computer Science | System development, interfaces, technical integration |

## Logos

The WASL logo (`public/assets/logos/`) is original to this project. The Elm logo is **not** bundled; if added (see `public/assets/logos/README.md`), it is used only to indicate hackathon participation, unmodified.

# Architecture — وَصْل (WASL)

> Independent hackathon prototype. All data is fictional; no connection to any real CRM, ministry system or Elm product.

## 1. Overview

WASL is an **operational-intelligence layer on top of an existing beneficiary CRM**. It does not replace the CRM: it reads complaints, discovers relationships between complaints that differ in wording and category, groups them into shared operational issues, proposes *possible* root causes with evidence, retrieves recommendations, and tracks the impact of human-approved interventions.

```mermaid
flowchart RL
    CRM["CRM (simulated)<br/>MockCrmAdapter"] --> V["Validation (Zod)"]
    V --> N["Arabic normalisation<br/>(diacritics, hamza, ta marbuta, digits, light stemming)"]
    N --> S["Semantic layer<br/>concept lexicon + hashed char 3-grams<br/>(ConceptVectorEmbedder)"]
    S --> R["Contextual relationships<br/>time · place · group · provider ·<br/>service-dependency graph · operational records"]
    R --> C["Clustering<br/>(union-find + pruning)"]
    C --> I["Operational issues<br/>(priority, anomaly z-score)"]
    I --> H["Root-cause hypotheses<br/>(upstream signal via BFS)"]
    H --> K["RAG recommendations<br/>(fictional knowledge base)"]
    K --> A["Human approval<br/>(roles & permissions)"]
    A --> D["Operations dashboard"]
    D --> M["Impact monitoring<br/>(observed + simulated)"]
    M -. "persisting? re-assess" .-> I
```

## 2. Runtime topology

| Mode | What runs | Persistence | Use |
|---|---|---|---|
| **Static (default)** | React SPA only; the domain service and engine run in the browser | `localStorage` (`wasl-state-v1`) | hackathon demo, static hosting (Vercel/Netlify/GitHub Pages) |
| **With API** | SPA + Express mock CRM API (`npm run server`) | SQLite via `node:sqlite` | integration demos, API tests |

Both modes call **the same pure domain functions** (`src/services/domain.ts`), so behaviour is identical with or without a backend.

```mermaid
flowchart TB
    subgraph Browser
      UI["React 19 pages<br/>(RTL, Tailwind v4)"] --> Store["zustand store<br/>apply(fn)"]
      Store --> Domain["Domain service<br/>(pure state → state)"]
      Domain --> Engine["AI engine<br/>src/engine/*"]
    end
    subgraph Server["Express server (optional)"]
      Routes["REST routes + Zod"] --> Svc["WaslService"] --> Domain2["Same domain service"] --> Engine2["Same engine"]
      Svc --> DB[("SQLite")]
    end
```

## 3. Source layout

```
src/
  adapters/crm/        CrmAdapter interface + MockCrmAdapter (simulated)
  config/              app.config.ts (names, team, targets, colours), taxonomy.ts (categories, statuses, roles)
  data/                fictional seed generator, locations, operational records, knowledge base
  engine/              normalize → concepts → embeddings → relationship → cluster → hypotheses → recommendations → issues → analyzer → evaluation
  services/            domain.ts (all state transitions + audit), seed.ts, metrics.ts, evaluationDataset.ts
  stores/              zustand stores (app state + UI state)
  features/            demo mode, intake dialog, recommendation card, impact chart
  components/          ui kit (buttons, cards, dialogs, forms, states…), domain widgets, brand
  pages/               the 9 sidebar pages + issue detail + About + 404
server/                Express app factory, routes, middleware, SQLite store
tests/                 unit, integration (supertest), e2e (Playwright), fixtures
scripts/evaluate.ts    prints Precision / Recall / F1 per split
```

## 4. Data model

```mermaid
erDiagram
    COMPLAINT ||--o{ RELATIONSHIP : "source/target"
    COMPLAINT }o--o| OPERATIONAL_ISSUE : "linked to"
    OPERATIONAL_ISSUE ||--|{ HYPOTHESIS : "has"
    OPERATIONAL_ISSUE ||--o{ RECOMMENDATION : "has"
    RECOMMENDATION }o--o{ KNOWLEDGE_ENTRY : "retrieved from"
    OPERATIONAL_ISSUE ||--o| IMPACT_RECORD : "monitored by"
    OPERATIONAL_RECORD }o--o{ RELATIONSHIP : "supports (evidence)"
    AUDIT_ENTRY }o--|| COMPLAINT : "about"
    AUDIT_ENTRY }o--|| OPERATIONAL_ISSUE : "about"

    COMPLAINT {
      string id "CRM-26-NNNN"
      string title
      string text
      enum category "transport|housing|catering|cleaning|field|communication|organization"
      string locationId
      string groupId
      datetime createdAt
      enum analysisStatus "pending|linked|needs_review|standalone"
      string issueId
    }
    RELATIONSHIP {
      string id "REL:a|b"
      float score
      enum band "strong|moderate|weak"
      enum status "suggested|confirmed|rejected"
      json factors
      json evidence
    }
    OPERATIONAL_ISSUE {
      string id "ISS-NNN"
      string title
      enum status "new|pending_verification|confirmed|pending_approval|in_progress|monitoring|resolved"
      enum priority
      string rootSignal
      datetime detectedAt
      datetime interventionAt
      datetime resolvedAt
      json timeline
    }
    HYPOTHESIS {
      string statement
      bool isPrimary
      enum status "proposed|confirmed|rejected"
      json supporting
      json verificationNeeded
    }
    RECOMMENDATION {
      string id "REC-NNN"
      enum status "proposed|approved|rejected|info_requested|assigned|in_progress|completed"
      string agency
      json kbRefs
      json history
    }
```

Types live in `src/types/domain.ts`. The SQLite store keeps the whole `AppState` as one JSON document (`app_state`) plus an `api_log` table — adequate for a prototype; a production version would normalise these entities into tables and keep the audit log append-only.

## 5. Issue lifecycle

`new → pending_verification → confirmed → pending_approval → in_progress → monitoring → resolved`

* Confirming a hypothesis is a human action (supervisor or decision maker).
* Approving a recommendation moves the issue to `in_progress`.
* Completing the last approved action moves it to `monitoring` and starts the impact series.
* **Closing requires explicit confirmation** by a decision maker and is blocked while complaints persist.
* Every transition writes an audit entry and a timeline event.

## 6. Key design decisions

* **Explainability first** — every relationship stores its factor scores, supporting evidence and counter-evidence; scores are shown as ordinal evidence bands, not calibrated probabilities.
* **Context gates** — high text similarity alone never links two complaints: time/place/content gates cap the score (see `docs/ai-engine.md`).
* **Human in the loop** — the engine suggests; people confirm causes, approve actions and close issues.
* **Swappable AI** — `EmbeddingProvider` is an interface (ready for a local Arabic embedding model); the engine runs fully offline.
* **Deterministic data** — seeded generator (`SEED = 1447`) so demos, tests and metrics are reproducible.

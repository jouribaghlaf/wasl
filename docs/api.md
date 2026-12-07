# Mock CRM REST API

Express 5 + Zod + SQLite (`node:sqlite`). Start it with:

```bash
npm run server
```

Base URL `http://localhost:8787/api`. During `npm run dev`, Vite proxies `/api` to it. **All data is fictional; this is not a connection to any real CRM.**

## Conventions

* JSON in/out, UTF-8, body limit 100 kB.
* Errors: `{ "error": { "code": "...", "message": "...", "issues"?: [{ "path", "message" }] } }`
  * `400 validation_error` (Zod), `400 invalid_json`, `401 unauthorized`, `403 forbidden` (role), `404 not_found`, `409 invalid` (domain rule, e.g. closing an issue that is not under monitoring), `500 internal`.
* Optional shared key: if `WASL_API_KEY` is set, send `x-api-key` on every route except `/health`.
* Simulated role: header `x-wasl-role: agent | supervisor | decision_maker` (default: the stored role, `decision_maker`). Unknown roles → 400. Roles are a demo of permission checks, **not authentication**.
* Lists accept `limit` (1–200, default 50), `offset`, and filters noted below; responses are `{ total, limit, offset, items }`.

## Endpoints

| Method | Path | Description |
|---|---|---|
| GET | `/health` | status, dataset (`fictional`), engine name, simulated clock. Never returns secrets |
| GET | `/complaints` | list; filters `status` (complaint or analysis status), `category`, `issueId`, `q` |
| GET | `/complaints/:id` | one complaint |
| POST | `/complaints` | register a complaint (simulated CRM intake) → `201` |
| POST | `/complaints/:id/analyze` | run the engine on a complaint → decision, links, excluded similar complaints, issue |
| GET | `/issues` | list; filters `status`, `category` |
| GET | `/issues/:id` | issue with its complaints and recommendations |
| POST | `/issues/:id/confirm` | confirm the primary (or `hypothesisId`) hypothesis → `pending_approval` |
| GET | `/recommendations` | list; filters `status`, `issueId` |
| POST | `/recommendations/:id/approve` | approve (optional `note`) → issue `in_progress` |
| POST | `/recommendations/:id/reject` | reject — `note` required (3–500 chars) |
| GET | `/metrics` | KPIs + performance metrics computed from current state |
| POST | `/demo/reset` | restore the seeded demo state |

### POST /complaints

```json
{
  "title": "تأخرنا عن موعد التحرك",
  "text": "أفاد الحاج بأن المجموعة تأخرت عن موعد التحرك المحدد في الجدول…",
  "category": "organization",
  "locationId": "mina-a112",
  "groupId": "MN-112",
  "createdAt": "2026-05-28T12:55:00+03:00",
  "priority": "high"
}
```

`category` ∈ `transport, housing, catering, cleaning, field, communication, organization`. `createdAt` is optional (defaults to the simulated clock). `locationId` must be one of the fictional sites in `src/data/seed/locations.ts`.

### Example session

```bash
curl -s localhost:8787/api/health
```

```bash
curl -s -X POST localhost:8787/api/complaints -H 'content-type: application/json' -d @complaint.json
```

```bash
curl -s -X POST localhost:8787/api/complaints/CRM-26-0106/analyze
```

```bash
curl -s -X POST localhost:8787/api/recommendations/REC-031/approve -H 'x-wasl-role: decision_maker' -H 'content-type: application/json' -d '{}'
```

## Tests

`tests/integration/api.test.ts` (supertest, in-memory SQLite) covers health, pagination, validation errors, malformed JSON, the full Mina analysis, confirm/approve/reject transitions, role enforcement, 404s, metrics, reset and the API-key guard.

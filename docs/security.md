# Security & privacy

WASL is a hackathon prototype. These controls are implemented; production hardening items are listed separately.

## Data
* **Fictional data only.** No real pilgrim names, ID numbers, phone numbers, or government records. A unit test scans the seed for ID-like numbers, e-mail addresses and identity/passport keywords.
* Camp codes, groups, providers, operational records and knowledge-base procedures are invented and labelled «افتراضي/تجريبي».
* Browser state stays in `localStorage` on the user's device; «إعادة ضبط» clears it.

## Secrets
* No secrets in the code or the frontend bundle. `.env` is git-ignored; `.env.example` holds empty placeholders.
* No complaint or operational data is sent to any external service: the engine runs locally in the browser and on the server.

## Input validation & API
* Zod validation in the UI (intake form) and the API (bodies, params, query strings); ID parameters must match a strict pattern.
* JSON body limit 100 kB; malformed JSON → 400; unknown routes → 404; unexpected errors return a generic message (details only in server logs).
* `x-powered-by` disabled; `X-Content-Type-Options: nosniff`; `Cache-Control: no-store` on the API. Static-host configs add `X-Frame-Options: DENY`, `Referrer-Policy` and `Permissions-Policy`.
* Optional shared API key compared in constant time (`timingSafeEqual`).
* React escapes all rendered text; no `dangerouslySetInnerHTML`.

## Authorisation & audit
* Three simulated roles (agent, supervisor, decision maker). Permissions are enforced **in the domain layer**, so UI and API share the same checks (tested). They are a demonstration, not authentication.
* Every state change appends an audit entry (time, role, action, entity); closing an issue requires an explicit decision-maker action.

## Not production-ready (needed before real use)
* Real identity provider (SSO / OIDC) and server-enforced RBAC; no client-side role switching.
* Normalised database with migrations, encryption at rest, append-only audit storage, backups and retention policy.
* Rate limiting, CSP, HTTPS termination, secret manager, dependency scanning.
* Data-protection review (e.g. PDPL) and approvals before connecting to any real CRM or processing real complaints; anonymisation for analytics.

# AI engine — how WASL links complaints

Code: `src/engine/*`. Entry point: `analyzeComplaint()` in `analyzer.ts`. Everything below runs **offline in the browser** (and identically on the server).

> **Honesty note.** The default engine is a deterministic, explainable pipeline (Arabic NLP + lexicon + feature hashing + rules learned on a tuning split). It is **not a neural model**. No complaint data is sent to any external service. See *What is real vs simulated* at the end.

## 1. Pipeline

| # | Stage | File | What it does |
|---|---|---|---|
| 1 | Normalisation | `normalize.ts` | removes diacritics & tatweel, unifies أ/إ/آ→ا, ة→ه, ى→ي, Arabic-Indic digits→Latin; tokenises; light stemming (prefixes ال/و/ب/ف/ل…, common suffixes) |
| 2 | Concepts | `concepts.ts` | lexicon of operational concepts (bus, delay, meal, hvac, heat, readiness, no_response…) matched on stems and phrases |
| 3 | Operational signals | `concepts.ts` | concepts + CRM category → signals such as `transport_disruption`, `late_arrival`, `meal_missed`, `prolonged_waiting`, `hvac_failure`, `comms_failure`. If the text gives no signal, the category supplies a fallback and the complaint is flagged `inferredOnly` |
| 4 | Embedding | `embeddings.ts` | `ConceptVectorEmbedder`: concept features + hashed character 3-grams → sparse vector; cosine similarity. Behind the `EmbeddingProvider` interface so a neural Arabic model can replace it |
| 5 | Service-dependency graph | `concepts.ts` (`CAUSAL_EDGES`) | 25 directed edges, e.g. *transport disruption → late arrival → missed meal*; one hop = 0.9, two hops = 0.5 |
| 6 | Pair scoring | `relationship.ts` | multi-factor score with evidence & counter-evidence (below) |
| 7 | Clustering | `cluster.ts` | union-find over linked pairs, pruning of weak bridges, minimum cluster size 3 |
| 8 | Incremental analysis | `analyzer.ts` | new complaint vs open issues (attach) or free complaints within ±12 h (new issue), with transitive expansion; ambiguous → human review |
| 9 | Issue building | `issues.ts` | title, dominant location/group, categories, priority, Poisson-style anomaly z-score vs the site's baseline |
| 10 | Hypotheses | `hypotheses.ts` | picks the most *upstream* signal (BFS reach over the dependency graph) and phrases a **possible** cause with supporting points and data needed for verification |
| 11 | Recommendations (RAG) | `recommendations.ts` | retrieves entries from the fictional knowledge base (`src/data/knowledgeBase.ts`) by signal/concept/category overlap and instantiates up to 5 actions with rationale, evidence, agency, resources, prerequisites, expected outcome and source references |
| 12 | Evaluation | `evaluation.ts` | pairwise Precision/Recall/F1 against ground truth, per split |

## 2. Pair score

```
semantic  = min(1, cosine / 0.75)
service   = dependency strength (0, 0.5, 0.9 or 1; 0 if either side is inferredOnly)
temporal  = exp(-Δhours / 2)                          # window: 2 h (setting)
geo       = 1 if same site else max(0, 1 - km / 1.5)  # radius: 1.5 km (setting)
group     = 1 if same operational group else 0

content   = max(semantic, 0.85 · service)
context   = 0.4·temporal + 0.35·geo + 0.25·group
score     = 0.35·content + 0.45·context + 0.10·operational + 0.05·provider + 0.05·sequence
```

**Gates (why text similarity alone never links):**

* `time` (temporal < 0.1), `place` (different site *and* group) or `content` (content < 0.2) → score capped at **0.40**; if the *only* failure is content and context ≥ 0.6 → capped at **0.50** (review only).
* Weak content (content < 0.45) or a category-only complaint (`inferredOnly`) → capped just **below the link threshold** (needs a human).

**Bands:** strong ≥ max(link + 0.12, 0.74) · moderate ≥ 0.62 (auto-link) · weak ≥ 0.45 (human review). Bands are **ordinal evidence strength, not calibrated probabilities.**

Every relationship stores its factor values, the evidence list (e.g. «تخصان الموقع نفسه», «سُجلتا خلال فترة زمنية متقاربة», «علاقة تشغيلية محتملة بين النقل والإعاشة», «بيانات تشغيلية (تجريبية) داعمة») and counter-evidence (e.g. «فارق زمني كبير», «موقعان مختلفان»).

## 3. The Mina scenario (S1–S5)

| Key | Category | Text (fictional) | Time |
|---|---|---|---|
| S1 | النقل | الحافلة لم تصل في الموعد المحدد | 12:05 |
| S2 | السكن | تأخرنا في الوصول إلى السكن | 12:20 |
| S3 | الإعاشة | لم نستلم وجبة الغداء | 12:38 |
| S4 | الخدمات الميدانية | ننتظر تحت الشمس منذ فترة طويلة | 12:46 |
| S5 | التنظيم | تأخرنا عن موعد التحرك (new, arrives during the demo) | 12:55 |

All at «منى — المخيم أ-112», group MN-112, with a fictional bus record BUS-0528-112 (scheduled 11:00, actual 12:25). Analysing S5 creates **ISS-007** with all five complaints (5 categories), priority *critical*, strong evidence, and the hypothesis:

> خلل محتمل في تنظيم حركة النقل تسبب في تأخر الوصول إلى السكن والإعاشة وزيادة مدة انتظار الحجاج.

Text-similar complaints in other contexts (e.g. «الحافلة لم تصل في الموعد المحدد» at كدي a day earlier) are listed under *«شكاوى متشابهة نصيًا لم تُربط»* with the gate that excluded them.

## 4. Evaluation (measured, not targets)

Dataset: 105 fictional seed complaints + S5 = 106, generated from `SEED = 1447` with ground-truth groups. Groups are split into a **tuning** split (used while designing the lexicon and thresholds) and a **held-out test** split (different groups, different sites). Run `npm run evaluate`:

| Split | Complaints | Precision | Recall | F1 | TP/FP/FN | Clusters found | Decoys wrongly linked | Ambiguous auto-linked |
|---|---|---|---|---|---|---|---|---|
| tuning | 52 | 1.000 | 1.000 | 1.000 | 59/0/0 | 3/3 | 0/4 | 0/4 |
| **test** | 54 | **1.000** | **0.821** | **0.902** | 46/0/10 | 4/4 | 0/3 | 0/4 |
| all | 106 | 1.000 | 0.913 | 0.955 | 105/0/10 | 7/7 | 0/7 | 0/8 |

5,565 pairs scored in ≈ 0.2 s (Node 22).

**Read these numbers carefully:** the data is synthetic and written by the team, so the test split measures *generalisation to unseen groups written in the same style*, not real-world accuracy. A lexicon bug found during unit testing (the phrase «لا يعمل» was read as a communication failure) was fixed; this *lowered* test recall from 0.893 to 0.821, and the lexicon was **not** re-tuned on the test split afterwards. Real accuracy must be measured on anonymised real complaints in a pilot.

## 5. What is real vs simulated

| Real (implemented and tested) | Simulated / fictional |
|---|---|
| Arabic normalisation, concept extraction, vector similarity | The CRM (MockCrmAdapter, seed data) |
| Multi-factor scoring, gates, evidence, clustering | All complaints, locations' camp codes, groups, providers |
| Incremental analysis of a new complaint, review routing | Operational records (bus trips, meals, HVAC…) |
| Hypothesis generation, RAG over the knowledge base | The knowledge base procedures and past cases |
| Issue lifecycle, roles/permissions, audit log | Impact after an intervention (projected hours are hatched and labelled «محاكاة») |
| Evaluation with Precision/Recall/F1 | Roles (no real authentication) |
| REST API with validation and SQLite | Notifications (in-app only; nothing is sent) |

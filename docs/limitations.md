# Limitations

* **Synthetic data.** All 105 seed complaints, ground-truth labels and operational records were written for the prototype. Metrics (Precision 1.00 / Recall 0.82 / F1 0.90 on the held-out split) show the method works on unseen groups *of the same style*; they do not predict accuracy on real, noisier complaints.
* **Not a neural model.** The default semantic layer is a lexicon of operational concepts plus hashed character n-grams. It handles the vocabulary it knows; unseen dialect phrasing, typos and long narratives will reduce recall. The `EmbeddingProvider` interface is ready for a local Arabic embedding model (not bundled — no model download was possible in the build environment).
* **Root causes are hypotheses.** They come from a hand-built service-dependency graph; they must be verified with operational data and human judgement.
* **Recommendations** are retrieved from a small fictional knowledge base; they are not official procedures.
* **Impact monitoring** combines recorded complaints with clearly-labelled simulated projections.
* **Operational map** is an offline schematic (no map tiles), not to scale.
* **Roles** are simulated; there is no authentication. State is per browser (static mode) or a single JSON document (API mode); no multi-user concurrency control.
* **Scale.** Pairwise scoring is O(n²) per batch (5,565 pairs ≈ 0.2 s); production volumes need blocking (by site/time window) or an ANN index.
* **Elm logo** is not bundled (the official asset could not be downloaded); add it to `public/assets/logos/` per the README there, only to indicate hackathon participation.
* **Not deployed / not on GitHub yet** at the time of writing — both require the owner's accounts and approval.

## Roadmap
1. Pilot on anonymised historical complaints with a labelled sample; re-measure Precision/Recall.
2. Local Arabic sentence-embedding model behind `EmbeddingProvider`; dialect lexicon expansion.
3. Read-only CRM adapter after approvals; streaming intake.
4. Learn the service-dependency graph and thresholds from confirmed/rejected links (human feedback).
5. Production hardening (see `security.md`), Umrah season and other service sectors.

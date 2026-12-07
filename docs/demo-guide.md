# Demo guide (60–90 seconds)

**Before presenting:** open the app, click **«بدء العرض التجريبي»** in the top bar (it resets the data first), keep the window ≥ 1280 px wide. Use **«التالي»** in the bottom bar to advance; **«إعادة ضبط العرض»** restores everything; ✕ exits the guided mode.

**Spotlight:** at each step the whole platform is dimmed and only the part being presented stays lit (with an outline), so the audience knows where to look. It does not block clicks. The target of each step is set in `focus` in `src/features/demo/demoSteps.ts`.

| # | Screen | What to say (≈ 6–8 s each) |
|---|---|---|
| 1 | Complaints filtered on group MN-112 | «أربع شكاوى من المجموعة نفسها في منى، بأربعة تصنيفات مختلفة — تعالجها أربع جهات منفصلة.» |
| 2 | New-complaint dialog (pre-filled) | «شكوى جديدة تصل من CRM: تأخرنا عن موعد التحرك — تصنيف التنظيم.» |
| 3 | Live analysis stages | «يوحّد النص العربي، ويستخرج المفاهيم، ويقارن دلاليًا وزمنيًا وجغرافيًا وتشغيليًا.» |
| 4 | Analysis result | «ارتبطت بأربع شكاوى من تصنيفات مختلفة — واستُبعدت شكاوى متشابهة نصيًا لكن في سياق مختلف.» |
| 5 | Issue ISS-007 | «مشكلة تشغيلية مشتركة محتملة: خلل محتمل في تنظيم حركة النقل… — سبب محتمل يحتاج تحقق.» |
| 6 | Relationship graph | «كل شكوى عقدة، والمشكلة في المركز، مع السبب المحتمل والخدمات المتأثرة.» |
| 7 | Evidence tab | «نفس الموقع والمجموعة، فارق 35 دقيقة، علاقة خدمات، وسجل حافلة (تجريبي) بتأخير ساعة و25 دقيقة.» |
| 8 | Recommendations | «توصيات مسترجعة من قاعدة معرفة تجريبية — لكل منها السبب والأدلة والجهة والموارد.» |
| 9 | Approval | «مسؤول القرار يعتمد — المحرك يقترح فقط.» |
| 10 | Timeline | «تحولت الحالة إلى قيد المعالجة، وكل إجراء في سجل التدقيق.» |
| 11 | Monitoring | «بعد التنفيذ تنخفض الشكاوى في المحاكاة، والإغلاق ينتظر تأكيد المسؤول.» |

Closing line: **«شكاوى متعددة، مشكلة مشتركة، معالجة موحدة.»**

### Optional extras (if time allows)

* Switch role to «موظف خدمات المستفيدين» (profile menu) → approve buttons become disabled.
* Reports page → targets vs measured metrics, and the engine evaluation table (Precision/Recall/F1 on the held-out split).
* Intake dialog → «غامضة (مراجعة بشرية)» sample → routed to human review, not auto-linked.

### Timing

The automated e2e run of all 11 steps (`tests/e2e/demo.spec.ts`) completes well under the 90-second budget; the 60–90 s figure is for a presenter speaking each line. Each step is idempotent, so going back/forward or resetting is safe.

### Things to say honestly if asked

* Data, CRM and impact are simulated; the linking engine and its metrics are real computations on fictional data.
* The engine is explainable NLP + rules, not a trained neural model; it runs locally and sends no data to external services.
* The targets (50/30/40/25 %) are initial project goals, not results.

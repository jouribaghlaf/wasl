import { useMemo } from 'react';
import { Download, FileJson, FlaskConical, Printer, Target } from 'lucide-react';
import { useAppState } from '@/stores/useWaslStore';
import { computeKpis, METRIC_DEFINITIONS, performanceMetrics } from '@/services/metrics';
import { buildEvaluationCorpus } from '@/services/evaluationDataset';
import { evaluateAll, type SplitMetrics } from '@/engine/evaluation';
import { appConfig } from '@/config/app.config';
import { PageHeader, Card, CardHeader } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Badge } from '@/components/ui/Badge';
import { Notice } from '@/components/ui/States';
import { KpiCard } from '@/components/domain/KpiCard';
import { download, toCsv } from '@/utils/export';
import { formatDuration } from '@/utils/time';

const pct = (x: number) => (Number.isFinite(x) ? `${Math.round(x * 100)}%` : '—');

let cachedEval: ReturnType<typeof evaluateAll> | null = null;
function useEvaluation() {
  return useMemo(() => {
    if (!cachedEval) {
      const { complaints, labels, ctx } = buildEvaluationCorpus();
      cachedEval = evaluateAll(complaints, labels, ctx);
    }
    return cachedEval;
  }, []);
}

export function ReportsPage() {
  const s = useAppState();
  const p = useMemo(() => performanceMetrics(s), [s]);
  const k = useMemo(() => computeKpis(s), [s]);
  const ev = useEvaluation();

  const report = () => ({
    product: `${appConfig.name.ar} (${appConfig.name.en})`,
    note: 'تقرير تجريبي محسوب من بيانات افتراضية — ليس نتائج تشغيل فعلية',
    generatedAtSimulatedTime: s.now,
    targets: appConfig.targets,
    measuredOnDemoData: {
      mttdMinutes: p.mttd,
      timeToInterveneMinutes: p.timeToIntervene,
      mttrMinutes: p.mttr,
      recurrenceRate: p.recurrenceRate,
      duplicateEffortReduction: p.duplicateEffort.reduction,
      recommendationAcceptanceRate: p.acceptanceRate,
      kpis: k,
    },
    engineEvaluation: ev,
    definitions: METRIC_DEFINITIONS,
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="التقارير ومؤشرات الأداء"
        description="تُعرض المستهدفات الأولية منفصلة عن المؤشرات المحسوبة من البيانات التجريبية وعن نتائج اختبار المحرك."
        actions={
          <>
            <Button icon={<Printer className="size-4" />} onClick={() => window.print()}>طباعة</Button>
            <Button icon={<FileJson className="size-4" />} onClick={() => download('wasl-report-demo.json', JSON.stringify(report(), null, 2), 'application/json')}>تصدير JSON</Button>
            <Button
              variant="primary"
              icon={<Download className="size-4" />}
              onClick={() =>
                download(
                  'wasl-report-demo.csv',
                  toCsv([
                    ...appConfig.targets.map((t) => ({ النوع: 'مستهدف أولي', المؤشر: t.label, القيمة: `${t.value}%` })),
                    { النوع: 'محسوب تجريبيًا', المؤشر: 'Mean Time to Detect', القيمة: formatDuration(p.mttd) },
                    { النوع: 'محسوب تجريبيًا', المؤشر: 'Mean Time to Resolve', القيمة: formatDuration(p.mttr) },
                    { النوع: 'محسوب تجريبيًا', المؤشر: 'Complaint Recurrence Rate', القيمة: pct(p.recurrenceRate) },
                    { النوع: 'محسوب تجريبيًا', المؤشر: 'Duplicate Handling Effort (reduction)', القيمة: pct(p.duplicateEffort.reduction) },
                    { النوع: 'محسوب تجريبيًا', المؤشر: 'Recommendation Acceptance Rate', القيمة: pct(p.acceptanceRate) },
                    ...[ev.tuning, ev.test].flatMap((m) => [
                      { النوع: `اختبار المحرك (${m.split})`, المؤشر: 'Precision', القيمة: m.precision },
                      { النوع: `اختبار المحرك (${m.split})`, المؤشر: 'Recall', القيمة: m.recall },
                      { النوع: `اختبار المحرك (${m.split})`, المؤشر: 'F1', القيمة: m.f1 },
                    ]),
                  ]),
                )
              }
            >
              تصدير التقرير CSV
            </Button>
          </>
        }
      />

      <Card>
        <CardHeader title="المستهدفات الأولية للمشروع" subtitle="أهداف مقترحة للتحقق في تجربة فعلية — ليست نتائج مثبتة" icon={<Target className="size-4" />} />
        <div className="grid gap-3 p-5 sm:grid-cols-2 xl:grid-cols-4" data-testid="targets">
          {appConfig.targets.map((t) => (
            <div key={t.key} className="rounded-2xl border border-dashed border-brand-300 bg-brand-50/40 p-4">
              <div className="flex items-center gap-2"><Badge tone="violet">مستهدف</Badge></div>
              <div className="num mt-2 text-[30px] font-bold text-brand-800">{t.value}%</div>
              <div className="mt-1 text-[13px] leading-relaxed text-ink-700">{t.label}</div>
            </div>
          ))}
        </div>
      </Card>

      <section className="space-y-3">
        <h2 className="text-[15px] font-semibold text-ink-800">مؤشرات محسوبة من البيانات التجريبية الحالية</h2>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-6">
          <KpiCard label="Mean Time to Detect" value={formatDuration(p.mttd)} hint="متوسط زمن الاكتشاف" />
          <KpiCard label="زمن بدء التدخل" value={formatDuration(p.timeToIntervene)} hint="من الاكتشاف حتى التدخل" tone="teal" />
          <KpiCard label="Mean Time to Resolve" value={formatDuration(p.mttr)} hint="للمشكلات المغلقة" tone="warning" />
          <KpiCard label="Complaint Recurrence Rate" value={pct(p.recurrenceRate)} hint={`${p.recurrenceCounts.after} من ${p.recurrenceCounts.total} بعد التدخل`} tone="danger" />
          <KpiCard label="Duplicate Handling Effort" value={pct(p.duplicateEffort.reduction)} hint={`${p.duplicateEffort.withoutWasl} معالجة منفصلة ← ${p.duplicateEffort.withWasl} معالجة موحدة`} tone="success" />
          <KpiCard label="Recommendation Acceptance" value={pct(p.acceptanceRate)} hint={`${p.acceptanceCounts.accepted} من ${p.acceptanceCounts.decided} قرارًا`} />
        </div>
        <Notice>هذه القيم ناتجة عن سيناريوهات وبيانات افتراضية مكتوبة للنموذج الأولي، ولا تقيس أداءً فعليًا في الموسم.</Notice>
      </section>

      <Card>
        <CardHeader
          title="نتائج اختبار محرك الربط على مجموعة الحقيقة الأرضية"
          subtitle={`${ev.all.complaints} شكوى افتراضية · ${ev.pairs.toLocaleString('en')} زوجًا مقيّمًا · زمن التحليل ${ev.runtimeMs} مللي ثانية في هذا المتصفح`}
          icon={<FlaskConical className="size-4" />}
        />
        <div className="relative overflow-x-auto p-5">
          <table className="w-full min-w-[760px] text-[13px]" data-testid="eval-table">
            <thead className="text-[12px] text-ink-500">
              <tr className="border-b border-ink-100">
                <th className="py-2 text-start">المجموعة</th><th className="text-start">الشكاوى</th><th className="text-start">Precision</th><th className="text-start">Recall</th><th className="text-start">F1</th>
                <th className="text-start">TP / FP / FN</th><th className="text-start">المشكلات المكتشفة</th><th className="text-start">مشابهة نصيًا رُبطت خطأ</th><th className="text-start">غامضة رُبطت آليًا</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-ink-100">
              {[ev.tuning, ev.test].map((m: SplitMetrics) => (
                <tr key={m.split}>
                  <td className="py-3">{m.split === 'tuning' ? <Badge tone="neutral">بيانات الضبط</Badge> : <Badge tone="teal">بيانات الاختبار المنفصلة</Badge>}</td>
                  <td className="num">{m.complaints}</td>
                  <td className="num font-semibold">{m.precision.toFixed(3)}</td>
                  <td className="num font-semibold">{m.recall.toFixed(3)}</td>
                  <td className="num font-semibold">{m.f1.toFixed(3)}</td>
                  <td className="num">{m.tp} / {m.fp} / {m.fn}</td>
                  <td className="num">{m.clustersFound} / {m.clustersExpected}</td>
                  <td className="num">{m.decoysWronglyLinked} / {m.decoys}</td>
                  <td className="num">{m.ambiguousAutoLinked} / {m.ambiguous}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="mt-4 space-y-2 text-[12.5px] leading-relaxed text-ink-600">
            <p>• ضُبطت قواعد المحرك وعتباته على «بيانات الضبط» فقط؛ لذا تُقرأ نتائجها كفحص سلامة لا كمقياس أداء. «بيانات الاختبار المنفصلة» لم تُستخدم في الضبط.</p>
            <p>• جميع البيانات اصطناعية كتبها الفريق، فلا تعبر هذه الأرقام عن الأداء على شكاوى حقيقية. يلزم تقييم على بيانات فعلية موسومة قبل أي ادعاء بالأداء.</p>
          </div>
        </div>
      </Card>

      <Card>
        <CardHeader title="تعريف المؤشرات وطريقة الحساب" />
        <dl className="grid gap-x-8 gap-y-4 p-5 md:grid-cols-2">
          {METRIC_DEFINITIONS.map((d) => (
            <div key={d.key}>
              <dt className="text-[13.5px] font-semibold text-ink-900">{d.ar} <span className="text-[12px] font-normal text-ink-400" dir="ltr">({d.name})</span></dt>
              <dd className="mt-1 text-[13px] leading-relaxed text-ink-600">{d.formula}</dd>
            </div>
          ))}
        </dl>
      </Card>
    </div>
  );
}

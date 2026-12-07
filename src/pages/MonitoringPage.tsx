import { useMemo } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AlertTriangle, CheckCircle2, History, RotateCcw, TrendingDown, TrendingUp } from 'lucide-react';
import { useAppState, useWasl } from '@/stores/useWaslStore';
import { closeIssue, reassessIssue, simulateImpact } from '@/services/domain';
import { can, ROLES } from '@/config/taxonomy';
import { PageHeader, Card, CardHeader } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Form';
import { EmptyState, Notice } from '@/components/ui/States';
import { KpiCard } from '@/components/domain/KpiCard';
import { IssueStatusBadge, RecStatusBadge } from '@/components/domain/StatusBadges';
import { ImpactChart } from '@/features/impact/ImpactChart';
import { formatDateTime, formatDuration, minutesBetween } from '@/utils/time';

export function MonitoringPage() {
  const s = useAppState();
  const apply = useWasl((w) => w.apply);
  const [params, setParams] = useSearchParams();
  const tracked = s.issues.filter((i) => i.interventionAt);
  const issueId = params.get('issue') ?? tracked.find((i) => i.status === 'monitoring')?.id ?? tracked[0]?.id;
  const issue = s.issues.find((i) => i.id === issueId);
  const impact = s.impact.find((i) => i.issueId === issueId);
  const recs = s.recommendations.filter((r) => r.issueId === issueId);
  const stats = useMemo(() => {
    if (!issue) return null;
    const linked = s.complaints.filter((c) => c.issueId === issue.id);
    const before = linked.filter((c) => !issue.interventionAt || c.createdAt <= issue.interventionAt).length;
    const afterObserved = linked.length - before;
    const projected = impact?.series.filter((p) => p.simulated).reduce((a, p) => a + p.count, 0) ?? 0;
    return { before, afterObserved, projected, total: linked.length };
  }, [issue, impact, s.complaints]);

  return (
    <div className="space-y-5">
      <PageHeader
        title="متابعة المعالجة وقياس الأثر"
        description="مقارنة الشكاوى المرتبطة قبل التدخل وبعده. انخفاض الشكاوى وحده ليس دليلًا كافيًا على انتهاء المشكلة؛ الإغلاق يتطلب تأكيد المسؤول."
        actions={
          tracked.length > 0 && (
            <Select aria-label="اختيار المشكلة" className="w-[26rem] max-w-full" value={issueId} onChange={(e) => setParams({ issue: e.target.value })}>
              {tracked.map((i) => <option key={i.id} value={i.id}>{i.id} — {i.title}</option>)}
            </Select>
          )
        }
      />
      {!issue || !stats ? (
        <EmptyState title="لا توجد مشكلات بدأ التدخل فيها" description="اعتمد توصية وابدأ المعالجة لتظهر المتابعة هنا." />
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <Link to={`/issues/${issue.id}`} className="text-[16px] font-semibold text-ink-900 hover:text-brand-700">{issue.title}</Link>
            <IssueStatusBadge s={issue.status} />
          </div>
          {impact?.outcome === 'persisting' && issue.status !== 'resolved' && (
            <Notice tone="warning" icon={<AlertTriangle className="mt-0.5 size-4 shrink-0" />}>
              <b>تنبيه إعادة تقييم:</b> تشير المتابعة إلى استمرار الشكاوى بعد التدخل. يُنصح بمراجعة السبب المحتمل والتوصيات.
              {can(s.role, 'issue.edit') && <Button size="sm" className="ms-3" icon={<RotateCcw className="size-3.5" />} onClick={() => apply((x) => reassessIssue(x, issue.id), 'أعيدت المشكلة للتحقق')}>إعادة تقييم المشكلة</Button>}
            </Notice>
          )}
          {impact?.outcome === 'improving' && issue.status === 'monitoring' && (
            <Notice tone="violet" icon={<TrendingDown className="mt-0.5 size-4 shrink-0" />}>
              <b>نتيجة التدخل (تجريبية):</b> انخفاض الشكاوى المرتبطة بعد التدخل. بانتظار تأكيد المسؤول قبل إغلاق المشكلة.
            </Notice>
          )}
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 xl:grid-cols-6">
            <KpiCard label="الشكاوى قبل التدخل" value={stats.before} />
            <KpiCard label="الشكاوى بعد التدخل (مسجلة)" value={stats.afterObserved} tone="teal" />
            <KpiCard label="بعد التدخل (محاكاة)" value={stats.projected} tone="neutral" hint="إسقاط محاكى لست ساعات" />
            <KpiCard label="زمن اكتشاف المشكلة" value={formatDuration(minutesBetween(issue.firstComplaintAt, issue.detectedAt))} />
            <KpiCard label={issue.resolvedAt ? "زمن المعالجة" : "زمن المعالجة حتى الآن"} value={issue.resolvedAt ? formatDuration(minutesBetween(issue.detectedAt, issue.resolvedAt)) : issue.interventionAt ? formatDuration(minutesBetween(issue.detectedAt, s.now)) : '—'} tone="warning" />
            <KpiCard label="معدل تكرار الشكاوى" value={stats.total ? `${Math.round((stats.afterObserved / stats.total) * 100)}%` : '—'} hint="بعد التدخل ÷ الإجمالي" tone="brand" />
          </div>
          <div className="grid gap-5 xl:grid-cols-3">
            <Card className="xl:col-span-2" data-spotlight="impact">
              <CardHeader
                title="تغير عدد الشكاوى بمرور الوقت"
                subtitle="الأعمدة المخططة إسقاط محاكى وليست بيانات مسجلة"
                actions={
                  can(s.role, 'recommendation.execute') && (
                    <>
                      <Button size="sm" variant="ghost" icon={<TrendingDown className="size-3.5" />} onClick={() => apply((x) => simulateImpact(x, issue.id, 'improving'), 'محاكاة: انخفاض الشكاوى')}>محاكاة الانخفاض</Button>
                      <Button size="sm" variant="ghost" icon={<TrendingUp className="size-3.5" />} onClick={() => apply((x) => simulateImpact(x, issue.id, 'persisting'), 'محاكاة: استمرار الشكاوى')}>محاكاة الاستمرار</Button>
                    </>
                  )
                }
              />
              <div className="p-5">{impact ? <ImpactChart issue={issue} impact={impact} height={280} /> : <EmptyState title="لم تكتمل الإجراءات بعد" description="تظهر متابعة الأثر بعد تسجيل اكتمال الإجراءات المعتمدة." />}</div>
            </Card>
            <Card>
              <CardHeader title="حالة الإجراءات ومؤشرات النجاح" />
              <ul className="divide-y divide-ink-100">
                {recs.map((r) => <li key={r.id} className="flex items-center gap-2 px-5 py-2.5 text-[13px]"><span className="flex-1 truncate">{r.title}</span><RecStatusBadge s={r.status} /></li>)}
              </ul>
              <div className="space-y-2 border-t border-ink-100 p-5 text-[12.5px] text-ink-600">
                <div className="font-semibold text-ink-700">مؤشرات نجاح التدخل</div>
                <div className="flex items-center gap-2"><CheckCircle2 className={`size-4 ${stats.afterObserved + stats.projected < stats.before ? 'text-success-600' : 'text-ink-300'}`} />انخفاض الشكاوى بعد التدخل</div>
                <div className="flex items-center gap-2"><CheckCircle2 className={`size-4 ${recs.every((r) => ['completed', 'rejected', 'proposed'].includes(r.status)) && recs.some((r) => r.status === 'completed') ? 'text-success-600' : 'text-ink-300'}`} />اكتمال الإجراءات المعتمدة</div>
                <div className="flex items-center gap-2"><CheckCircle2 className={`size-4 ${issue.status === 'resolved' ? 'text-success-600' : 'text-ink-300'}`} />تأكيد المسؤول للإغلاق{impact?.closureConfirmedBy ? ` (${ROLES[impact.closureConfirmedBy].label})` : ''}</div>
                {issue.status === 'monitoring' && (
                  <Button className="mt-3 w-full" variant="success" disabled={!can(s.role, 'issue.close')} title={can(s.role, 'issue.close') ? undefined : 'يتطلب دور مسؤول اتخاذ القرار'} onClick={() => apply((x) => closeIssue(x, issue.id), 'أُغلقت المشكلة بعد تأكيد المسؤول')}>
                    تأكيد المعالجة وإغلاق المشكلة
                  </Button>
                )}
              </div>
            </Card>
          </div>
        </>
      )}
      <Card>
        <CardHeader title="سجل الحالات السابقة والتدخلات ونتائجها" subtitle="يُستفاد منه لتحسين التوصيات مستقبلًا" icon={<History className="size-4" />} />
        <div className="relative overflow-x-auto">
          <table className="w-full min-w-[720px] text-[13px]">
            <thead className="bg-ink-50 text-[12px] text-ink-500"><tr><th className="px-5 py-2.5 text-start">المشكلة</th><th className="text-start">بدء التدخل</th><th className="text-start">الإجراءات المكتملة</th><th className="text-start">النتيجة</th><th className="text-start">الحالة</th></tr></thead>
            <tbody className="divide-y divide-ink-100">
              {tracked.map((i) => {
                const imp = s.impact.find((x) => x.issueId === i.id);
                return (
                  <tr key={i.id}>
                    <td className="px-5 py-2.5"><Link to={`/monitoring?issue=${i.id}`} className="hover:text-brand-700"><span className="num text-ink-400">{i.id}</span> {i.title}</Link></td>
                    <td className="num text-ink-600">{formatDateTime(i.interventionAt!)}</td>
                    <td className="num">{s.recommendations.filter((r) => r.issueId === i.id && r.status === 'completed').length}</td>
                    <td>{imp?.outcome === 'improving' ? 'انخفاض الشكاوى' : imp?.outcome === 'persisting' ? 'استمرار الشكاوى' : 'قيد التنفيذ'}</td>
                    <td><IssueStatusBadge s={i.status} /></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}

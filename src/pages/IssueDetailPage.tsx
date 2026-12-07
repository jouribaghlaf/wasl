import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  Activity,
  ArrowRight,
  Building2,
  CheckCircle2,
  CircleHelp,
  ClipboardList,
  Clock,
  Database,
  FileQuestion,
  Lightbulb,
  MapPin,
  MinusCircle,
  Network,
  Pencil,
  PlusCircle,
  Send,
  ShieldAlert,
  ThumbsDown,
  ThumbsUp,
  Unlink,
  Users,
} from 'lucide-react';
import { useAppState, useWasl } from '@/stores/useWaslStore';
import {
  addComplaintToIssue,
  assignIssue,
  closeIssue,
  confirmHypothesis,
  editIssue,
  engineContext,
  rejectHypothesis,
  removeComplaintFromIssue,
  requestIssueInfo,
} from '@/services/domain';
import { scorePair } from '@/engine/relationship';
import { can, CATEGORIES, CATEGORY_IDS, ISSUE_STATUSES } from '@/config/taxonomy';
import { LOCATIONS } from '@/data/seed/locations';
import { Card, CardHeader } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { Field, Input, Select, Textarea } from '@/components/ui/Form';
import { Tabs } from '@/components/ui/Tabs';
import { Badge, EvidenceMeter } from '@/components/ui/Badge';
import { EmptyState, ErrorState, Notice } from '@/components/ui/States';
import { CategoryChip, CategoryIcon } from '@/components/domain/Category';
import { EvidenceList, FactorBars } from '@/components/domain/Evidence';
import { IssueStatusBadge, PriorityBadge } from '@/components/domain/StatusBadges';
import { RecommendationCard } from '@/features/recommendations/RecommendationCard';
import { ImpactChart } from '@/features/impact/ImpactChart';
import { describeRecord } from '@/engine/relationship';
import type { IssueStatus } from '@/types/domain';
import { formatDateTime, formatDuration, minutesBetween } from '@/utils/time';
import { cn } from '@/utils/cn';

type Tab = 'summary' | 'evidence' | 'complaints' | 'timeline' | 'recommendations' | 'impact';

export function IssueDetailPage() {
  const { id } = useParams();
  const s = useAppState();
  const apply = useWasl((w) => w.apply);
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const tab = (params.get('tab') as Tab) ?? 'summary';
  const setTab = (t: Tab) => setParams({ tab: t }, { replace: true });
  const issue = s.issues.find((i) => i.id === id);
  const [dialog, setDialog] = useState<null | 'edit' | 'info' | 'assign' | 'add'>(null);
  const [text, setText] = useState('');
  const [draft, setDraft] = useState({ title: '', description: '' });

  const ctx = useMemo(() => engineContext(s), [s]);
  const members = useMemo(() => (issue ? issue.complaintIds.map((cid) => s.complaints.find((c) => c.id === cid)!).filter(Boolean) : []), [issue, s.complaints]);
  const excluded = useMemo(() => {
    if (!issue) return [];
    const out: { id: string; sem: number; reasons: string[]; anchor: string }[] = [];
    for (const c of s.complaints) {
      if (issue.complaintIds.includes(c.id)) continue;
      let best: { sem: number; reasons: string[]; anchor: string } | null = null;
      for (const m of members) {
        const p = scorePair(m, c, ctx);
        if (p.semanticRaw >= 0.42 && p.score < s.settings.reviewThreshold && (!best || p.semanticRaw > best.sem))
          best = { sem: p.semanticRaw, reasons: p.evidence.filter((e) => !e.supports).map((e) => `${e.label}: ${e.detail}`), anchor: m.id };
      }
      if (best) out.push({ id: c.id, ...best });
    }
    return out.sort((a, b) => b.sem - a.sem).slice(0, 4);
  }, [issue, members, s.complaints, ctx, s.settings.reviewThreshold]);
  const addCandidates = useMemo(() => {
    if (!issue) return [];
    return s.complaints
      .filter((c) => !issue.complaintIds.includes(c.id))
      .map((c) => ({ c, score: Math.max(...members.map((m) => scorePair(m, c, ctx).score)) }))
      .sort((a, b) => b.score - a.score)
      .slice(0, 8);
  }, [issue, members, s.complaints, ctx]);

  if (!issue) return <ErrorState title="المشكلة غير موجودة" description={`لا توجد مشكلة بالرقم ${id}`} action={<Link to="/issues"><Button>العودة للمشكلات</Button></Link>} />;

  const loc = LOCATIONS.find((l) => l.id === issue.locationId);
  const recs = s.recommendations.filter((r) => r.issueId === issue.id);
  const impact = s.impact.find((i) => i.issueId === issue.id);
  const records = s.operational.filter((r) => issue.operationalRecordIds.includes(r.id));
  const rels = s.relationships.filter((r) => issue.complaintIds.includes(r.sourceId) && issue.complaintIds.includes(r.targetId));
  const primary = issue.hypotheses.find((h) => h.isPrimary)!;
  const alternatives = issue.hypotheses.filter((h) => !h.isPrimary);
  const editPerm = can(s.role, 'issue.edit');
  const steps = Object.keys(ISSUE_STATUSES) as IssueStatus[];
  const strongest = [...rels].sort((a, b) => b.score - a.score)[0];

  return (
    <div className="space-y-5">
      <button onClick={() => navigate('/issues')} className="flex items-center gap-1 text-[13px] text-ink-500 hover:text-ink-800">
        <ArrowRight className="size-4" /> المشكلات التشغيلية
      </button>

      <div className="card overflow-hidden animate-rise">
        <div className="bg-gradient-to-l from-brand-50 via-white to-white p-6">
          <div className="flex flex-wrap items-center gap-2">
            <span className="num text-[13px] font-semibold text-brand-700">{issue.id}</span>
            <PriorityBadge p={issue.priority} />
            <IssueStatusBadge s={issue.status} />
            <EvidenceMeter band={issue.band} score={issue.evidenceScore} />
            {issue.anomaly && issue.anomaly.zScore >= 2 && <Badge tone="danger">ارتفاع غير معتاد في الشكاوى بالموقع</Badge>}
          </div>
          <h1 className="mt-3 text-[24px] leading-tight font-bold text-ink-900" data-testid="issue-title">{issue.title}</h1>
          <p className="mt-2 max-w-4xl text-[14px] leading-relaxed text-ink-600">{issue.description}</p>
          <div className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-[13px] text-ink-600">
            <span className="flex items-center gap-1.5"><MapPin className="size-4 text-ink-400" />{loc?.name}</span>
            {issue.groupId && <span className="flex items-center gap-1.5"><Users className="size-4 text-ink-400" />المجموعة <span className="num">{issue.groupId}</span></span>}
            <span className="num flex items-center gap-1.5"><Clock className="size-4 text-ink-400" />{formatDateTime(issue.windowStart)} — {formatDateTime(issue.windowEnd)}</span>
            <span className="flex items-center gap-1.5"><Building2 className="size-4 text-ink-400" />{issue.assignedTo ? `مسندة إلى ${issue.assignedTo}` : `الجهة المسؤولة المقترحة: ${issue.responsibleAgency}`}</span>
          </div>
          <div className="mt-5 flex flex-wrap gap-2">
            <Link to={`/graph?issue=${issue.id}`}><Button variant="primary" icon={<Network className="size-4" />}>خريطة العلاقات</Button></Link>
            {editPerm && <Button icon={<Pencil className="size-4" />} onClick={() => { setDraft({ title: issue.title, description: issue.description }); setDialog('edit'); }}>تعديل وصف المشكلة</Button>}
            {editPerm && <Button icon={<FileQuestion className="size-4" />} onClick={() => { setText(''); setDialog('info'); }}>طلب معلومات إضافية</Button>}
            {can(s.role, 'issue.assign') && <Button icon={<Send className="size-4" />} onClick={() => { setText(issue.assignedTo ?? issue.responsibleAgency); setDialog('assign'); }}>إسناد المشكلة</Button>}
            {issue.status === 'monitoring' && can(s.role, 'issue.close') && (
              <Button variant="success" icon={<CheckCircle2 className="size-4" />} onClick={() => apply((x) => closeIssue(x, issue.id), 'أُغلقت المشكلة بعد تأكيد المسؤول')}>تأكيد المعالجة وإغلاق المشكلة</Button>
            )}
          </div>
        </div>
        <ol className="relative flex overflow-x-auto border-t border-ink-100 bg-white px-4 scroll-thin" aria-label="مراحل معالجة المشكلة">
          {steps.map((st, i) => {
            const cur = ISSUE_STATUSES[issue.status].step;
            const n = i + 1;
            return (
              <li key={st} className={cn('flex min-w-[120px] flex-1 items-center gap-2 py-3 text-[12px]', n <= cur ? 'text-brand-800' : 'text-ink-400')}>
                <span className={cn('num flex size-6 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold', n < cur ? 'bg-brand-700 text-white' : n === cur ? 'bg-brand-100 text-brand-800 ring-2 ring-brand-600' : 'bg-ink-100')}>{n}</span>
                <span className={cn(n === cur && 'font-semibold')}>{ISSUE_STATUSES[st].label}</span>
              </li>
            );
          })}
        </ol>
      </div>

      <Tabs<Tab>
        value={tab}
        onChange={setTab}
        items={[
          { value: 'summary', label: 'الملخص والسبب المحتمل' },
          { value: 'evidence', label: 'الأدلة' },
          { value: 'complaints', label: 'الشكاوى المرتبطة', count: issue.complaintIds.length },
          { value: 'timeline', label: 'التسلسل الزمني وسجل الإجراءات' },
          { value: 'recommendations', label: 'التوصيات', count: recs.length },
          { value: 'impact', label: 'متابعة الأثر' },
        ]}
      />

      {tab === 'summary' && (
        <div className="grid gap-5 xl:grid-cols-3">
          <div className="space-y-5 xl:col-span-2">
            <Card data-spotlight="hypothesis">
              <CardHeader title="السبب المشترك المحتمل" subtitle="فرضية يولدها المحرك — لا تُعامل كسبب جذري مؤكد قبل التحقق" icon={<ShieldAlert className="size-4" />} />
              <div className="p-5">
                <div className={cn('rounded-2xl border p-4', primary.status === 'confirmed' ? 'border-success-600/30 bg-success-50' : primary.status === 'rejected' ? 'border-danger-600/25 bg-danger-50/50' : 'border-brand-200 bg-brand-50/50')}>
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone={primary.status === 'confirmed' ? 'success' : primary.status === 'rejected' ? 'danger' : 'violet'}>
                      {primary.status === 'confirmed' ? 'سبب مؤكد بعد التحقق' : primary.status === 'rejected' ? 'سبب مرفوض' : 'سبب محتمل — بانتظار التحقق'}
                    </Badge>
                    <EvidenceMeter band={primary.band} />
                  </div>
                  <p className="mt-2.5 text-[17px] leading-relaxed font-semibold text-ink-900" data-testid="primary-hypothesis">{primary.statement}</p>
                  <ul className="mt-3 space-y-1">
                    {primary.supporting.map((x, i) => (
                      <li key={i} className="flex gap-2 text-[13px] text-ink-700"><CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-success-600" />{x}</li>
                    ))}
                  </ul>
                  {editPerm && (
                    <div className="mt-4 flex gap-2">
                      <Button size="sm" variant="success" icon={<ThumbsUp className="size-3.5" />} disabled={primary.status === 'confirmed'} onClick={() => apply((x) => confirmHypothesis(x, issue.id, primary.id), 'تم تأكيد السبب المحتمل')}>تأكيد السبب المحتمل</Button>
                      <Button size="sm" variant="danger" icon={<ThumbsDown className="size-3.5" />} disabled={primary.status === 'rejected'} onClick={() => apply((x) => rejectHypothesis(x, issue.id, primary.id), 'تم رفض السبب المحتمل')}>رفض السبب المحتمل</Button>
                    </div>
                  )}
                </div>
                <h4 className="mt-5 mb-2 text-[13px] font-semibold text-ink-600">أسباب بديلة محتملة</h4>
                <ul className="space-y-2">
                  {alternatives.map((h) => (
                    <li key={h.id} className="flex flex-wrap items-center gap-2 rounded-xl border border-ink-200 px-3.5 py-2.5">
                      <CircleHelp className="size-4 text-ink-400" />
                      <span className={cn('min-w-0 flex-1 text-[13.5px]', h.status === 'rejected' ? 'text-ink-400 line-through' : 'text-ink-800')}>{h.statement}</span>
                      {h.status === 'confirmed' && <Badge tone="success">مؤكد</Badge>}
                      {editPerm && h.status === 'proposed' && (
                        <>
                          <Button size="sm" variant="ghost" onClick={() => apply((x) => confirmHypothesis(x, issue.id, h.id), 'تم اعتماد السبب البديل')}>تأكيد</Button>
                          <Button size="sm" variant="ghost" onClick={() => apply((x) => rejectHypothesis(x, issue.id, h.id), 'تم استبعاد السبب البديل')}>استبعاد</Button>
                        </>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            </Card>
          </div>
          <div className="space-y-5">
            <Card>
              <CardHeader title="البيانات المطلوبة للتحقق" icon={<ClipboardList className="size-4" />} />
              <ul className="space-y-2 p-5">
                {primary.verificationNeeded.map((v) => (
                  <li key={v} className="flex gap-2 text-[13px] text-ink-700"><Database className="mt-0.5 size-3.5 shrink-0 text-brand-600" />{v}</li>
                ))}
              </ul>
              {issue.infoRequests.length > 0 && (
                <div className="border-t border-ink-100 p-5">
                  <div className="mb-2 text-[12px] font-semibold text-ink-500">طلبات المعلومات المسجلة (محاكاة)</div>
                  {issue.infoRequests.map((r, i) => <p key={i} className="text-[12.5px] text-ink-700"><span className="num text-ink-400">{formatDateTime(r.at)}</span> — {r.text}</p>)}
                </div>
              )}
            </Card>
            <Card>
              <CardHeader title="الخدمات والجهات المتأثرة" icon={<Building2 className="size-4" />} />
              <ul className="space-y-2.5 p-5">
                {issue.categories.map((c) => (
                  <li key={c} className="flex items-center gap-2.5">
                    <CategoryIcon category={c} />
                    <div className="min-w-0">
                      <div className="text-[13px] font-medium text-ink-900">{CATEGORIES[c].service}</div>
                      <div className="text-[12px] text-ink-500">{CATEGORIES[c].agency}</div>
                    </div>
                    <span className="num ms-auto text-[12px] text-ink-500">{members.filter((m) => m.category === c).length}</span>
                  </li>
                ))}
              </ul>
            </Card>
            <Card className="p-5">
              <div className="text-[12px] font-semibold text-ink-500">زمن الاكتشاف</div>
              <div className="mt-1 text-[22px] font-bold text-ink-900">{formatDuration(minutesBetween(issue.firstComplaintAt, issue.detectedAt))}</div>
              <div className="text-[12px] text-ink-500">من أول شكوى مرتبطة حتى اكتشاف المشكلة المشتركة</div>
              {issue.anomaly && (
                <div className="mt-3 text-[12px] text-ink-600">
                  شكاوى الموقع في نافذة المشكلة: <b className="num">{issue.anomaly.observed}</b> مقابل خط أساس <b className="num">{issue.anomaly.baseline}</b> في الموسم
                </div>
              )}
            </Card>
          </div>
        </div>
      )}

      {tab === 'evidence' && (
        <div className="grid gap-5 xl:grid-cols-3" data-testid="evidence-tab">
          <Card className="xl:col-span-2">
            <CardHeader title="لماذا رُبطت هذه الشكاوى؟" subtitle="أدلة قابلة للتفسير لكل علاقة — مستوى قوة الأدلة مؤشر ترتيبي وليس احتمالًا معايرًا" />
            <div className="space-y-4 p-5">
              {strongest && (
                <div className="rounded-2xl border border-ink-200 p-4">
                  <div className="mb-3 text-[13px] font-semibold text-ink-700">أقوى علاقة: {strongest.sourceId} ↔ {strongest.targetId}</div>
                  <div className="grid gap-5 md:grid-cols-2">
                    <EvidenceList items={strongest.evidence} />
                    <div>
                      <div className="mb-2 text-[12px] font-semibold text-ink-500">العوامل المستخدمة في التقييم</div>
                      <FactorBars factors={strongest.factors} />
                    </div>
                  </div>
                </div>
              )}
              <div className="relative overflow-x-auto">
                <table className="w-full min-w-[560px] text-[13px]">
                  <thead className="text-[12px] text-ink-500"><tr><th className="py-2 text-start">العلاقة</th><th className="text-start">أبرز الأدلة</th><th className="text-start">قوة الأدلة</th><th className="text-start">الحالة</th></tr></thead>
                  <tbody className="divide-y divide-ink-100">
                    {rels.sort((a, b) => b.score - a.score).map((r) => (
                      <tr key={r.id}>
                        <td className="num py-2.5 text-ink-700">{r.sourceId} ↔ {r.targetId}</td>
                        <td className="text-ink-600">{r.evidence.filter((e) => e.supports).slice(0, 2).map((e) => e.label).join('، ')}</td>
                        <td><EvidenceMeter band={r.band} score={r.score} /></td>
                        <td><Badge tone={r.status === 'confirmed' ? 'success' : r.status === 'rejected' ? 'danger' : 'violet'}>{r.status === 'confirmed' ? 'مؤكدة' : r.status === 'rejected' ? 'مرفوضة' : 'مقترحة'}</Badge></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </Card>
          <div className="space-y-5">
            <Card>
              <CardHeader title="بيانات تشغيلية داعمة (تجريبية)" icon={<Database className="size-4" />} />
              <div className="space-y-2.5 p-5">
                {records.length === 0 && <p className="text-[13px] text-ink-500">لا توجد بيانات تشغيلية مرتبطة. يلزم تحقق ميداني.</p>}
                {records.map((r) => (
                  <div key={r.id} className="rounded-xl bg-ink-50 p-3 text-[12.5px] leading-relaxed text-ink-700">
                    <div className="num mb-1 text-[11.5px] font-semibold text-brand-700">{r.id}</div>
                    {describeRecord(r, ctx)}
                  </div>
                ))}
              </div>
            </Card>
            <Card>
              <CardHeader title="شكاوى متشابهة نصيًا لم تُربط" subtitle="دليل على أن الربط لا يعتمد على الكلمات فقط" icon={<Unlink className="size-4" />} />
              <div className="space-y-2.5 p-5" data-testid="issue-excluded">
                {excluded.length === 0 && <p className="text-[13px] text-ink-500">لا توجد</p>}
                {excluded.map((e) => {
                  const c = s.complaints.find((x) => x.id === e.id)!;
                  return (
                    <div key={e.id} className="rounded-xl border border-danger-600/15 bg-danger-50/40 p-3">
                      <div className="flex items-center gap-2"><CategoryIcon category={c.category} /><span className="text-[13px] font-medium text-ink-900">{c.title}</span></div>
                      <div className="num mt-1 text-[11.5px] text-ink-500">{c.id} · {LOCATIONS.find((l) => l.id === c.locationId)?.name} · {formatDateTime(c.createdAt)}</div>
                      <ul className="mt-1.5 space-y-0.5">{e.reasons.map((r, i) => <li key={i} className="text-[11.5px] text-danger-700">{r}</li>)}</ul>
                    </div>
                  );
                })}
              </div>
            </Card>
          </div>
        </div>
      )}

      {tab === 'complaints' && (
        <Card>
          <CardHeader
            title="الشكاوى المرتبطة"
            subtitle="كل شكوى تحتفظ بسجلها المستقل في CRM"
            actions={editPerm && <Button size="sm" icon={<PlusCircle className="size-4" />} onClick={() => setDialog('add')}>إضافة شكوى مرتبطة</Button>}
          />
          <ul className="divide-y divide-ink-100">
            {members.map((c) => (
              <li key={c.id} className="flex flex-wrap items-center gap-3 px-5 py-3.5">
                <CategoryChip category={c.category} size="sm" />
                <div className="min-w-0 flex-1">
                  <Link to={`/complaints?open=${c.id}`} className="text-[14px] font-medium text-ink-900 hover:text-brand-700">{c.title}</Link>
                  <div className="truncate text-[12.5px] text-ink-500">{c.text}</div>
                </div>
                <span className="num text-[12px] text-ink-500">{c.id} · {formatDateTime(c.createdAt)}</span>
                {editPerm && (
                  <Button size="sm" variant="ghost" icon={<MinusCircle className="size-3.5" />} onClick={() => apply((x) => removeComplaintFromIssue(x, issue.id, c.id), `أُزيلت الشكوى ${c.id} من المشكلة`)}>
                    إزالة كغير مرتبطة
                  </Button>
                )}
              </li>
            ))}
          </ul>
        </Card>
      )}

      {tab === 'timeline' && (
        <div className="grid gap-5 xl:grid-cols-2">
          <Card data-spotlight="timeline">
            <CardHeader title="التسلسل الزمني للأحداث" icon={<Activity className="size-4" />} />
            <ol className="relative m-5 space-y-4 border-s-2 border-ink-100 ps-6" data-testid="timeline">
              {[...issue.timeline].sort((a, b) => a.at.localeCompare(b.at)).map((t, i) => (
                <li key={i} className="relative">
                  <span className={cn('absolute -start-[33px] top-0.5 size-4 rounded-full ring-4 ring-white', t.kind === 'complaint' ? 'bg-brand-600' : t.kind === 'operational' ? 'bg-warning-500' : t.kind === 'system' ? 'bg-accent-500' : 'bg-success-600')} />
                  <div className="num text-[11.5px] text-ink-400">{formatDateTime(t.at)} · {{ complaint: 'شكوى', operational: 'بيانات تشغيلية', system: 'النظام', action: 'إجراء' }[t.kind]}</div>
                  <div className="text-[13.5px] text-ink-800">{t.label}</div>
                </li>
              ))}
            </ol>
          </Card>
          <Card>
            <CardHeader title="سجل الإجراءات (التدقيق)" icon={<ClipboardList className="size-4" />} />
            <ul className="divide-y divide-ink-100">
              {s.audit.filter((a) => a.entityId === issue.id || recs.some((r) => r.id === a.entityId)).map((a) => (
                <li key={a.id} className="px-5 py-3">
                  <div className="text-[13px] text-ink-800">{a.action}</div>
                  <div className="num text-[11.5px] text-ink-400">{formatDateTime(a.at)} · {a.entityId}{a.details ? ` · ${a.details}` : ''}</div>
                </li>
              ))}
            </ul>
          </Card>
        </div>
      )}

      {tab === 'recommendations' && (
        <div className="space-y-3">
          <Notice tone="violet" icon={<Lightbulb className="mt-0.5 size-4 shrink-0" />}>الذكاء الاصطناعي يقترح، واعتماد الإجراءات وتنفيذها من صلاحيات المسؤول المختص. جميع الإجراءات محاكاة.</Notice>
          {recs.map((r, i) => <RecommendationCard key={r.id} rec={r} index={i} defaultOpen={i === 0} />)}
          {recs.length === 0 && <EmptyState title="لا توجد توصيات" />}
        </div>
      )}

      {tab === 'impact' && (
        <Card>
          <CardHeader title="متابعة أثر التدخل" actions={<Link to={`/monitoring?issue=${issue.id}`}><Button size="sm">فتح صفحة المتابعة</Button></Link>} />
          <div className="p-5">{impact ? <ImpactChart issue={issue} impact={impact} /> : <EmptyState title="لم يبدأ التدخل بعد" description="تظهر متابعة الأثر بعد اعتماد التوصيات وتنفيذها." />}</div>
        </Card>
      )}

      <Dialog
        open={dialog !== null}
        onClose={() => setDialog(null)}
        title={{ edit: 'تعديل وصف المشكلة', info: 'طلب معلومات إضافية', assign: 'إسناد المشكلة إلى جهة مختصة', add: 'إضافة شكوى مرتبطة' }[dialog ?? 'edit']}
        footer={
          dialog === 'add' ? null : (
            <>
              <Button variant="ghost" onClick={() => setDialog(null)}>إلغاء</Button>
              <Button
                variant="primary"
                onClick={() => {
                  let ok = false;
                  if (dialog === 'edit') ok = apply((x) => editIssue(x, issue.id, draft), 'حُفظ وصف المشكلة');
                  if (dialog === 'info') ok = text.trim() ? apply((x) => requestIssueInfo(x, issue.id, text), 'سُجل طلب المعلومات (محاكاة)') : false;
                  if (dialog === 'assign') ok = apply((x) => assignIssue(x, issue.id, text), `أُسندت المشكلة إلى ${text} (محاكاة)`);
                  if (ok) setDialog(null);
                }}
              >
                حفظ
              </Button>
            </>
          )
        }
      >
        {dialog === 'edit' && (
          <div className="space-y-4">
            <Field label="عنوان المشكلة"><Input value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} /></Field>
            <Field label="وصف المشكلة"><Textarea value={draft.description} onChange={(e) => setDraft({ ...draft, description: e.target.value })} className="min-h-32" /></Field>
          </div>
        )}
        {dialog === 'info' && (
          <Field label="المعلومات المطلوبة للتحقق" hint="مثال: سجل تتبع الحافلة، إفادة مشرف النقل">
            <Textarea value={text} onChange={(e) => setText(e.target.value)} />
          </Field>
        )}
        {dialog === 'assign' && (
          <Field label="الجهة المختصة">
            <Select value={text} onChange={(e) => setText(e.target.value)}>
              {[...new Set(CATEGORY_IDS.map((c) => CATEGORIES[c].agency))].map((a) => <option key={a}>{a}</option>)}
            </Select>
          </Field>
        )}
        {dialog === 'add' && (
          <div className="space-y-2">
            <p className="text-[13px] text-ink-500">أقرب الشكاوى غير المرتبطة بحسب مؤشر قوة الأدلة:</p>
            {addCandidates.map(({ c, score }) => (
              <div key={c.id} className="flex items-center gap-2 rounded-xl border border-ink-200 px-3 py-2">
                <CategoryChip category={c.category} size="sm" />
                <span className="min-w-0 flex-1 truncate text-[13px]">{c.title}</span>
                <span className="num text-[11.5px] text-ink-400">{c.id}</span>
                <EvidenceMeter band={score >= 0.74 ? 'strong' : score >= 0.62 ? 'moderate' : score >= 0.45 ? 'weak' : null} compact />
                <Button size="sm" variant="subtle" onClick={() => apply((x) => addComplaintToIssue(x, issue.id, c.id), `أُضيفت الشكوى ${c.id}`) && setDialog(null)}>إضافة</Button>
              </div>
            ))}
          </div>
        )}
      </Dialog>
    </div>
  );
}

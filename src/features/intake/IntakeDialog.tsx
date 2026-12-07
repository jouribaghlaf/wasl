import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { z } from 'zod';
import { AlertCircle, ArrowLeft, CheckCircle2, CircleDashed, GitMerge, Loader2, Network, ScanSearch, ShieldQuestion, Sparkles, Unlink } from 'lucide-react';
import type { CategoryId, NewComplaintInput, Priority } from '@/types/domain';
import { CATEGORIES, CATEGORY_IDS, PRIORITIES } from '@/config/taxonomy';
import { LOCATIONS, SITE_GROUPS } from '@/data/seed/locations';
import { Dialog } from '@/components/ui/Dialog';
import { Button } from '@/components/ui/Button';
import { Field, Input, Select, Textarea } from '@/components/ui/Form';
import { EvidenceMeter } from '@/components/ui/Badge';
import { Notice } from '@/components/ui/States';
import { CategoryChip } from '@/components/domain/Category';
import { EvidenceList } from '@/components/domain/Evidence';
import { ANALYSIS_STAGES, useUi } from '@/stores/useUiStore';
import { useAppState } from '@/stores/useWaslStore';
import { DEMO_INPUT } from '@/features/demo/demoSteps';
import { cn } from '@/utils/cn';
import { addMinutes, formatDateTime } from '@/utils/time';

const schema = z.object({
  title: z.string().trim().min(4, 'عنوان الشكوى قصير جدًا').max(120),
  text: z.string().trim().min(10, 'يرجى إدخال نص الشكوى (10 أحرف على الأقل)').max(1000),
  category: z.enum(CATEGORY_IDS as [CategoryId, ...CategoryId[]]),
  subcategory: z.string().optional(),
  locationId: z.string().min(1, 'اختر الموقع'),
  groupId: z.string().max(20).optional(),
  createdAt: z.string().min(1, 'حدد وقت التسجيل'),
  priority: z.enum(['critical', 'high', 'medium', 'low']),
});

/** ISO ⇄ value of <input type="datetime-local"> in Riyadh time */
const toLocal = (iso: string) => new Date(Date.parse(iso) + 3 * 3_600_000).toISOString().slice(0, 16);
const fromLocal = (v: string) => new Date(`${v}:00+03:00`).toISOString();

function samples(now: string): { label: string; hint: string; input: NewComplaintInput }[] {
  return [
    { label: 'سيناريو منى (مرتبطة)', hint: 'شكوى تنظيم مرتبطة بشكاوى نقل وسكن وإعاشة', input: DEMO_INPUT },
    {
      label: 'مشابهة نصيًا في موقع آخر',
      hint: 'الكلمات نفسها لكن في كدي ومجموعة مختلفة',
      input: { title: 'الحافلة لم تصل في الموعد المحدد', text: 'أفاد الحاج بأن الحافلة لم تصل في الموعد المحدد إلى محطة كدي وما زالوا ينتظرون.', category: 'transport', locationId: 'kudai', groupId: 'MK-009', createdAt: addMinutes(now, -10), priority: 'medium' },
    },
    {
      label: 'غامضة (مراجعة بشرية)',
      hint: 'نص عام دون تفاصيل كافية',
      input: { title: 'الوضع غير جيد', text: 'أفاد المتصل بأن الوضع غير جيد ويطلب التدخل دون ذكر تفاصيل.', category: 'organization', locationId: 'mina-a112', groupId: 'MN-112', createdAt: addMinutes(now, -5), priority: 'low' },
    },
  ];
}

export function IntakeDialog() {
  const { intakeOpen, intakePhase, intakePrefill, closeIntake, submitIntake, stageIndex, intakeReport, intakeComplaintId } = useUi();
  const s = useAppState();
  const empty: NewComplaintInput = useMemo(
    () => ({ title: '', text: '', category: 'transport', locationId: 'mina-a112', groupId: '', createdAt: s.now, priority: 'medium' as Priority }),
    [s.now],
  );
  const [form, setForm] = useState<NewComplaintInput>(empty);
  const [errors, setErrors] = useState<Record<string, string>>({});
  useEffect(() => {
    if (intakeOpen && intakePhase === 'form') {
      setForm({ ...empty, ...(intakePrefill ?? {}) });
      setErrors({});
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [intakeOpen, intakePrefill]);

  const set = <K extends keyof NewComplaintInput>(k: K, v: NewComplaintInput[K]) => setForm((f) => ({ ...f, [k]: v }));
  const submit = async () => {
    const parsed = schema.safeParse(form);
    if (!parsed.success) {
      setErrors(Object.fromEntries(parsed.error.issues.map((i) => [String(i.path[0]), i.message])));
      return;
    }
    if (Date.parse(form.createdAt) > Date.parse(s.now) + 60_000) {
      setErrors({ createdAt: 'لا يمكن أن يكون وقت التسجيل بعد الوقت الحالي المحاكى' });
      return;
    }
    await submitIntake(parsed.data as NewComplaintInput);
  };

  const title =
    intakePhase === 'form' ? 'محاكاة ورود شكوى جديدة من CRM' : intakePhase === 'analyzing' ? 'محرك وَصْل يحلل الشكوى' : 'نتيجة التحليل';

  return (
    <Dialog
      open={intakeOpen}
      onClose={closeIntake}
      size={intakePhase === 'result' ? 'xl' : 'lg'}
      title={title}
      description={intakePhase === 'form' ? 'تُحفظ الشكوى كسجل مستقل، ثم يبدأ التحليل تلقائيًا. لا يتصل النموذج بأي نظام CRM حقيقي.' : intakeComplaintId ? `الشكوى ${intakeComplaintId}` : undefined}
      footer={
        intakePhase === 'form' ? (
          <>
            <Button variant="ghost" onClick={closeIntake}>
              إلغاء
            </Button>
            <Button variant="primary" icon={<ScanSearch className="size-4" />} onClick={submit} data-testid="intake-submit">
              حفظ الشكوى وبدء التحليل
            </Button>
          </>
        ) : intakePhase === 'result' ? (
          <ResultActions />
        ) : null
      }
    >
      {intakePhase === 'form' && (
        <div className="space-y-5" data-testid="intake-form">
          <div>
            <div className="mb-2 text-[12.5px] font-medium text-ink-600">نماذج جاهزة للتجربة</div>
            <div className="grid gap-2 sm:grid-cols-3">
              {samples(s.now).map((sm) => (
                <button key={sm.label} onClick={() => setForm({ ...empty, ...sm.input })} className="rounded-xl border border-ink-200 px-3 py-2.5 text-start transition-colors hover:border-brand-300 hover:bg-brand-50/50">
                  <div className="text-[13px] font-medium text-ink-900">{sm.label}</div>
                  <div className="mt-0.5 text-[11.5px] text-ink-500">{sm.hint}</div>
                </button>
              ))}
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="عنوان الشكوى" htmlFor="f-title" error={errors.title} className="sm:col-span-2">
              <Input id="f-title" value={form.title} onChange={(e) => set('title', e.target.value)} placeholder="مثال: الحافلة لم تصل في الموعد المحدد" />
            </Field>
            <Field label="نص الشكوى كما سجله الموظف" htmlFor="f-text" error={errors.text} className="sm:col-span-2">
              <Textarea id="f-text" value={form.text} onChange={(e) => set('text', e.target.value)} placeholder="أفاد الحاج بأن…" />
            </Field>
            <Field label="التصنيف الرئيسي" htmlFor="f-cat">
              <Select id="f-cat" value={form.category} onChange={(e) => setForm((f) => ({ ...f, category: e.target.value as CategoryId, subcategory: undefined }))}>
                {CATEGORY_IDS.map((c) => (
                  <option key={c} value={c}>
                    {CATEGORIES[c].label}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="التصنيف الفرعي" htmlFor="f-sub">
              <Select id="f-sub" value={form.subcategory ?? ''} onChange={(e) => set('subcategory', e.target.value)}>
                {CATEGORIES[form.category].subcategories.map((sc) => (
                  <option key={sc}>{sc}</option>
                ))}
              </Select>
            </Field>
            <Field label="الموقع" htmlFor="f-loc" error={errors.locationId}>
              <Select id="f-loc" value={form.locationId} onChange={(e) => set('locationId', e.target.value)}>
                {LOCATIONS.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="المجموعة التشغيلية (إن توفرت)" htmlFor="f-grp" hint={`أمثلة: ${(SITE_GROUPS[form.locationId] ?? []).join('، ')}`}>
              <Input id="f-grp" value={form.groupId ?? ''} onChange={(e) => set('groupId', e.target.value)} list="groups" />
              <datalist id="groups">
                {(SITE_GROUPS[form.locationId] ?? []).map((g) => (
                  <option key={g} value={g} />
                ))}
              </datalist>
            </Field>
            <Field label="تاريخ ووقت التسجيل (توقيت مكة)" htmlFor="f-time" error={errors.createdAt}>
              <Input id="f-time" type="datetime-local" value={toLocal(form.createdAt)} onChange={(e) => e.target.value && set('createdAt', fromLocal(e.target.value))} className="num" />
            </Field>
            <Field label="مستوى الأولوية" htmlFor="f-pri">
              <Select id="f-pri" value={form.priority} onChange={(e) => set('priority', e.target.value as Priority)}>
                {(Object.keys(PRIORITIES) as Priority[]).map((p) => (
                  <option key={p} value={p}>
                    {PRIORITIES[p].label}
                  </option>
                ))}
              </Select>
            </Field>
          </div>
        </div>
      )}

      {intakePhase === 'analyzing' && (
        <div className="py-2" data-testid="intake-analyzing">
          <ol className="space-y-2.5">
            {ANALYSIS_STAGES.map((st, i) => {
              const done = i < stageIndex;
              const active = i === stageIndex;
              return (
                <li key={st.key} className={cn('flex items-center gap-3 rounded-xl border px-4 py-3 transition-all', active ? 'border-brand-300 bg-brand-50' : done ? 'border-ink-100' : 'border-ink-100 opacity-50')}>
                  {done ? <CheckCircle2 className="size-5 text-success-600" /> : active ? <Loader2 className="size-5 animate-spin text-brand-700" /> : <CircleDashed className="size-5 text-ink-300" />}
                  <span className={cn('text-[14px]', active ? 'font-semibold text-brand-900' : 'text-ink-700')}>{st.label}</span>
                </li>
              );
            })}
          </ol>
        </div>
      )}

      {intakePhase === 'result' && intakeReport && <AnalysisResult />}
    </Dialog>
  );
}

function ResultActions() {
  const navigate = useNavigate();
  const { intakeReport, closeIntake, openIntake, demoActive } = useUi();
  if (!intakeReport) return null;
  return (
    <>
      {!demoActive && (
        <Button variant="ghost" onClick={() => openIntake()}>
          إضافة شكوى أخرى
        </Button>
      )}
      {intakeReport.issueId && (
        <>
          <Button
            variant="secondary"
            icon={<Network className="size-4" />}
            onClick={() => {
              closeIntake();
              navigate(`/graph?issue=${intakeReport.issueId}`);
            }}
          >
            خريطة العلاقات
          </Button>
          <Button
            variant="primary"
            onClick={() => {
              closeIntake();
              navigate(`/issues/${intakeReport.issueId}`);
            }}
          >
            عرض المشكلة المشتركة
            <ArrowLeft className="size-4" />
          </Button>
        </>
      )}
      {!intakeReport.issueId && (
        <Button variant="primary" onClick={closeIntake}>
          تم
        </Button>
      )}
    </>
  );
}

function AnalysisResult() {
  const s = useAppState();
  const report = useUi((u) => u.intakeReport)!;
  const { outcome } = report;
  const byId = new Map(s.complaints.map((c) => [c.id, c]));
  const target = byId.get(outcome.complaintId);
  const issue = report.issueId ? s.issues.find((i) => i.id === report.issueId) : undefined;
  const linkedIds = issue ? issue.complaintIds.filter((id) => id !== outcome.complaintId) : [];
  const linked = outcome.links.filter((l) => linkedIds.includes(l.complaintId));
  const review = outcome.links.filter((l) => !linkedIds.includes(l.complaintId));
  const [expanded, setExpanded] = useState<string | null>(linked[0]?.complaintId ?? null);
  const categories = new Set([target?.category, ...linked.map((l) => byId.get(l.complaintId)?.category)]);

  const banner = {
    new_issue: { icon: Sparkles, tone: 'border-brand-300 bg-gradient-to-l from-brand-50 to-white', title: `اكتُشف ارتباط بـ ${linked.length} شكاوى سابقة من ${categories.size - 1} تصنيفات مختلفة`, body: 'اقتراح مشكلة تشغيلية مشتركة جديدة — بانتظار تحقق المسؤول.' },
    attach: { icon: GitMerge, tone: 'border-brand-300 bg-brand-50', title: `رُبطت الشكوى بمشكلة قائمة ${report.issueId}`, body: 'تبقى الشكوى سجلًا مستقلًا ولا تُغلق تلقائيًا.' },
    review: { icon: ShieldQuestion, tone: 'border-warning-500/30 bg-warning-50', title: 'توجد علاقات محتملة لكن الأدلة غير كافية للربط التلقائي', body: 'أُحيلت الشكوى للمراجعة البشرية مع عرض العلاقات المحتملة.' },
    standalone: { icon: Unlink, tone: 'border-ink-200 bg-ink-50', title: 'لم تُكتشف أدلة كافية على ارتباط تشغيلي', body: 'تبقى الشكوى مستقلة. يمكن للمسؤول ربطها يدويًا عند الحاجة.' },
  }[outcome.decision];

  return (
    <div className="space-y-5" data-testid="intake-result" data-decision={outcome.decision}>
      <div className={cn('flex items-start gap-3 rounded-2xl border p-4 animate-rise', banner.tone)}>
        <banner.icon className="mt-0.5 size-6 shrink-0 text-brand-700" />
        <div className="min-w-0 flex-1">
          <div className="text-[16px] font-semibold text-ink-900">{banner.title}</div>
          <div className="mt-0.5 text-[13px] text-ink-600">{banner.body}</div>
          {issue && (
            <div className="mt-3 rounded-xl border border-brand-200 bg-white p-3">
              <div className="text-[12px] text-brand-600">السبب المشترك المحتمل ({issue.id})</div>
              <div className="mt-0.5 text-[14.5px] font-semibold leading-relaxed text-ink-900" data-testid="hypothesis">
                {issue.hypotheses[0]?.statement}
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <EvidenceMeter band={issue.band} score={issue.evidenceScore} />
                <span className="text-[12px] text-ink-400">·</span>
                <span className="text-[12px] text-ink-500">سبب محتمل يحتاج إلى تحقق، وليس حقيقة مؤكدة</span>
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-5">
        <div className="space-y-3 lg:col-span-3">
          {linked.length > 0 && <h3 className="text-[13px] font-semibold text-ink-600">الشكاوى المرتبطة والأدلة</h3>}
          {linked.map((l) => {
            const c = byId.get(l.complaintId)!;
            const open = expanded === l.complaintId;
            return (
              <div key={l.complaintId} className="rounded-xl border border-ink-200 bg-white animate-rise">
                <button className="flex w-full items-center gap-3 px-3.5 py-3 text-start" onClick={() => setExpanded(open ? null : l.complaintId)} aria-expanded={open}>
                  <CategoryChip category={c.category} size="sm" />
                  <span className="min-w-0 flex-1 truncate text-[13.5px] font-medium text-ink-900">{c.title}</span>
                  <span className="num hidden text-[11.5px] text-ink-400 sm:inline">{formatDateTime(c.createdAt)}</span>
                  <EvidenceMeter band={l.band} score={l.score} compact />
                </button>
                {open && (
                  <div className="border-t border-ink-100 px-3.5 py-3">
                    <EvidenceList items={l.evidence} />
                  </div>
                )}
              </div>
            );
          })}
          {review.length > 0 && (
            <>
              <h3 className="pt-2 text-[13px] font-semibold text-ink-600">علاقات محتملة تحتاج مراجعة</h3>
              {review.slice(0, 4).map((l) => {
                const c = byId.get(l.complaintId)!;
                return (
                  <div key={l.complaintId} className="flex items-center gap-3 rounded-xl border border-dashed border-warning-500/40 bg-warning-50/40 px-3.5 py-2.5">
                    <CategoryChip category={c.category} size="sm" />
                    <span className="min-w-0 flex-1 truncate text-[13px] text-ink-800">{c.title}</span>
                    <EvidenceMeter band={l.band} score={l.score} compact />
                  </div>
                );
              })}
            </>
          )}
          {outcome.decision === 'standalone' && linked.length === 0 && <Notice tone="info">لم تتجاوز أي علاقة حد المراجعة. سُجلت الشكوى كسجل مستقل في CRM.</Notice>}
        </div>

        <div className="space-y-3 lg:col-span-2">
          <div className="rounded-xl border border-ink-200 bg-white p-3.5">
            <h3 className="text-[13px] font-semibold text-ink-600">شكاوى متشابهة نصيًا لم تُربط</h3>
            <p className="mt-0.5 text-[12px] text-ink-500">التشابه في الكلمات وحده لا يكفي للربط</p>
            <div className="mt-3 space-y-2.5" data-testid="excluded-similar">
              {outcome.excludedSimilar.length === 0 && <p className="text-[12.5px] text-ink-400">لا توجد</p>}
              {outcome.excludedSimilar.map((m) => {
                const c = byId.get(m.complaintId)!;
                return (
                  <div key={m.complaintId} className="rounded-lg bg-ink-50 p-2.5">
                    <div className="flex items-center gap-2">
                      <Unlink className="size-3.5 text-danger-600" />
                      <span className="truncate text-[12.5px] font-medium text-ink-800">{c.title}</span>
                    </div>
                    <div className="num mt-1 text-[11.5px] text-ink-500">
                      {c.id} · {LOCATIONS.find((l) => l.id === c.locationId)?.name} · {formatDateTime(c.createdAt)}
                    </div>
                    <ul className="mt-1.5 space-y-0.5">
                      {m.evidence
                        .filter((e) => !e.supports)
                        .map((e, i) => (
                          <li key={i} className="flex items-start gap-1 text-[11.5px] text-danger-700">
                            <AlertCircle className="mt-0.5 size-3 shrink-0" />
                            {e.label}: {e.detail}
                          </li>
                        ))}
                    </ul>
                  </div>
                );
              })}
            </div>
          </div>
          <div className="rounded-xl border border-ink-200 bg-white p-3.5">
            <h3 className="text-[13px] font-semibold text-ink-600">سجل التحليل</h3>
            <ol className="mt-2 space-y-1.5">
              {outcome.steps.map((st, i) => (
                <li key={i} className="text-[12px] leading-relaxed text-ink-600">
                  <span className="num text-ink-400">{i + 1}.</span> {st.message}
                </li>
              ))}
            </ol>
            <div className="mt-3 rounded-lg bg-ink-50 px-2.5 py-2 text-[11.5px] text-ink-500">
              نموذج التمثيل: {outcome.embedder.label} — {outcome.embedder.neural ? 'نموذج ذكاء اصطناعي' : 'تحليل محلي غير عصبي (وضع العرض)'}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

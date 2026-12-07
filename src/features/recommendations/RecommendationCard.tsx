import { useState } from 'react';
import { BookOpen, Check, CheckCheck, ChevronDown, CircleHelp, Pencil, Play, UserPlus, X } from 'lucide-react';
import type { Priority, Recommendation } from '@/types/domain';
import { useAppState, useWasl } from '@/stores/useWaslStore';
import { assignRecommendation, completeRecommendation, decideRecommendation, editRecommendation, requestRecommendationInfo, startRecommendation } from '@/services/domain';
import { can, CATEGORIES, CATEGORY_IDS, PRIORITIES } from '@/config/taxonomy';
import { KNOWLEDGE_BASE } from '@/data/knowledgeBase';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { Field, Input, Select, Textarea } from '@/components/ui/Form';
import { PriorityBadge, RecStatusBadge } from '@/components/domain/StatusBadges';
import { formatDateTime } from '@/utils/time';
import { ROLES } from '@/config/taxonomy';
import { cn } from '@/utils/cn';

type Prompt = { kind: 'reject' | 'info' | 'assign' | 'edit' } | null;

export function RecommendationCard({ rec, index, defaultOpen }: { rec: Recommendation; index?: number; defaultOpen?: boolean }) {
  const s = useAppState();
  const apply = useWasl((w) => w.apply);
  const [open, setOpen] = useState(!!defaultOpen);
  const [prompt, setPrompt] = useState<Prompt>(null);
  const [text, setText] = useState('');
  const [draft, setDraft] = useState({ title: rec.title, description: rec.description, agency: rec.agency, priority: rec.priority, expectedOutcome: rec.expectedOutcome });
  const decide = can(s.role, 'recommendation.decide');
  const exec = can(s.role, 'recommendation.execute');
  const edit = can(s.role, 'recommendation.edit');
  const st = rec.status;
  const noPerm = (ok: boolean) => (ok ? undefined : `غير متاح لدور ${ROLES[s.role].label}`);

  return (
    <div className={cn('rounded-2xl border bg-white transition-shadow', st === 'rejected' ? 'border-ink-200 opacity-70' : 'border-ink-200 hover:shadow-md')} data-testid={`rec-${rec.id}`}>
      <button className="flex w-full items-start gap-3 p-4 text-start" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
        {index !== undefined && <span className="num flex size-7 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-[13px] font-semibold text-brand-700">{index + 1}</span>}
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[15px] font-semibold text-ink-900">{rec.title}</span>
          </div>
          <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[12px] text-ink-500">
            <span className="num">{rec.id}</span>·<span>{rec.agency}</span>
            {rec.assignee && <>·<span>مسندة إلى: {rec.assignee}</span></>}
          </div>
        </div>
        <PriorityBadge p={rec.priority} />
        <RecStatusBadge s={st} />
        <ChevronDown className={cn('mt-1 size-4 shrink-0 text-ink-400 transition-transform', open && 'rotate-180')} />
      </button>
      {open && (
        <div className="border-t border-ink-100 px-4 pt-3 pb-4">
          <p className="text-[13.5px] leading-relaxed text-ink-700">{rec.description}</p>
          <div className="mt-3 grid gap-4 md:grid-cols-2">
            <Block title="سبب الاقتراح"><p>{rec.rationale}</p></Block>
            <Block title="الأدلة الداعمة"><ul className="list-disc space-y-1 ps-4">{rec.evidence.map((e, i) => <li key={i}>{e}</li>)}</ul></Block>
            <Block title="الموارد المطلوبة"><ul className="list-disc space-y-1 ps-4">{rec.resources.map((e) => <li key={e}>{e}</li>)}</ul></Block>
            <Block title="المتطلبات السابقة للتنفيذ">{rec.prerequisites.length ? <ul className="list-disc space-y-1 ps-4">{rec.prerequisites.map((e) => <li key={e}>{e}</li>)}</ul> : <p>لا توجد</p>}</Block>
            <Block title="النتيجة المتوقعة"><p>{rec.expectedOutcome}</p></Block>
            <Block title="مصادر المعرفة المسترجعة (RAG)">
              <ul className="space-y-1">
                {rec.kbRefs.map((k) => (
                  <li key={k} className="flex items-start gap-1.5"><BookOpen className="mt-0.5 size-3.5 shrink-0 text-brand-600" /><span><span className="num text-ink-400">{k}</span> {KNOWLEDGE_BASE.find((e) => e.id === k)?.title}</span></li>
                ))}
              </ul>
            </Block>
          </div>
          {rec.history.length > 0 && (
            <div className="mt-3 rounded-xl bg-ink-50 p-3">
              <div className="mb-1.5 text-[12px] font-semibold text-ink-600">سجل القرار والتنفيذ</div>
              <ul className="space-y-1">
                {rec.history.map((h, i) => (
                  <li key={i} className="text-[12px] text-ink-600">
                    <span className="num text-ink-400">{formatDateTime(h.at)}</span> — {h.action} ({ROLES[h.actor].label}){h.note ? `: ${h.note}` : ''}
                  </li>
                ))}
              </ul>
            </div>
          )}
          <div className="mt-4 flex flex-wrap gap-2">
            {['proposed', 'info_requested'].includes(st) && (
              <>
                <Button size="sm" variant="success" icon={<Check className="size-3.5" />} disabled={!decide} title={noPerm(decide)} onClick={() => apply((x) => decideRecommendation(x, rec.id, 'approve'), `تم اعتماد التوصية ${rec.id} — تحدثت حالة المشكلة`)} data-testid="approve">
                  اعتماد التوصية
                </Button>
                <Button size="sm" variant="danger" icon={<X className="size-3.5" />} disabled={!decide} title={noPerm(decide)} onClick={() => { setText(''); setPrompt({ kind: 'reject' }); }}>
                  رفض التوصية
                </Button>
                <Button size="sm" icon={<CircleHelp className="size-3.5" />} disabled={!edit} title={noPerm(edit)} onClick={() => { setText(''); setPrompt({ kind: 'info' }); }}>
                  طلب معلومات إضافية
                </Button>
              </>
            )}
            {['proposed', 'info_requested', 'approved', 'assigned'].includes(st) && (
              <Button size="sm" variant="ghost" icon={<Pencil className="size-3.5" />} disabled={!edit} title={noPerm(edit)} onClick={() => setPrompt({ kind: 'edit' })}>
                تعديل التوصية
              </Button>
            )}
            {['approved', 'assigned'].includes(st) && (
              <>
                <Button size="sm" icon={<UserPlus className="size-3.5" />} disabled={!exec} title={noPerm(exec)} onClick={() => { setText(rec.agency); setPrompt({ kind: 'assign' }); }}>
                  إسناد الإجراء
                </Button>
                <Button size="sm" variant="primary" icon={<Play className="size-3.5" />} disabled={!exec} title={noPerm(exec)} onClick={() => apply((x) => startRecommendation(x, rec.id), 'بدأت المعالجة (محاكاة)')} data-testid="start">
                  بدء المعالجة
                </Button>
              </>
            )}
            {st === 'in_progress' && (
              <Button size="sm" variant="success" icon={<CheckCheck className="size-3.5" />} disabled={!exec} title={noPerm(exec)} onClick={() => apply((x) => completeRecommendation(x, rec.id), 'سُجل اكتمال الإجراء (محاكاة)')} data-testid="complete">
                تسجيل اكتمال الإجراء
              </Button>
            )}
          </div>
          <p className="mt-3 text-[11.5px] text-ink-400">إجراء تشغيلي افتراضي للنموذج الأولي — لا يمثل إجراءً رسميًا معتمدًا، ولا تُرسل أي إشعارات لجهات خارجية.</p>
        </div>
      )}

      <Dialog
        open={!!prompt}
        onClose={() => setPrompt(null)}
        size="md"
        title={prompt?.kind === 'reject' ? 'رفض التوصية' : prompt?.kind === 'info' ? 'طلب معلومات إضافية' : prompt?.kind === 'assign' ? 'إسناد الإجراء' : 'تعديل التوصية'}
        footer={
          <>
            <Button variant="ghost" onClick={() => setPrompt(null)}>إلغاء</Button>
            <Button
              variant="primary"
              onClick={() => {
                let ok = false;
                if (prompt?.kind === 'reject') ok = apply((x) => decideRecommendation(x, rec.id, 'reject', text), 'تم رفض التوصية وتسجيل السبب');
                if (prompt?.kind === 'info') ok = text.trim() ? apply((x) => requestRecommendationInfo(x, rec.id, text), 'سُجل طلب المعلومات (محاكاة)') : false;
                if (prompt?.kind === 'assign') ok = text.trim() ? apply((x) => assignRecommendation(x, rec.id, text), `أُسند الإجراء إلى ${text}`) : false;
                if (prompt?.kind === 'edit') ok = apply((x) => editRecommendation(x, rec.id, draft), 'حُفظ تعديل التوصية');
                if (ok) setPrompt(null);
              }}
            >
              تأكيد
            </Button>
          </>
        }
      >
        {prompt?.kind === 'edit' ? (
          <div className="grid gap-4">
            <Field label="عنوان الإجراء"><Input value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} /></Field>
            <Field label="وصف الإجراء"><Textarea value={draft.description} onChange={(e) => setDraft({ ...draft, description: e.target.value })} /></Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="الجهة المسؤولة">
                <Select value={draft.agency} onChange={(e) => setDraft({ ...draft, agency: e.target.value })}>
                  {[...new Set([draft.agency, ...CATEGORY_IDS.map((c) => CATEGORIES[c].agency)])].map((a) => <option key={a}>{a}</option>)}
                </Select>
              </Field>
              <Field label="الأولوية">
                <Select value={draft.priority} onChange={(e) => setDraft({ ...draft, priority: e.target.value as Priority })}>
                  {(Object.keys(PRIORITIES) as Priority[]).map((p) => <option key={p} value={p}>{PRIORITIES[p].label}</option>)}
                </Select>
              </Field>
            </div>
            <Field label="النتيجة المتوقعة"><Input value={draft.expectedOutcome} onChange={(e) => setDraft({ ...draft, expectedOutcome: e.target.value })} /></Field>
          </div>
        ) : prompt?.kind === 'assign' ? (
          <Field label="الجهة أو الفريق المنفذ" hint="الإسناد محاكاة داخل النموذج ولا يرسل إشعارًا فعليًا">
            <Select value={text} onChange={(e) => setText(e.target.value)}>
              {[...new Set([rec.agency, ...CATEGORY_IDS.map((c) => CATEGORIES[c].agency)])].map((a) => <option key={a}>{a}</option>)}
            </Select>
          </Field>
        ) : (
          <Field label={prompt?.kind === 'reject' ? 'سبب الرفض (مطلوب)' : 'المعلومات المطلوبة'}>
            <Textarea value={text} onChange={(e) => setText(e.target.value)} autoFocus />
          </Field>
        )}
      </Dialog>
    </div>
  );
}

function Block({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <div className="mb-1 text-[12px] font-semibold text-ink-500">{title}</div>
      <div className="text-[13px] leading-relaxed text-ink-700">{children}</div>
    </div>
  );
}

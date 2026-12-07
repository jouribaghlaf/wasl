import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowDownUp, ChevronLeft, ChevronRight, Download, Eye, GitMerge, History, Pencil, RefreshCw, ScanSearch, Search, ThumbsDown, ThumbsUp, X } from 'lucide-react';
import type { CategoryId, Complaint, Priority } from '@/types/domain';
import { useAppState, useWasl } from '@/stores/useWaslStore';
import { useUi } from '@/stores/useUiStore';
import { reviewRelationship, runAnalysis, updateComplaint } from '@/services/domain';
import { ANALYSIS_STATUSES, can, CATEGORIES, CATEGORY_IDS, COMPLAINT_STATUSES, PRIORITIES } from '@/config/taxonomy';
import { LOCATIONS } from '@/data/seed/locations';
import { PageHeader, Card } from '@/components/ui/Card';
import { Button, IconButton } from '@/components/ui/Button';
import { Field, Input, Select, Textarea } from '@/components/ui/Form';
import { Dialog } from '@/components/ui/Dialog';
import { Tabs } from '@/components/ui/Tabs';
import { EvidenceMeter, Badge } from '@/components/ui/Badge';
import { EmptyState, Notice } from '@/components/ui/States';
import { CategoryChip } from '@/components/domain/Category';
import { AnalysisBadge, ComplaintStatusBadge, PriorityBadge } from '@/components/domain/StatusBadges';
import { EvidenceList, FactorBars } from '@/components/domain/Evidence';
import { normalizeArabic } from '@/engine/normalize';
import { download, toCsv } from '@/utils/export';
import { formatDateTime } from '@/utils/time';
import { cn } from '@/utils/cn';

const PAGE = 12;
const locName = (id: string) => LOCATIONS.find((l) => l.id === id)?.name ?? id;

export function ComplaintsPage() {
  const s = useAppState();
  const openIntake = useUi((u) => u.openIntake);
  const [params, setParams] = useSearchParams();
  const [q, setQ] = useState('');
  const [cat, setCat] = useState<'all' | CategoryId>('all');
  const [analysis, setAnalysis] = useState<'all' | keyof typeof ANALYSIS_STATUSES>('all');
  const [loc, setLoc] = useState('all');
  const [sort, setSort] = useState<{ key: 'createdAt' | 'priority' | 'id'; dir: 1 | -1 }>({ key: 'createdAt', dir: -1 });
  const [page, setPage] = useState(0);
  const group = params.get('group') ?? '';
  const openId = params.get('open');

  const rows = useMemo(() => {
    const n = normalizeArabic(q);
    const r = s.complaints.filter(
      (c) =>
        (!n || normalizeArabic(`${c.id} ${c.title} ${c.text}`).includes(n) || c.id.toLowerCase().includes(q.toLowerCase())) &&
        (cat === 'all' || c.category === cat) &&
        (analysis === 'all' || c.analysisStatus === analysis) &&
        (loc === 'all' || c.locationId === loc) &&
        (!group || c.groupId === group),
    );
    const val = (c: Complaint) => (sort.key === 'priority' ? PRIORITIES[c.priority].rank : c[sort.key]);
    return r.sort((a, b) => (val(a) < val(b) ? -1 : val(a) > val(b) ? 1 : 0) * sort.dir);
  }, [s.complaints, q, cat, analysis, loc, group, sort]);
  useEffect(() => setPage(0), [q, cat, analysis, loc, group]);
  const pages = Math.max(1, Math.ceil(rows.length / PAGE));
  const visible = rows.slice(page * PAGE, page * PAGE + PAGE);
  const toggleSort = (key: typeof sort.key) => setSort((p) => ({ key, dir: p.key === key ? ((p.dir * -1) as 1 | -1) : -1 }));
  const setOpen = (id: string | null) => {
    const p = new URLSearchParams(params);
    if (id) p.set('open', id);
    else p.delete('open');
    setParams(p, { replace: true });
  };

  const exportCsv = () =>
    download(
      `wasl-complaints-demo.csv`,
      toCsv(
        rows.map((c) => ({
          'رقم الشكوى': c.id,
          العنوان: c.title,
          النص: c.text,
          'التصنيف الرئيسي': CATEGORIES[c.category].label,
          'التصنيف الفرعي': c.subcategory,
          الموقع: locName(c.locationId),
          المجموعة: c.groupId ?? '',
          'وقت التسجيل': formatDateTime(c.createdAt),
          'الجهة المعنية': c.agency,
          الحالة: COMPLAINT_STATUSES[c.status].label,
          الأولوية: PRIORITIES[c.priority].label,
          'المشكلة المرتبطة': c.issueId ?? '',
          'حالة التحليل': ANALYSIS_STATUSES[c.analysisStatus].label,
        })),
      ),
    );

  return (
    <div className="space-y-5">
      <PageHeader
        title="إدارة الشكاوى"
        description="سجلات الشكاوى كما ترد من نظام CRM (محاكاة). يبقى كل سجل مستقلًا حتى عند ربطه بمشكلة مشتركة، ولا يُغلق تلقائيًا."
        actions={
          <>
            <Button icon={<Download className="size-4" />} onClick={exportCsv}>
              تصدير CSV
            </Button>
            <Button variant="primary" size="lg" icon={<ScanSearch className="size-5" />} onClick={() => openIntake()} data-testid="open-intake">
              محاكاة ورود شكوى جديدة من CRM
            </Button>
          </>
        }
      />

      <div className="flex flex-wrap items-center gap-2.5">
        <div className="relative min-w-64 flex-1">
          <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-ink-400" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="ابحث في رقم الشكوى أو عنوانها أو نصها" className="ps-9" aria-label="بحث في الشكاوى" />
        </div>
        <Select aria-label="التصنيف" className="w-auto" value={cat} onChange={(e) => setCat(e.target.value as typeof cat)}>
          <option value="all">كل التصنيفات</option>
          {CATEGORY_IDS.map((c) => (
            <option key={c} value={c}>{CATEGORIES[c].label}</option>
          ))}
        </Select>
        <Select aria-label="حالة التحليل" className="w-auto" value={analysis} onChange={(e) => setAnalysis(e.target.value as typeof analysis)}>
          <option value="all">كل حالات التحليل</option>
          {Object.entries(ANALYSIS_STATUSES).map(([k, v]) => (
            <option key={k} value={k}>{v.label}</option>
          ))}
        </Select>
        <Select aria-label="الموقع" className="w-auto" value={loc} onChange={(e) => setLoc(e.target.value)}>
          <option value="all">كل المواقع</option>
          {LOCATIONS.map((l) => (
            <option key={l.id} value={l.id}>{l.name}</option>
          ))}
        </Select>
        {group && (
          <Badge tone="violet">
            المجموعة {group}
            <button aria-label="إزالة تصفية المجموعة" onClick={() => setParams({}, { replace: true })}>
              <X className="size-3" />
            </button>
          </Badge>
        )}
      </div>

      {group && (
        <Notice tone="violet" icon={<GitMerge className="mt-0.5 size-4 shrink-0" />}>
          قبل وَصْل: تظهر هذه الشكاوى كسجلات منفصلة بتصنيفات مختلفة وتُحال لجهات مختلفة، رغم أنها من المجموعة نفسها وفي الموقع نفسه وخلال أقل من ساعة.
        </Notice>
      )}

      <Card className="overflow-hidden">
        <div className="relative overflow-x-auto scroll-thin">
          <table className="w-full min-w-[980px] text-[13.5px]" data-testid="complaints-table">
            <thead className="bg-ink-50 text-[12px] text-ink-500">
              <tr className="text-start">
                <Th onClick={() => toggleSort('id')} active={sort.key === 'id'}>رقم الشكوى</Th>
                <Th>العنوان</Th>
                <Th>التصنيف</Th>
                <Th>الموقع / المجموعة</Th>
                <Th onClick={() => toggleSort('createdAt')} active={sort.key === 'createdAt'}>وقت التسجيل</Th>
                <Th>الجهة المعنية</Th>
                <Th onClick={() => toggleSort('priority')} active={sort.key === 'priority'}>الأولوية</Th>
                <Th>الحالة</Th>
                <Th>المشكلة المرتبطة</Th>
                <Th>حالة التحليل</Th>
                <Th><span className="sr-only">إجراءات</span></Th>
              </tr>
            </thead>
            <tbody className="divide-y divide-ink-100">
              {visible.map((c) => (
                <tr key={c.id} className={cn('cursor-pointer hover:bg-brand-50/40', c.source === 'crm-simulated' && 'bg-accent-50/40')} onClick={() => setOpen(c.id)}>
                  <td className="num px-4 py-3 text-[12.5px] text-ink-500">{c.id}</td>
                  <td className="max-w-64 px-4 py-3">
                    <div className="truncate font-medium text-ink-900">{c.title}</div>
                    <div className="truncate text-[12px] text-ink-500">{c.subcategory}</div>
                  </td>
                  <td className="px-4 py-3"><CategoryChip category={c.category} size="sm" /></td>
                  <td className="px-4 py-3 text-[12.5px] text-ink-700">
                    <div className="truncate">{locName(c.locationId)}</div>
                    <div className="num text-ink-400">{c.groupId ?? '—'}</div>
                  </td>
                  <td className="num px-4 py-3 text-[12.5px] whitespace-nowrap text-ink-600">{formatDateTime(c.createdAt)}</td>
                  <td className="max-w-40 truncate px-4 py-3 text-[12.5px] text-ink-600">{c.agency}</td>
                  <td className="px-4 py-3"><PriorityBadge p={c.priority} /></td>
                  <td className="px-4 py-3"><ComplaintStatusBadge s={c.status} /></td>
                  <td className="px-4 py-3">
                    {c.issueId ? (
                      <Link to={`/issues/${c.issueId}`} onClick={(e) => e.stopPropagation()} className="num font-medium text-brand-700 hover:underline">{c.issueId}</Link>
                    ) : (
                      <span className="text-ink-300">—</span>
                    )}
                  </td>
                  <td className="px-4 py-3"><AnalysisBadge s={c.analysisStatus} /></td>
                  <td className="px-2 py-3">
                    <IconButton label={`عرض تفاصيل ${c.id}`} onClick={(e) => { e.stopPropagation(); setOpen(c.id); }}>
                      <Eye className="size-4" />
                    </IconButton>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {visible.length === 0 && <EmptyState title="لا توجد شكاوى مطابقة" description="جرّب تعديل عوامل التصفية أو البحث" />}
        </div>
        <div className="flex items-center justify-between border-t border-ink-100 px-4 py-3 text-[12.5px] text-ink-500">
          <span className="num">
            عرض {rows.length ? page * PAGE + 1 : 0}–{Math.min(rows.length, page * PAGE + PAGE)} من {rows.length}
          </span>
          <div className="flex items-center gap-1">
            <IconButton label="الصفحة السابقة" disabled={page === 0} onClick={() => setPage((p) => p - 1)} className="disabled:opacity-40">
              <ChevronRight className="size-4" />
            </IconButton>
            <span className="num px-2">{page + 1} / {pages}</span>
            <IconButton label="الصفحة التالية" disabled={page >= pages - 1} onClick={() => setPage((p) => p + 1)} className="disabled:opacity-40">
              <ChevronLeft className="size-4" />
            </IconButton>
          </div>
        </div>
      </Card>
      <ComplaintDetail id={openId} onClose={() => setOpen(null)} onOpen={setOpen} />
    </div>
  );
}

function Th({ children, onClick, active }: { children: React.ReactNode; onClick?: () => void; active?: boolean }) {
  return (
    <th className="px-4 py-2.5 text-start font-medium whitespace-nowrap">
      {onClick ? (
        <button onClick={onClick} className={cn('inline-flex items-center gap-1 hover:text-ink-800', active && 'text-brand-700')}>
          {children}
          <ArrowDownUp className="size-3" />
        </button>
      ) : (
        children
      )}
    </th>
  );
}

function ComplaintDetail({ id, onClose, onOpen }: { id: string | null; onClose: () => void; onOpen: (id: string) => void }) {
  const s = useAppState();
  const apply = useWasl((w) => w.apply);
  const run = useWasl((w) => w.run);
  const c = s.complaints.find((x) => x.id === id);
  const [tab, setTab] = useState<'details' | 'related' | 'log'>('details');
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<Partial<Complaint>>({});
  useEffect(() => {
    setTab('details');
    setEditing(false);
  }, [id]);
  if (!c) return null;
  const rels = s.relationships
    .filter((r) => r.sourceId === c.id || r.targetId === c.id)
    .sort((a, b) => b.score - a.score);
  const canEdit = can(s.role, 'complaint.edit');
  const canReview = can(s.role, 'relationship.review');

  return (
    <Dialog
      open
      onClose={onClose}
      size="lg"
      title={c.title}
      description={`${c.id} · ${locName(c.locationId)} · ${formatDateTime(c.createdAt)}`}
      footer={
        <>
          {(c.analysisStatus === 'pending' || c.analysisStatus === 'needs_review' || c.analysisStatus === 'standalone') && (
            <Button icon={<RefreshCw className="size-4" />} onClick={() => run((st) => runAnalysis(st, c.id), 'اكتمل تحليل الشكوى')}>
              {c.analysisStatus === 'pending' ? 'تحليل الشكوى الآن' : 'إعادة التحليل'}
            </Button>
          )}
          {c.issueId && (
            <Link to={`/issues/${c.issueId}`} onClick={onClose}>
              <Button variant="subtle" icon={<GitMerge className="size-4" />}>عرض المشكلة {c.issueId}</Button>
            </Link>
          )}
          {canEdit && !editing && (
            <Button variant="primary" icon={<Pencil className="size-4" />} onClick={() => { setDraft({ ...c }); setEditing(true); setTab('details'); }}>
              تعديل البيانات
            </Button>
          )}
          {editing && (
            <>
              <Button variant="ghost" onClick={() => setEditing(false)}>إلغاء</Button>
              <Button
                variant="primary"
                onClick={() => {
                  if ((draft.title ?? '').trim().length < 4) return useWasl.getState().toast('error', 'العنوان قصير جدًا');
                  if (apply((st) => updateComplaint(st, c.id, { title: draft.title, text: draft.text, category: draft.category, priority: draft.priority, status: draft.status, groupId: draft.groupId }), 'حُفظت التعديلات وسُجلت في سجل التدقيق'))
                    setEditing(false);
                }}
              >
                حفظ
              </Button>
            </>
          )}
        </>
      }
    >
      <Tabs
        value={tab}
        onChange={setTab}
        items={[
          { value: 'details', label: 'التفاصيل' },
          { value: 'related', label: 'الشكاوى المرتبطة', count: rels.length },
          { value: 'log', label: 'سجل التحليل', count: c.analysisLog.length },
        ]}
      />
      <div className="pt-4">
        {tab === 'details' && !editing && (
          <div className="space-y-4">
            <p className="rounded-xl bg-ink-50 p-3.5 text-[14px] leading-loose text-ink-800">{c.text}</p>
            <dl className="grid grid-cols-2 gap-x-6 gap-y-3 text-[13px] sm:grid-cols-3">
              <Item k="التصنيف الرئيسي"><CategoryChip category={c.category} size="sm" /></Item>
              <Item k="التصنيف الفرعي">{c.subcategory}</Item>
              <Item k="الموقع">{locName(c.locationId)}</Item>
              <Item k="المجموعة التشغيلية"><span className="num">{c.groupId ?? '—'}</span></Item>
              <Item k="الجهة المعنية">{c.agency}</Item>
              <Item k="الأولوية"><PriorityBadge p={c.priority} /></Item>
              <Item k="حالة الشكوى"><ComplaintStatusBadge s={c.status} /></Item>
              <Item k="حالة التحليل"><AnalysisBadge s={c.analysisStatus} /></Item>
              <Item k="المصدر">{c.source === 'crm-simulated' ? 'محاكاة CRM (مدخلة يدويًا)' : 'بيانات CRM افتراضية'}</Item>
            </dl>
          </div>
        )}
        {tab === 'details' && editing && (
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="العنوان" className="sm:col-span-2"><Input value={draft.title ?? ''} onChange={(e) => setDraft({ ...draft, title: e.target.value })} /></Field>
            <Field label="النص" className="sm:col-span-2"><Textarea value={draft.text ?? ''} onChange={(e) => setDraft({ ...draft, text: e.target.value })} /></Field>
            <Field label="التصنيف">
              <Select value={draft.category} onChange={(e) => setDraft({ ...draft, category: e.target.value as CategoryId })}>
                {CATEGORY_IDS.map((k) => <option key={k} value={k}>{CATEGORIES[k].label}</option>)}
              </Select>
            </Field>
            <Field label="الأولوية">
              <Select value={draft.priority} onChange={(e) => setDraft({ ...draft, priority: e.target.value as Priority })}>
                {(Object.keys(PRIORITIES) as Priority[]).map((k) => <option key={k} value={k}>{PRIORITIES[k].label}</option>)}
              </Select>
            </Field>
            <Field label="الحالة">
              <Select value={draft.status} onChange={(e) => setDraft({ ...draft, status: e.target.value as Complaint['status'] })}>
                {Object.entries(COMPLAINT_STATUSES).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
              </Select>
            </Field>
            <Field label="المجموعة التشغيلية"><Input value={draft.groupId ?? ''} onChange={(e) => setDraft({ ...draft, groupId: e.target.value })} /></Field>
            <Notice className="sm:col-span-2">تعديل البيانات لا يعيد التحليل تلقائيًا. استخدم «إعادة التحليل» بعد الحفظ عند الحاجة.</Notice>
          </div>
        )}
        {tab === 'related' && (
          <div className="space-y-3">
            {rels.length === 0 && <EmptyState title="لا توجد علاقات محتملة مسجلة" description="لم تتجاوز أي علاقة حد المراجعة" />}
            {rels.map((r) => {
              const otherId = r.sourceId === c.id ? r.targetId : r.sourceId;
              const o = s.complaints.find((x) => x.id === otherId)!;
              return (
                <div key={r.id} className={cn('rounded-xl border p-3.5', r.status === 'rejected' ? 'border-danger-600/20 bg-danger-50/30' : 'border-ink-200')}>
                  <div className="flex flex-wrap items-center gap-2">
                    <CategoryChip category={o.category} size="sm" />
                    <button className="min-w-0 flex-1 truncate text-start text-[13.5px] font-medium text-ink-900 hover:text-brand-700" onClick={() => onOpen(o.id)}>
                      {o.title}
                    </button>
                    <EvidenceMeter band={r.band} score={r.score} />
                    <Badge tone={r.status === 'confirmed' ? 'success' : r.status === 'rejected' ? 'danger' : 'violet'}>
                      {r.status === 'confirmed' ? 'مؤكدة' : r.status === 'rejected' ? 'مرفوضة' : 'مقترحة'}
                    </Badge>
                  </div>
                  <div className="mt-3 grid gap-4 md:grid-cols-2">
                    <EvidenceList items={r.evidence.slice(0, 5)} compact />
                    <FactorBars factors={r.factors} />
                  </div>
                  {canReview && (
                    <div className="mt-3 flex gap-2">
                      <Button size="sm" variant="subtle" icon={<ThumbsUp className="size-3.5" />} disabled={r.status === 'confirmed'} onClick={() => apply((st) => reviewRelationship(st, r.id, 'confirmed'), 'تم تأكيد العلاقة')}>
                        تأكيد العلاقة
                      </Button>
                      <Button size="sm" variant="danger" icon={<ThumbsDown className="size-3.5" />} disabled={r.status === 'rejected'} onClick={() => apply((st) => reviewRelationship(st, r.id, 'rejected'), 'تم رفض العلاقة')}>
                        رفض العلاقة
                      </Button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
        {tab === 'log' && (
          <ol className="relative space-y-3 border-s border-ink-200 ps-5">
            {c.analysisLog.map((l, i) => (
              <li key={i} className="relative">
                <span className="absolute -start-[25px] top-1 flex size-3 items-center justify-center rounded-full bg-brand-600 ring-4 ring-white" />
                <div className="num text-[11.5px] text-ink-400">{formatDateTime(l.at)} · <History className="inline size-3" /> {l.stage}</div>
                <div className="text-[13px] leading-relaxed text-ink-800">{l.message}</div>
              </li>
            ))}
          </ol>
        )}
      </div>
    </Dialog>
  );
}

function Item({ k, children }: { k: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-[11.5px] text-ink-500">{k}</dt>
      <dd className="mt-1 text-ink-900">{children}</dd>
    </div>
  );
}

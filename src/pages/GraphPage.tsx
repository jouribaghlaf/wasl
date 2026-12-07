import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Background,
  BackgroundVariant,
  Controls,
  Handle,
  MarkerType,
  Position,
  ReactFlow,
  ReactFlowProvider,
  useReactFlow,
  type Edge,
  type Node,
  type NodeProps,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { Building2, Lightbulb, Maximize2, Radar, ShieldAlert, X } from 'lucide-react';
import type { CategoryId, Complaint, ComplaintRelationship, OperationalIssue } from '@/types/domain';
import { useAppState, useWasl } from '@/stores/useWaslStore';
import { reviewRelationship } from '@/services/domain';
import { can, CATEGORIES, PRIORITIES } from '@/config/taxonomy';
import { LOCATIONS } from '@/data/seed/locations';
import { PageHeader, Card } from '@/components/ui/Card';
import { Select } from '@/components/ui/Form';
import { Button } from '@/components/ui/Button';
import { Badge, EvidenceMeter } from '@/components/ui/Badge';
import { EmptyState } from '@/components/ui/States';
import { CategoryChip, CATEGORY_ICONS } from '@/components/domain/Category';
import { EvidenceList, FactorBars } from '@/components/domain/Evidence';
import { IssueStatusBadge, RecStatusBadge } from '@/components/domain/StatusBadges';
import { formatDateTime } from '@/utils/time';
import { cn } from '@/utils/cn';

/* ---------------- custom nodes ---------------- */
const hidden = { opacity: 0, width: 1, height: 1, border: 0, minWidth: 0, minHeight: 0 };
const Handles = () => (
  <>
    <Handle type="target" position={Position.Top} style={{ ...hidden, top: '50%', left: '50%' }} />
    <Handle type="source" position={Position.Top} style={{ ...hidden, top: '50%', left: '50%' }} />
  </>
);

type CData = { complaint: Complaint; candidate?: boolean; selected?: boolean };
function ComplaintNode({ data }: NodeProps<Node<CData>>) {
  const c = data.complaint;
  const meta = CATEGORIES[c.category];
  const Icon = CATEGORY_ICONS[c.category];
  return (
    <div dir="rtl" className={cn('w-[190px] rounded-xl border-2 bg-white px-3 py-2 shadow-md transition-shadow', data.candidate && 'border-dashed opacity-80', data.selected && 'ring-4 ring-brand-200')} style={{ borderColor: meta.color }}>
      <Handles />
      <div className="flex items-center gap-1.5">
        <span className="flex size-6 items-center justify-center rounded-md" style={{ background: `${meta.color}18`, color: meta.color }}><Icon className="size-3.5" /></span>
        <span className="text-[11px] font-semibold" style={{ color: meta.color }}>{meta.label}</span>
        <span className="num ms-auto text-[10px] text-ink-400">{c.id.slice(-4)}</span>
      </div>
      <div className="mt-1 line-clamp-2 text-[12px] leading-snug font-medium text-ink-900">{c.title}</div>
    </div>
  );
}
function IssueNode({ data }: NodeProps<Node<{ issue: OperationalIssue }>>) {
  const i = data.issue;
  return (
    <div dir="rtl" className="w-[250px] rounded-2xl bg-gradient-to-br from-brand-700 to-brand-950 p-4 text-white shadow-[0_12px_40px_-8px_rgba(58,29,99,0.55)] animate-pulse-ring">
      <Handles />
      <div className="flex items-center gap-1.5 text-[11px] text-brand-200"><Radar className="size-3.5" /> المشكلة التشغيلية المشتركة · <span className="num">{i.id}</span></div>
      <div className="mt-1.5 text-[14px] leading-snug font-bold">{i.title}</div>
      <div className="mt-2 flex items-center gap-2 text-[11px] text-brand-100">
        <span className="num">{i.complaintIds.length} شكاوى</span>·<span>{i.categories.length} تصنيفات</span>·<span>{PRIORITIES[i.priority].label}</span>
      </div>
    </div>
  );
}
function CauseNode({ data }: NodeProps<Node<{ text: string; status: string }>>) {
  return (
    <div dir="rtl" className="w-[280px] rounded-xl border-2 border-dashed border-warning-500 bg-warning-50 px-3.5 py-2.5 shadow-sm">
      <Handles />
      <div className="flex items-center gap-1.5 text-[11px] font-semibold text-warning-700"><ShieldAlert className="size-3.5" /> سبب محتمل {data.status === 'confirmed' ? '(مؤكد)' : '(يحتاج تحقق)'}</div>
      <div className="mt-1 text-[12px] leading-snug text-ink-900">{data.text}</div>
    </div>
  );
}
function ServiceNode({ data }: NodeProps<Node<{ category: CategoryId }>>) {
  const meta = CATEGORIES[data.category];
  return (
    <div dir="rtl" className="flex items-center gap-1.5 rounded-full border bg-white px-3 py-1.5 text-[11.5px] font-medium shadow-sm" style={{ borderColor: `${meta.color}55`, color: meta.color }}>
      <Handles />
      <Building2 className="size-3.5" /> {meta.service}
    </div>
  );
}
function RecNode({ data }: NodeProps<Node<{ title: string; status: string }>>) {
  return (
    <div dir="rtl" className={cn('w-[200px] rounded-xl border bg-white px-3 py-2 shadow-sm', data.status === 'approved' || data.status === 'in_progress' || data.status === 'completed' ? 'border-success-600/40' : 'border-ink-200')}>
      <Handles />
      <div className="flex items-center gap-1.5 text-[10.5px] font-semibold text-accent-700"><Lightbulb className="size-3.5" /> توصية</div>
      <div className="mt-0.5 line-clamp-2 text-[11.5px] leading-snug text-ink-800">{data.title}</div>
    </div>
  );
}
const nodeTypes = { complaint: ComplaintNode, issue: IssueNode, cause: CauseNode, service: ServiceNode, rec: RecNode };

/* ---------------- layout ---------------- */
type Toggles = { suggested: boolean; confirmed: boolean; rejected: boolean; candidates: boolean; causes: boolean; services: boolean; recs: boolean };
const DEFAULT_TOGGLES: Toggles = { suggested: true, confirmed: true, rejected: true, candidates: true, causes: true, services: true, recs: false };

const REL_STYLE = {
  confirmed: { stroke: '#4F2A84', strokeWidth: 2.5 },
  suggested: { stroke: '#9B7BCD', strokeWidth: 1.8, strokeDasharray: '6 4' },
  rejected: { stroke: '#C2302B', strokeWidth: 1.5, strokeDasharray: '2 4' },
  review: { stroke: '#D97706', strokeWidth: 1.5, strokeDasharray: '4 4' },
};

function build(issue: OperationalIssue, s: ReturnType<typeof useAppState>, t: Toggles, selected: string | null) {
  const byId = new Map(s.complaints.map((c) => [c.id, c]));
  const members = issue.complaintIds.map((id) => byId.get(id)!).filter(Boolean);
  const memberSet = new Set(issue.complaintIds);
  const nodes: Node[] = [];
  const edges: Edge[] = [];
  nodes.push({ id: 'issue', type: 'issue', position: { x: -125, y: -45 }, data: { issue } });

  const R = 245;
  members.forEach((c, i) => {
    const a = Math.PI / 2 + ((i + 0.5) / members.length) * (Math.PI * 1.55) + Math.PI * 0.22;
    nodes.push({ id: c.id, type: 'complaint', position: { x: Math.cos(a) * R * 1.3 - 95, y: Math.sin(a) * R - 30 }, data: { complaint: c, selected: selected === c.id } });
    edges.push({ id: `m-${c.id}`, source: c.id, target: 'issue', style: { stroke: '#d9d4e4', strokeWidth: 1.2 }, selectable: false });
  });

  const rels = s.relationships.filter((r) => memberSet.has(r.sourceId) && memberSet.has(r.targetId));
  for (const r of rels) {
    if (!t[r.status]) continue;
    edges.push({
      id: r.id,
      source: r.sourceId,
      target: r.targetId,
      type: 'default',
      style: REL_STYLE[r.status],
      data: { rel: r },
      label: r.status === 'rejected' ? 'مرفوضة' : undefined,
      labelStyle: { fontSize: 10, fill: '#a1241f' },
    });
  }

  if (t.candidates) {
    const cand = s.relationships
      .filter((r) => r.status !== 'rejected' && memberSet.has(r.sourceId) !== memberSet.has(r.targetId))
      .sort((a, b) => b.score - a.score);
    const seen = new Set<string>();
    let k = 0;
    for (const r of cand) {
      const other = memberSet.has(r.sourceId) ? r.targetId : r.sourceId;
      if (!seen.has(other) && seen.size < 4) {
        seen.add(other);
        const c = byId.get(other)!;
        nodes.push({ id: other, type: 'complaint', position: { x: 430, y: -220 + k++ * 105 }, data: { complaint: c, candidate: true, selected: selected === other } });
      }
      if (seen.has(other)) edges.push({ id: r.id, source: r.sourceId, target: r.targetId, style: REL_STYLE.review, data: { rel: r } });
    }
  }

  const primary = issue.hypotheses.find((h) => h.isPrimary);
  if (t.causes && primary) {
    nodes.push({ id: 'cause', type: 'cause', position: { x: -140, y: -360 }, data: { text: primary.statement, status: primary.status } });
    edges.push({ id: 'e-cause', source: 'cause', target: 'issue', animated: true, style: { stroke: '#F59E0B', strokeWidth: 2 }, markerEnd: { type: MarkerType.ArrowClosed, color: '#F59E0B' } });
  }
  if (t.services)
    issue.categories.forEach((cat, i) => {
      const id = `svc-${cat}`;
      nodes.push({ id, type: 'service', position: { x: -260 + i * (520 / Math.max(1, issue.categories.length - 1 || 1)) - 60, y: 330 }, data: { category: cat } });
      edges.push({ id: `e-${id}`, source: 'issue', target: id, style: { stroke: CATEGORIES[cat].color, strokeWidth: 1.2, opacity: 0.6 } });
    });
  if (t.recs)
    s.recommendations
      .filter((r) => r.issueId === issue.id)
      .forEach((r, i) => {
        nodes.push({ id: `rec-${r.id}`, type: 'rec', position: { x: -660, y: -230 + i * 100 }, data: { title: r.title, status: r.status } });
        edges.push({ id: `e-rec-${r.id}`, source: 'issue', target: `rec-${r.id}`, style: { stroke: '#00A19A', strokeWidth: 1.2, strokeDasharray: '3 3' }, markerEnd: { type: MarkerType.ArrowClosed, color: '#00A19A' } });
      });
  return { nodes, edges, rels };
}

function FitOnChange({ dep }: { dep: string }) {
  const { fitView } = useReactFlow();
  useEffect(() => {
    const t = setTimeout(() => fitView({ padding: 0.06, duration: 400 }), 60);
    return () => clearTimeout(t);
  }, [dep, fitView]);
  return null;
}

export function GraphPage() {
  return (
    <ReactFlowProvider>
      <GraphInner />
    </ReactFlowProvider>
  );
}

function GraphInner() {
  const s = useAppState();
  const apply = useWasl((w) => w.apply);
  const [params, setParams] = useSearchParams();
  const issues = [...s.issues].sort((a, b) => PRIORITIES[b.priority].rank - PRIORITIES[a.priority].rank || b.detectedAt.localeCompare(a.detectedAt));
  const issueId = params.get('issue') ?? issues.find((i) => i.status !== 'resolved')?.id ?? issues[0]?.id;
  const issue = s.issues.find((i) => i.id === issueId);
  const [toggles, setToggles] = useState<Toggles>(DEFAULT_TOGGLES);
  const [selected, setSelected] = useState<{ kind: 'node'; id: string } | { kind: 'edge'; rel: ComplaintRelationship } | null>(null);
  const { fitView } = useReactFlow();
  const graph = useMemo(() => (issue ? build(issue, s, toggles, selected?.kind === 'node' ? selected.id : null) : null), [issue, s, toggles, selected]);

  if (!issue || !graph) return <EmptyState title="لا توجد مشكلات لعرضها" />;
  const selComplaint = selected?.kind === 'node' ? s.complaints.find((c) => c.id === selected.id) : undefined;
  const selRels = selComplaint ? s.relationships.filter((r) => (r.sourceId === selComplaint.id || r.targetId === selComplaint.id)).sort((a, b) => b.score - a.score) : [];

  const toggleItems: { key: keyof Toggles; label: string; swatch: React.CSSProperties }[] = [
    { key: 'confirmed', label: 'علاقات مؤكدة', swatch: { borderTop: '3px solid #4F2A84' } },
    { key: 'suggested', label: 'علاقات مقترحة', swatch: { borderTop: '2px dashed #9B7BCD' } },
    { key: 'rejected', label: 'علاقات مرفوضة', swatch: { borderTop: '2px dotted #C2302B' } },
    { key: 'candidates', label: 'تحتاج مراجعة', swatch: { borderTop: '2px dashed #D97706' } },
    { key: 'causes', label: 'الأسباب المحتملة', swatch: { borderTop: '2px solid #F59E0B' } },
    { key: 'services', label: 'الخدمات المتأثرة', swatch: { borderTop: '2px solid #0891B2' } },
    { key: 'recs', label: 'التوصيات', swatch: { borderTop: '2px dashed #00A19A' } },
  ];

  return (
    <div className="space-y-4">
      <PageHeader
        title="خريطة العلاقات بين الشكاوى"
        description="كل شكوى عقدة مستقلة ملونة حسب تصنيفها، والمشكلة المشتركة في المركز. اضغط على أي عقدة أو علاقة لعرض الأدلة التي تبرر الارتباط."
        actions={
          <Select aria-label="اختيار المشكلة" value={issue.id} onChange={(e) => { setParams({ issue: e.target.value }); setSelected(null); }} className="w-[26rem] max-w-full">
            {issues.map((i) => <option key={i.id} value={i.id}>{i.id} — {i.title}</option>)}
          </Select>
        }
      />
      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="إظهار وإخفاء أنواع العلاقات">
        {toggleItems.map((ti) => (
          <button
            key={ti.key}
            aria-pressed={toggles[ti.key]}
            onClick={() => setToggles((t) => ({ ...t, [ti.key]: !t[ti.key] }))}
            className={cn('flex items-center gap-2 rounded-full border px-3 py-1.5 text-[12.5px] transition-colors', toggles[ti.key] ? 'border-brand-200 bg-white text-ink-800' : 'border-ink-200 bg-ink-100 text-ink-400 line-through')}
          >
            <span className="w-5" style={ti.swatch} />
            {ti.label}
          </button>
        ))}
        <Button size="sm" variant="ghost" icon={<Maximize2 className="size-3.5" />} onClick={() => fitView({ padding: 0.06, duration: 400 })}>ملاءمة العرض</Button>
      </div>
      <div className="grid gap-4 xl:grid-cols-[1fr_320px]">
        <Card className="relative h-[680px] overflow-hidden bg-grid" data-testid="relationship-graph">
          <div dir="ltr" className="h-full w-full">
            <ReactFlow
              nodes={graph.nodes}
              edges={graph.edges}
              nodeTypes={nodeTypes}
              fitView
              fitViewOptions={{ padding: 0.06 }}
              minZoom={0.2}
              maxZoom={2}
              nodesConnectable={false}
              onNodeClick={(_, n) => setSelected(n.type === 'complaint' ? { kind: 'node', id: n.id } : null)}
              onEdgeClick={(_, e) => e.data?.rel && setSelected({ kind: 'edge', rel: e.data.rel as ComplaintRelationship })}
              proOptions={{ hideAttribution: true }}
            >
              <Background variant={BackgroundVariant.Dots} gap={22} size={1} color="#e4dcf0" />
              <Controls showInteractive={false} position="bottom-right" />
              <FitOnChange dep={`${issue.id}-${Object.values(toggles).join()}`} />
            </ReactFlow>
          </div>
          <div className="pointer-events-none absolute top-3 right-3 flex flex-wrap gap-1.5" dir="rtl">
            {issue.categories.map((c) => <CategoryChip key={c} category={c} size="sm" />)}
          </div>
        </Card>

        <Card className="h-[680px] overflow-y-auto scroll-thin">
          {!selected && (
            <div className="p-5">
              <div className="flex items-center gap-2"><IssueStatusBadge s={issue.status} /><EvidenceMeter band={issue.band} /></div>
              <h3 className="mt-2 text-[16px] font-semibold text-ink-900">{issue.title}</h3>
              <p className="mt-2 text-[13px] leading-relaxed text-ink-600">{issue.hypotheses[0]?.statement}</p>
              <dl className="mt-4 space-y-2 text-[13px]">
                <div className="flex justify-between"><dt className="text-ink-500">الموقع</dt><dd>{LOCATIONS.find((l) => l.id === issue.locationId)?.name}</dd></div>
                <div className="flex justify-between"><dt className="text-ink-500">الشكاوى</dt><dd className="num">{issue.complaintIds.length}</dd></div>
                <div className="flex justify-between"><dt className="text-ink-500">العلاقات المحسوبة</dt><dd className="num">{graph.rels.length}</dd></div>
              </dl>
              <div className="mt-4 space-y-1.5">
                {s.recommendations.filter((r) => r.issueId === issue.id).map((r) => (
                  <div key={r.id} className="flex items-center gap-2 text-[12.5px]"><Lightbulb className="size-3.5 text-accent-600" /><span className="flex-1 truncate">{r.title}</span><RecStatusBadge s={r.status} /></div>
                ))}
              </div>
              <Link to={`/issues/${issue.id}`}><Button className="mt-5 w-full" variant="subtle">فتح تفاصيل المشكلة</Button></Link>
              <p className="mt-4 text-[12px] text-ink-400">تلميح: اضغط على عقدة شكوى أو على خط علاقة لعرض الأدلة.</p>
            </div>
          )}
          {selected?.kind === 'node' && selComplaint && (
            <div className="p-5" data-testid="graph-panel">
              <div className="flex items-start justify-between gap-2">
                <CategoryChip category={selComplaint.category} />
                <button aria-label="إغلاق" onClick={() => setSelected(null)} className="rounded p-1 text-ink-400 hover:bg-ink-100"><X className="size-4" /></button>
              </div>
              <h3 className="mt-2 text-[15px] font-semibold text-ink-900">{selComplaint.title}</h3>
              <p className="mt-1.5 text-[13px] leading-relaxed text-ink-600">{selComplaint.text}</p>
              <div className="num mt-2 text-[12px] text-ink-400">{selComplaint.id} · {formatDateTime(selComplaint.createdAt)} · {selComplaint.groupId ?? '—'}</div>
              <h4 className="mt-5 mb-2 text-[12.5px] font-semibold text-ink-600">لماذا ارتبطت؟</h4>
              <div className="space-y-3">
                {selRels.slice(0, 4).map((r) => {
                  const other = s.complaints.find((c) => c.id === (r.sourceId === selComplaint.id ? r.targetId : r.sourceId))!;
                  return (
                    <div key={r.id} className="rounded-xl border border-ink-200 p-3">
                      <div className="mb-2 flex items-center gap-2 text-[12.5px]"><span className="flex-1 truncate font-medium">↔ {other.title}</span><EvidenceMeter band={r.band} compact /></div>
                      <EvidenceList items={r.evidence.filter((e) => e.supports).slice(0, 4)} compact />
                    </div>
                  );
                })}
                {selRels.length === 0 && <p className="text-[12.5px] text-ink-400">لا توجد علاقات مسجلة</p>}
              </div>
            </div>
          )}
          {selected?.kind === 'edge' && (
            <div className="p-5" data-testid="graph-panel">
              <div className="flex items-start justify-between">
                <h3 className="text-[15px] font-semibold">أدلة العلاقة</h3>
                <button aria-label="إغلاق" onClick={() => setSelected(null)} className="rounded p-1 text-ink-400 hover:bg-ink-100"><X className="size-4" /></button>
              </div>
              <div className="num mt-1 text-[12px] text-ink-500">{selected.rel.sourceId} ↔ {selected.rel.targetId}</div>
              <div className="mt-2 flex items-center gap-2">
                <EvidenceMeter band={selected.rel.band} score={selected.rel.score} />
                <Badge tone={selected.rel.status === 'confirmed' ? 'success' : selected.rel.status === 'rejected' ? 'danger' : 'violet'}>{selected.rel.status === 'confirmed' ? 'مؤكدة' : selected.rel.status === 'rejected' ? 'مرفوضة' : 'مقترحة'}</Badge>
              </div>
              <div className="mt-4"><EvidenceList items={selected.rel.evidence} /></div>
              <div className="mt-4"><FactorBars factors={selected.rel.factors} /></div>
              {can(s.role, 'relationship.review') && (
                <div className="mt-4 flex flex-wrap gap-2">
                  <Button size="sm" variant="subtle" onClick={() => { apply((x) => reviewRelationship(x, selected.rel.id, 'confirmed'), 'تم تأكيد العلاقة'); setSelected(null); }}>تأكيد</Button>
                  <Button size="sm" variant="danger" onClick={() => { apply((x) => reviewRelationship(x, selected.rel.id, 'rejected'), 'تم رفض العلاقة'); setSelected(null); }}>رفض</Button>
                  <Button size="sm" variant="ghost" onClick={() => { apply((x) => reviewRelationship(x, selected.rel.id, 'suggested'), 'أعيدت العلاقة إلى مقترحة'); setSelected(null); }}>إعادة كمقترحة</Button>
                </div>
              )}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}

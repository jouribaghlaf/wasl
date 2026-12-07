import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { BookOpen, Lightbulb } from 'lucide-react';
import type { RecommendationStatus } from '@/types/domain';
import { useAppState } from '@/stores/useWaslStore';
import { PRIORITIES, REC_STATUSES } from '@/config/taxonomy';
import { KNOWLEDGE_BASE } from '@/data/knowledgeBase';
import { PageHeader, Card, CardHeader } from '@/components/ui/Card';
import { Select } from '@/components/ui/Form';
import { Tabs } from '@/components/ui/Tabs';
import { Badge } from '@/components/ui/Badge';
import { EmptyState, Notice } from '@/components/ui/States';
import { IssueStatusBadge } from '@/components/domain/StatusBadges';
import { RecommendationCard } from '@/features/recommendations/RecommendationCard';

export function RecommendationsPage() {
  const s = useAppState();
  const [params, setParams] = useSearchParams();
  const issueFilter = params.get('issue') ?? 'all';
  const [tab, setTab] = useState<'all' | RecommendationStatus>('all');
  const recs = useMemo(
    () =>
      s.recommendations
        .filter((r) => (issueFilter === 'all' || r.issueId === issueFilter) && (tab === 'all' || r.status === tab))
        .sort((a, b) => PRIORITIES[b.priority].rank - PRIORITIES[a.priority].rank),
    [s.recommendations, issueFilter, tab],
  );
  const grouped = useMemo(() => {
    const m = new Map<string, typeof recs>();
    for (const r of recs) m.set(r.issueId, [...(m.get(r.issueId) ?? []), r]);
    return [...m.entries()].sort((a, b) => b[0].localeCompare(a[0]));
  }, [recs]);
  const base = s.recommendations.filter((r) => issueFilter === 'all' || r.issueId === issueFilter);

  return (
    <div className="space-y-5">
      <PageHeader
        title="التوصيات الذكية"
        description="توصيات مولدة بالاسترجاع من قاعدة معرفة تجريبية (RAG) ومرتبطة بسياق كل مشكلة. القرار والتنفيذ بشريان، وجميع الإجراءات محاكاة."
        actions={
          <Select aria-label="تصفية حسب المشكلة" className="w-[26rem] max-w-full" value={issueFilter} onChange={(e) => setParams(e.target.value === 'all' ? {} : { issue: e.target.value })}>
            <option value="all">كل المشكلات</option>
            {s.issues.map((i) => <option key={i.id} value={i.id}>{i.id} — {i.title}</option>)}
          </Select>
        }
      />
      <Tabs
        value={tab}
        onChange={setTab}
        items={[{ value: 'all' as const, label: 'الكل', count: base.length }, ...(Object.keys(REC_STATUSES) as RecommendationStatus[]).map((k) => ({ value: k, label: REC_STATUSES[k].label, count: base.filter((r) => r.status === k).length }))]}
      />
      <div className="grid gap-5 xl:grid-cols-[1fr_340px]">
        <div className="space-y-6" data-spotlight="recommendations">
          {grouped.length === 0 && <EmptyState title="لا توجد توصيات بهذه الحالة" icon={<Lightbulb className="size-6" />} />}
          {grouped.map(([issueId, list]) => {
            const issue = s.issues.find((i) => i.id === issueId)!;
            return (
              <section key={issueId} className="space-y-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  <Link to={`/issues/${issueId}`} className="text-[15px] font-semibold text-ink-900 hover:text-brand-700"><span className="num text-brand-700">{issueId}</span> — {issue.title}</Link>
                  <IssueStatusBadge s={issue.status} />
                </div>
                {list.map((r, i) => <RecommendationCard key={r.id} rec={r} index={i} defaultOpen={issueFilter !== 'all' && i === 0} />)}
              </section>
            );
          })}
        </div>
        <Card className="h-fit">
          <CardHeader title="قاعدة المعرفة التجريبية" subtitle="إجراءات وحالات سابقة افتراضية" icon={<BookOpen className="size-4" />} />
          <ul className="divide-y divide-ink-100">
            {KNOWLEDGE_BASE.map((k) => (
              <li key={k.id} className="px-5 py-3">
                <div className="flex items-center gap-2"><span className="num text-[11px] text-ink-400">{k.id}</span><Badge tone={k.kind === 'procedure' ? 'violet' : 'teal'}>{k.kind === 'procedure' ? 'إجراء' : 'حالة سابقة'}</Badge></div>
                <div className="mt-1 text-[13px] font-medium text-ink-800">{k.title}</div>
                <div className="mt-0.5 text-[12px] leading-relaxed text-ink-500">{k.summary}</div>
              </li>
            ))}
          </ul>
          <div className="p-4"><Notice tone="warning">لا تمثل هذه الإجراءات إجراءات رسمية معتمدة من وزارة الحج والعمرة.</Notice></div>
        </Card>
      </div>
    </div>
  );
}

import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Clock, Lightbulb, MapPin, MessagesSquare, Search } from 'lucide-react';
import type { IssueStatus } from '@/types/domain';
import { useAppState } from '@/stores/useWaslStore';
import { ISSUE_STATUSES, PRIORITIES } from '@/config/taxonomy';
import { LOCATIONS } from '@/data/seed/locations';
import { PageHeader } from '@/components/ui/Card';
import { Input } from '@/components/ui/Form';
import { Tabs } from '@/components/ui/Tabs';
import { EvidenceMeter } from '@/components/ui/Badge';
import { EmptyState } from '@/components/ui/States';
import { CategoryChip } from '@/components/domain/Category';
import { IssueStatusBadge, PriorityBadge } from '@/components/domain/StatusBadges';
import { normalizeArabic } from '@/engine/normalize';
import { formatDateTime, formatTime } from '@/utils/time';
import { cn } from '@/utils/cn';

export function IssuesPage() {
  const s = useAppState();
  const [tab, setTab] = useState<'all' | 'open' | IssueStatus>('open');
  const [q, setQ] = useState('');
  const list = useMemo(() => {
    const n = normalizeArabic(q);
    return s.issues
      .filter((i) => (tab === 'all' ? true : tab === 'open' ? i.status !== 'resolved' : i.status === tab))
      .filter((i) => !n || normalizeArabic(`${i.id} ${i.title} ${i.description}`).includes(n))
      .sort((a, b) => PRIORITIES[b.priority].rank - PRIORITIES[a.priority].rank || b.detectedAt.localeCompare(a.detectedAt));
  }, [s.issues, tab, q]);
  const count = (st: IssueStatus) => s.issues.filter((i) => i.status === st).length;

  return (
    <div className="space-y-5">
      <PageHeader
        title="المشكلات التشغيلية المكتشفة"
        description="كل مشكلة تجمع شكاوى مختلفة الصياغة والتصنيف يربطها سبب تشغيلي مشترك محتمل. الأسباب المعروضة فرضيات تحتاج تحققًا وليست حقائق مؤكدة."
      />
      <div className="flex flex-wrap items-end justify-between gap-3">
        <Tabs
          value={tab}
          onChange={setTab}
          items={[
            { value: 'open', label: 'المفتوحة', count: s.issues.filter((i) => i.status !== 'resolved').length },
            { value: 'all', label: 'الكل', count: s.issues.length },
            ...(Object.keys(ISSUE_STATUSES) as IssueStatus[]).map((st) => ({ value: st, label: ISSUE_STATUSES[st].label, count: count(st) })),
          ]}
        />
        <div className="relative w-72">
          <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-ink-400" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="بحث في المشكلات" className="ps-9" aria-label="بحث في المشكلات" />
        </div>
      </div>
      {list.length === 0 ? (
        <EmptyState title="لا توجد مشكلات في هذا التصنيف" />
      ) : (
        <div className="grid gap-4 lg:grid-cols-2" data-testid="issues-grid">
          {list.map((i) => {
            const recs = s.recommendations.filter((r) => r.issueId === i.id);
            const primary = i.hypotheses.find((h) => h.isPrimary);
            return (
              <Link
                key={i.id}
                to={`/issues/${i.id}`}
                className={cn(
                  'card group flex flex-col p-5 transition-all hover:-translate-y-0.5 hover:border-brand-300 hover:shadow-lg animate-rise',
                  i.priority === 'critical' && 'border-t-4 border-t-danger-600',
                  i.priority === 'high' && 'border-t-4 border-t-warning-500',
                )}
              >
                <div className="flex items-center gap-2">
                  <span className="num text-[12px] font-medium text-ink-400">{i.id}</span>
                  <PriorityBadge p={i.priority} />
                  <IssueStatusBadge s={i.status} />
                  <span className="ms-auto"><EvidenceMeter band={i.band} score={i.evidenceScore} /></span>
                </div>
                <h3 className="mt-3 text-[17px] leading-snug font-semibold text-ink-900 group-hover:text-brand-800">{i.title}</h3>
                <p className="mt-2 line-clamp-2 text-[13px] leading-relaxed text-ink-600">
                  <span className="font-medium text-ink-800">السبب المشترك المحتمل: </span>
                  {primary?.statement}
                </p>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {i.categories.map((c) => (
                    <CategoryChip key={c} category={c} size="sm" />
                  ))}
                </div>
                <div className="mt-4 grid grid-cols-2 gap-x-4 gap-y-2 border-t border-ink-100 pt-3 text-[12.5px] text-ink-600 sm:grid-cols-4">
                  <span className="flex items-center gap-1.5"><MessagesSquare className="size-3.5 text-ink-400" /> <b className="num text-ink-900">{i.complaintIds.length}</b> شكاوى</span>
                  <span className="flex items-center gap-1.5 truncate"><MapPin className="size-3.5 shrink-0 text-ink-400" /> <span className="truncate">{LOCATIONS.find((l) => l.id === i.locationId)?.name}</span></span>
                  <span className="num flex items-center gap-1.5" title={`${formatDateTime(i.windowStart)} — ${formatDateTime(i.windowEnd)}`}>
                    <Clock className="size-3.5 text-ink-400" /> {formatTime(i.windowStart)}–{formatTime(i.windowEnd)}
                  </span>
                  <span className="flex items-center gap-1.5"><Lightbulb className="size-3.5 text-ink-400" /> <b className="num text-ink-900">{recs.length}</b> توصيات</span>
                </div>
                <div className="mt-2 text-[12px] text-ink-500">الجهة المسؤولة: {i.assignedTo ?? i.responsibleAgency}</div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}

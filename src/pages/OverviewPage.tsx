import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { AlertOctagon, ArrowLeft, CheckCircle2, Clock, GitMerge, Lightbulb, MessagesSquare, Radar, Timer, Unlink, Wrench } from 'lucide-react';
import { useAppState } from '@/stores/useWaslStore';
import { useUi } from '@/stores/useUiStore';
import { chartData, computeKpis, DEFAULT_FILTERS, filterIssues, type Filters } from '@/services/metrics';
import { PageHeader, Card, CardHeader } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { EvidenceMeter } from '@/components/ui/Badge';
import { EmptyState } from '@/components/ui/States';
import { KpiCard } from '@/components/domain/KpiCard';
import { FilterBar } from '@/components/domain/FilterBar';
import { AXIS, ChartCard, ChartTooltip, GRID, LegendItem } from '@/components/domain/Charts';
import { CategoryChip } from '@/components/domain/Category';
import { IssueStatusBadge, PriorityBadge } from '@/components/domain/StatusBadges';
import { PRIORITIES } from '@/config/taxonomy';
import { LOCATIONS } from '@/data/seed/locations';
import { appConfig } from '@/config/app.config';
import { formatDateTime, formatDuration } from '@/utils/time';
import { cn } from '@/utils/cn';

const PRIORITY_COLORS = { critical: '#C2302B', high: '#D97706', medium: '#7650B3', low: '#A8A2B8' };

export function OverviewPage() {
  const s = useAppState();
  const openIntake = useUi((u) => u.openIntake);
  const navigate = useNavigate();
  const [filters, setFilters] = useState<Filters>(DEFAULT_FILTERS);
  const k = useMemo(() => computeKpis(s, filters), [s, filters]);
  const d = useMemo(() => chartData(s, filters), [s, filters]);
  const issues = useMemo(() => filterIssues(s, filters).sort((a, b) => b.detectedAt.localeCompare(a.detectedAt)), [s, filters]);
  const alerts = issues.filter((i) => i.status !== 'resolved' && i.status !== 'monitoring' && PRIORITIES[i.priority].rank >= 3);
  const linkedPct = k.totalComplaints ? Math.round((k.linkedComplaints / k.totalComplaints) * 100) : 0;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={appConfig.slogan}
        title="نظرة عامة تشغيلية"
        description="مؤشرات محسوبة لحظيًا من بيانات الشكاوى والمشكلات المكتشفة في النموذج الأولي. جميع البيانات افتراضية."
        actions={
          <Button variant="primary" icon={<MessagesSquare className="size-4" />} onClick={() => openIntake()} data-testid="open-intake">
            محاكاة ورود شكوى جديدة من CRM
          </Button>
        }
      />
      <FilterBar value={filters} onChange={setFilters} />

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
        <KpiCard label="إجمالي الشكاوى" value={k.totalComplaints} icon={<MessagesSquare className="size-4" />} hint={`${k.pendingAnalysis} بانتظار التحليل`} onClick={() => navigate('/complaints')} />
        <KpiCard label="شكاوى مرتبطة بمشكلات مشتركة" value={k.linkedComplaints} tone="brand" icon={<GitMerge className="size-4" />} hint={`${linkedPct}% من الإجمالي`} />
        <KpiCard label="شكاوى غير مرتبطة" value={k.unlinkedComplaints} tone="neutral" icon={<Unlink className="size-4" />} hint={`${k.needsReview} تحتاج مراجعة بشرية`} />
        <KpiCard label="المشكلات التشغيلية المكتشفة" value={k.issuesDetected} tone="teal" icon={<Radar className="size-4" />} onClick={() => navigate('/issues')} />
        <KpiCard label="مشكلات ذات أولوية عالية" value={k.highPriorityIssues} tone="danger" icon={<AlertOctagon className="size-4" />} hint="حرجة أو عالية وغير مغلقة" />
        <KpiCard label="مشكلات قيد المعالجة" value={k.inProgressIssues} tone="warning" icon={<Wrench className="size-4" />} />
        <KpiCard label="مشكلات تمت معالجتها" value={k.resolvedIssues} tone="success" icon={<CheckCircle2 className="size-4" />} />
        <KpiCard label="متوسط زمن اكتشاف المشكلة" value={Number.isFinite(k.mttdMinutes) ? formatDuration(k.mttdMinutes) : '—'} tone="brand" icon={<Timer className="size-4" />} hint="من أول شكوى حتى الاكتشاف" />
        <KpiCard label="توصيات بانتظار الاعتماد" value={k.pendingRecommendations} tone="warning" icon={<Lightbulb className="size-4" />} onClick={() => navigate('/recommendations')} />
        <Card className="flex flex-col justify-center bg-gradient-to-br from-brand-800 to-brand-950 p-4 text-white">
          <div className="text-[12px] text-brand-200">الفكرة في رقم</div>
          <div className="mt-1 text-[14px] leading-relaxed">
            <span className="num text-[22px] font-bold">{k.linkedComplaints}</span> شكوى تُعالج عبر <span className="num text-[22px] font-bold">{k.issuesDetected}</span> مشكلة مشتركة بدلًا من معالجتها منفردة
          </div>
        </Card>
      </div>

      <div className="grid gap-5 xl:grid-cols-3">
        <ChartCard
          className="xl:col-span-2"
          title="تطور عدد الشكاوى بمرور الوقت"
          subtitle={filters.period === '24h' ? 'تجميع بالساعة' : 'تجميع يومي'}
          legend={
            <>
              <LegendItem color="#4F2A84" label="مرتبطة بمشكلات مشتركة" />
              <LegendItem color="#C0A9E2" label="مستقلة أو قيد المراجعة" />
            </>
          }
        >
          {d.complaintsOverTime.length ? (
            <ResponsiveContainer width="100%" height={260}>
              <AreaChart data={d.complaintsOverTime} margin={{ top: 8, right: 8, left: 8, bottom: 0 }}>
                <CartesianGrid {...GRID} vertical={false} />
                <XAxis dataKey="label" tick={AXIS} tickLine={false} axisLine={{ stroke: '#e4e1ec' }} reversed />
                <YAxis tick={AXIS} tickLine={false} axisLine={false} orientation="right" allowDecimals={false} width={28} />
                <Tooltip content={<ChartTooltip />} />
                <Area type="monotone" dataKey="standalone" stackId="a" name="مستقلة أو قيد المراجعة" stroke="#9B7BCD" strokeWidth={2} fill="#C0A9E2" fillOpacity={0.45} />
                <Area type="monotone" dataKey="linked" stackId="a" name="مرتبطة بمشكلات مشتركة" stroke="#4F2A84" strokeWidth={2} fill="#4F2A84" fillOpacity={0.75} />
              </AreaChart>
            </ResponsiveContainer>
          ) : (
            <EmptyState title="لا توجد شكاوى ضمن عوامل التصفية" />
          )}
        </ChartCard>

        <ChartCard title="الشكاوى المستقلة مقابل المرتبطة" subtitle="حالة التحليل لكل شكوى">
          <ResponsiveContainer width="100%" height={200}>
            <PieChart>
              <Pie data={d.linkedVsStandalone} dataKey="value" nameKey="name" innerRadius={58} outerRadius={86} paddingAngle={2} stroke="#fff" strokeWidth={2}>
                {d.linkedVsStandalone.map((e) => (
                  <Cell key={e.name} fill={e.color} />
                ))}
              </Pie>
              <Tooltip content={<ChartTooltip />} />
            </PieChart>
          </ResponsiveContainer>
          <div dir="rtl" className="grid grid-cols-2 gap-x-3 gap-y-1.5 px-2">
            {d.linkedVsStandalone.map((e) => (
              <div key={e.name} className="flex items-center gap-1.5 text-[12px] text-ink-600">
                <span className="size-2.5 rounded-sm" style={{ background: e.color }} />
                {e.name}
                <span className="num ms-auto font-semibold text-ink-900">{e.value}</span>
              </div>
            ))}
          </div>
        </ChartCard>
      </div>

      <div className="grid gap-5 lg:grid-cols-2 xl:grid-cols-3">
        <ChartCard title="توزيع الشكاوى حسب التصنيف">
          <ResponsiveContainer width="100%" height={250}>
            <BarChart data={d.byCategory} layout="vertical" margin={{ top: 0, right: 8, left: 8, bottom: 0 }} barCategoryGap={6}>
              <CartesianGrid {...GRID} horizontal={false} />
              <XAxis type="number" tick={AXIS} tickLine={false} axisLine={false} reversed allowDecimals={false} />
              <YAxis type="category" dataKey="name" tick={{ ...AXIS, fill: '#463f58' }} tickLine={false} axisLine={false} orientation="right" width={92} />
              <Tooltip content={<ChartTooltip />} cursor={{ fill: '#f6f2fb' }} />
              <Bar dataKey="value" name="الشكاوى" radius={[4, 0, 0, 4]}>
                {d.byCategory.map((e) => (
                  <Cell key={e.id} fill={e.color} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="توزيع المشكلات حسب الأولوية">
          <ResponsiveContainer width="100%" height={250}>
            <BarChart data={d.issuesByPriority} margin={{ top: 8, right: 8, left: 8, bottom: 0 }}>
              <CartesianGrid {...GRID} vertical={false} />
              <XAxis dataKey="name" tick={{ ...AXIS, fill: '#463f58' }} tickLine={false} axisLine={{ stroke: '#e4e1ec' }} reversed />
              <YAxis tick={AXIS} tickLine={false} axisLine={false} orientation="right" allowDecimals={false} width={24} />
              <Tooltip content={<ChartTooltip />} cursor={{ fill: '#f6f2fb' }} />
              <Bar dataKey="value" name="المشكلات" radius={[4, 4, 0, 0]} maxBarSize={44}>
                {d.issuesByPriority.map((e) => (
                  <Cell key={e.id} fill={PRIORITY_COLORS[e.id]} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="أكثر الخدمات تأثرًا بالمشكلات" subtitle="عدد المشكلات المشتركة التي تمس كل خدمة">
          <ResponsiveContainer width="100%" height={250}>
            <BarChart data={d.topServices} layout="vertical" margin={{ top: 0, right: 8, left: 8, bottom: 0 }}>
              <CartesianGrid {...GRID} horizontal={false} />
              <XAxis type="number" tick={AXIS} tickLine={false} axisLine={false} reversed allowDecimals={false} />
              <YAxis type="category" dataKey="service" tick={{ ...AXIS, fill: '#463f58' }} tickLine={false} axisLine={false} orientation="right" width={92} />
              <Tooltip content={<ChartTooltip />} cursor={{ fill: '#f6f2fb' }} />
              <Bar dataKey="issues" name="مشكلات" fill="#6B3FB0" radius={[4, 0, 0, 4]} maxBarSize={18} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>
      </div>

      <div className="grid gap-5 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader
            title="أحدث المشكلات التشغيلية"
            subtitle="مكتشفة آليًا من شكاوى متعددة"
            actions={
              <Link to="/issues" className="flex items-center gap-1 text-[13px] font-medium text-brand-700 hover:underline">
                عرض الكل <ArrowLeft className="size-3.5" />
              </Link>
            }
          />
          <ul className="divide-y divide-ink-100">
            {issues.slice(0, 5).map((i) => (
              <li key={i.id}>
                <Link to={`/issues/${i.id}`} className="flex flex-wrap items-center gap-3 px-5 py-3.5 hover:bg-ink-50">
                  <span className="num w-16 text-[12px] text-ink-400">{i.id}</span>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[14px] font-medium text-ink-900">{i.title}</div>
                    <div className="mt-1 flex flex-wrap gap-1">
                      {i.categories.map((c) => (
                        <CategoryChip key={c} category={c} size="sm" />
                      ))}
                    </div>
                  </div>
                  <span className="num text-[12px] text-ink-500">{i.complaintIds.length} شكاوى</span>
                  <PriorityBadge p={i.priority} />
                  <IssueStatusBadge s={i.status} />
                </Link>
              </li>
            ))}
            {issues.length === 0 && <EmptyState title="لا توجد مشكلات ضمن عوامل التصفية" />}
          </ul>
        </Card>

        <Card>
          <CardHeader title="مركز التنبيهات الذكي" subtitle="مشكلات تحتاج إلى تدخل" icon={<AlertOctagon className="size-4" />} />
          <div className="space-y-2.5 p-4" data-testid="smart-alerts">
            {alerts.length === 0 && <EmptyState title="لا توجد مشكلات عالية الأولوية مفتوحة" />}
            {alerts.map((i) => (
              <Link key={i.id} to={`/issues/${i.id}`} className={cn('block rounded-xl border p-3 transition-colors hover:bg-ink-50', i.priority === 'critical' ? 'border-danger-600/25 bg-danger-50/40' : 'border-warning-500/25 bg-warning-50/40')}>
                <div className="flex items-center justify-between gap-2">
                  <PriorityBadge p={i.priority} />
                  <span className="num text-[11px] text-ink-400">{formatDateTime(i.detectedAt)}</span>
                </div>
                <div className="mt-1.5 text-[13.5px] font-medium leading-snug text-ink-900">{i.title}</div>
                <div className="mt-1.5 flex items-center justify-between">
                  <span className="text-[12px] text-ink-500">{LOCATIONS.find((l) => l.id === i.locationId)?.name}</span>
                  <EvidenceMeter band={i.band} compact />
                </div>
              </Link>
            ))}
          </div>
        </Card>
      </div>

      <ChartCard title="تغير عدد المشكلات المكتشفة خلال الفترة" subtitle="عدد المشكلات المشتركة المكتشفة في كل فترة">
        {d.issuesOverTime.length ? (
          <ResponsiveContainer width="100%" height={200}>
            <LineChart data={d.issuesOverTime} margin={{ top: 12, right: 8, left: 8, bottom: 0 }}>
              <CartesianGrid {...GRID} vertical={false} />
              <XAxis dataKey="label" tick={AXIS} tickLine={false} axisLine={{ stroke: '#e4e1ec' }} reversed />
              <YAxis tick={AXIS} tickLine={false} axisLine={false} orientation="right" allowDecimals={false} width={24} />
              <Tooltip content={<ChartTooltip />} />
              <Line type="monotone" dataKey="issues" name="مشكلات مكتشفة" stroke="#00A19A" strokeWidth={2} dot={{ r: 4, fill: '#00A19A', stroke: '#fff', strokeWidth: 2 }} />
            </LineChart>
          </ResponsiveContainer>
        ) : (
          <EmptyState title="لا توجد بيانات" icon={<Clock className="size-6" />} />
        )}
      </ChartCard>
    </div>
  );
}

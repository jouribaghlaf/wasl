import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Info, MapPin } from 'lucide-react';
import { useAppState } from '@/stores/useWaslStore';
import { DEFAULT_FILTERS, filterComplaints, filterIssues, type Filters } from '@/services/metrics';
import { LOCATIONS, AREA_LABELS } from '@/data/seed/locations';
import { PRIORITIES } from '@/config/taxonomy';
import { PageHeader, Card, CardHeader } from '@/components/ui/Card';
import { FilterBar } from '@/components/domain/FilterBar';
import { CategoryChip } from '@/components/domain/Category';
import { IssueStatusBadge, PriorityBadge } from '@/components/domain/StatusBadges';
import { EmptyState, Notice } from '@/components/ui/States';
import { formatDateTime } from '@/utils/time';
import type { Priority } from '@/types/domain';

/**
 * Offline operational schematic (no external map tiles). Sites are placed on a
 * fixed, readable layout grouped by area — west (Makkah) to east (Arafat) — and
 * do not represent real distances or an official map.
 */
const W = 1000;
const H = 520;
const POS: Record<string, { x: number; y: number }> = {
  'haram-ajyad': { x: 100, y: 190 },
  kudai: { x: 110, y: 380 },
  'aziziyah-17': { x: 235, y: 240 },
  'aziziyah-23': { x: 245, y: 390 },
  jamarat: { x: 400, y: 170 },
  'mina-c34': { x: 455, y: 330 },
  'mina-a112': { x: 545, y: 225 },
  'mina-a118': { x: 560, y: 400 },
  'mina-bus-north': { x: 615, y: 120 },
  'muz-n1': { x: 720, y: 200 },
  'muz-n2': { x: 785, y: 300 },
  'muz-s': { x: 725, y: 410 },
  'arafat-07': { x: 890, y: 215 },
  'arafat-15': { x: 905, y: 375 },
};
const AREAS = [
  { label: AREA_LABELS.makkah, x: 40, w: 290 },
  { label: AREA_LABELS.mina, x: 350, w: 320 },
  { label: AREA_LABELS.muzdalifah, x: 680, w: 150 },
  { label: AREA_LABELS.arafat, x: 840, w: 130 },
];
const ROADS: string[][] = [
  ['kudai', 'haram-ajyad', 'aziziyah-17', 'jamarat', 'mina-a112', 'muz-n1', 'arafat-07'],
  ['aziziyah-23', 'mina-c34', 'mina-a118', 'muz-s', 'arafat-15'],
  ['mina-bus-north', 'mina-a112', 'muz-n2', 'arafat-15'],
];
const shortName = (name: string) => name.split(' — ').pop() ?? name;
const PCOLOR: Record<Priority, string> = { critical: '#C2302B', high: '#D97706', medium: '#7650B3', low: '#A8A2B8' };

export function MapPage() {
  const s = useAppState();
  const [filters, setFilters] = useState<Filters>(DEFAULT_FILTERS);
  const [sel, setSel] = useState<string | null>('mina-a112');
  const complaints = useMemo(() => filterComplaints(s, filters), [s, filters]);
  const issues = useMemo(() => filterIssues(s, filters), [s, filters]);
  const sites = LOCATIONS.map((l) => {
    const cs = complaints.filter((c) => c.locationId === l.id);
    const is = issues.filter((i) => i.locationId === l.id || i.complaintIds.some((id) => cs.some((c) => c.id === id)));
    const top = is.filter((i) => i.status !== 'resolved').sort((a, b) => PRIORITIES[b.priority].rank - PRIORITIES[a.priority].rank)[0];
    return { l, cs, is, top, ...(POS[l.id] ?? { x: W / 2, y: H / 2 }) };
  });
  const selected = sites.find((x) => x.l.id === sel);

  return (
    <div className="space-y-4">
      <PageHeader title="الخريطة التشغيلية" description="مواقع تجمعات الشكاوى والمشكلات المكتشفة في مكة المكرمة والمشاعر المقدسة." />
      <FilterBar value={filters} onChange={setFilters} />
      <Notice icon={<Info className="mt-0.5 size-4 shrink-0" />}>مخطط تشغيلي تجريبي يعمل دون اتصال بخدمات الخرائط الخارجية. ترتيب المواقع توضيحي (من مكة غربًا إلى عرفات شرقًا) ولا يمثل المسافات الفعلية، وأرقام المخيمات افتراضية، وليس خريطة رسمية.</Notice>
      <div className="grid gap-4 xl:grid-cols-[1fr_380px]">
        <Card className="overflow-hidden">
          <div className="relative bg-[#f8f6fc]" dir="ltr">
            <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label="مخطط مواقع الشكاوى" data-testid="ops-map">
              <defs>
                <pattern id="mgrid" width="40" height="40" patternUnits="userSpaceOnUse"><path d="M40 0H0V40" fill="none" stroke="#ece6f5" strokeWidth="1" /></pattern>
              </defs>
              <rect width={W} height={H} fill="url(#mgrid)" />
              {AREAS.map((a) => (
                <g key={a.label}>
                  <rect x={a.x} y={50} width={a.w} height={H - 80} rx={28} fill="#f1ecf9" stroke="#dccff0" strokeWidth="1.5" />
                  <text x={a.x + a.w / 2} y={80} textAnchor="middle" fontSize="20" fontWeight="700" fill="#5b3a94" fontFamily="IBM Plex Sans Arabic">{a.label}</text>
                </g>
              ))}
              {ROADS.map((r, i) => (
                <polyline key={i} points={r.map((id) => `${POS[id].x},${POS[id].y}`).join(' ')} fill="none" stroke="#d9d1e8" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" strokeDasharray={i ? '2 10' : undefined} />
              ))}
              {sites.map(({ l, cs, top, x, y }) => {
                const r = 9 + Math.sqrt(cs.length) * 4.5;
                const color = top ? PCOLOR[top.priority] : '#A8A2B8';
                const isSel = sel === l.id;
                return (
                  <g key={l.id} transform={`translate(${x},${y})`} className="cursor-pointer" onClick={() => setSel(l.id)} role="button" aria-label={`${l.name}: ${cs.length} شكاوى`} tabIndex={0} onKeyDown={(e) => e.key === 'Enter' && setSel(l.id)}>
                    {top && top.priority === 'critical' && <circle r={r + 6} fill={color} opacity="0.15"><animate attributeName="r" values={`${r + 2};${r + 14};${r + 2}`} dur="2.4s" repeatCount="indefinite" /></circle>}
                    <circle r={r} fill={color} fillOpacity={cs.length ? 0.85 : 0.25} stroke="#fff" strokeWidth={isSel ? 4 : 2} />
                    {isSel && <circle r={r + 5} fill="none" stroke="#3a1d63" strokeWidth="2" />}
                    <text textAnchor="middle" dy="5" fontSize="14" fontWeight="700" fill="#fff" fontFamily="IBM Plex Sans Arabic">{cs.length || ''}</text>
                    <text textAnchor="middle" y={r + 20} fontSize="15" fontWeight={isSel ? 700 : 500} fill="#3d3650" fontFamily="IBM Plex Sans Arabic" paintOrder="stroke" stroke="#f1ecf9" strokeWidth="4">{shortName(l.name)}</text>
                  </g>
                );
              })}
            </svg>
            <div className="flex flex-wrap items-center gap-x-6 gap-y-1 border-t border-ink-200 bg-white px-4 py-2.5 text-[11.5px]" dir="rtl">
              <div className="font-semibold text-ink-700">أولوية أعلى مشكلة مفتوحة</div>
              <div className="flex flex-wrap gap-3">
                {(Object.keys(PCOLOR) as Priority[]).map((p) => <span key={p} className="flex items-center gap-1 text-ink-600"><span className="size-2.5 rounded-full" style={{ background: PCOLOR[p] }} />{PRIORITIES[p].label}</span>)}
              </div>
              <div className="text-ink-400">حجم الدائرة = عدد الشكاوى</div>
            </div>
          </div>
        </Card>
        <Card className="max-h-[720px] overflow-y-auto scroll-thin">
          {selected ? (
            <>
              <CardHeader title={selected.l.name} subtitle={`${AREA_LABELS[selected.l.area]} · ${selected.cs.length} شكاوى ضمن عوامل التصفية`} icon={<MapPin className="size-4" />} />
              <div className="space-y-4 p-5" data-testid="map-panel">
                <div>
                  <div className="mb-2 text-[12.5px] font-semibold text-ink-600">المشكلات المرتبطة بالموقع</div>
                  {selected.is.length === 0 && <p className="text-[12.5px] text-ink-400">لا توجد مشكلات مشتركة</p>}
                  <div className="space-y-2">
                    {selected.is.map((i) => (
                      <Link key={i.id} to={`/issues/${i.id}`} className="block rounded-xl border border-ink-200 p-3 hover:bg-ink-50">
                        <div className="flex flex-wrap items-center gap-1.5"><PriorityBadge p={i.priority} /><IssueStatusBadge s={i.status} /></div>
                        <div className="mt-1.5 text-[13px] font-medium text-ink-900">{i.title}</div>
                        <div className="mt-1.5 flex flex-wrap gap-1">{i.categories.map((c) => <CategoryChip key={c} category={c} size="sm" />)}</div>
                      </Link>
                    ))}
                  </div>
                </div>
                <div>
                  <div className="mb-2 text-[12.5px] font-semibold text-ink-600">أحدث الشكاوى</div>
                  <ul className="space-y-1.5">
                    {selected.cs.slice(-8).reverse().map((c) => (
                      <li key={c.id}><Link to={`/complaints?open=${c.id}`} className="flex items-center gap-2 text-[12.5px] hover:text-brand-700"><CategoryChip category={c.category} size="sm" /><span className="flex-1 truncate">{c.title}</span><span className="num text-[11px] text-ink-400">{formatDateTime(c.createdAt)}</span></Link></li>
                    ))}
                  </ul>
                </div>
              </div>
            </>
          ) : (
            <EmptyState title="اختر موقعًا من المخطط" />
          )}
        </Card>
      </div>
    </div>
  );
}

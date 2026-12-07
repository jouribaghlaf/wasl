import { Bar, BarChart, CartesianGrid, Cell, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { ImpactRecord, OperationalIssue } from '@/types/domain';
import { AXIS, ChartTooltip, GRID, LegendItem } from '@/components/domain/Charts';
import { formatDateTime, formatTime, riyadhHourKey } from '@/utils/time';

/** Hourly linked complaints before/after the intervention. Projected hours are hatched and labelled «محاكاة». */
export function ImpactChart({ issue, impact, height = 240 }: { issue: OperationalIssue; impact: ImpactRecord; height?: number }) {
  const interventionKey = issue.interventionAt ? riyadhHourKey(issue.interventionAt) : null;
  const data = impact.series.map((p) => ({
    label: `${formatTime(p.at).slice(0, 2)}:00`,
    key: riyadhHourKey(p.at),
    count: p.count,
    simulated: p.simulated,
    phase: interventionKey && riyadhHourKey(p.at) >= interventionKey ? 'after' : 'before',
  }));
  const hasIntervention = interventionKey !== null && data.some((d) => d.key === interventionKey);
  const multiDay = new Set(data.map((d) => d.key.slice(0, 10))).size > 1;
  const tick = (key: string) => {
    const d = data.find((x) => x.key === key);
    if (!d) return '';
    return multiDay && key.endsWith('T00') ? `${Number(key.slice(8, 10))}/${Number(key.slice(5, 7))}` : d.label;
  };
  return (
    <div>
      <div className="flex flex-wrap gap-x-4 gap-y-1 pb-2" dir="rtl">
        <LegendItem color="#4F2A84" label="قبل التدخل (مسجلة)" />
        <LegendItem color="#00A19A" label="بعد التدخل (مسجلة)" />
        <LegendItem color="#7FD3CF" label="بعد التدخل (محاكاة)" />
      </div>
      <div dir="ltr">
        <ResponsiveContainer width="100%" height={height}>
          <BarChart data={data} margin={{ top: 16, right: 8, left: 8, bottom: 0 }}>
            <defs>
              <pattern id="hatch" patternUnits="userSpaceOnUse" width="6" height="6" patternTransform="rotate(45)">
                <rect width="6" height="6" fill="#7FD3CF" />
                <line x1="0" y1="0" x2="0" y2="6" stroke="#fff" strokeWidth="2" />
              </pattern>
            </defs>
            <CartesianGrid {...GRID} vertical={false} />
            <XAxis dataKey="key" tickFormatter={tick} minTickGap={12} tick={AXIS} tickLine={false} axisLine={{ stroke: '#e4e1ec' }} reversed />
            <YAxis tick={AXIS} tickLine={false} axisLine={false} orientation="right" allowDecimals={false} width={24} />
            <Tooltip content={<ChartTooltip formatLabel={(k) => { const d = data.find((x) => x.key === k); return d ? `${formatDateTime(new Date(`${d.key}:00:00+03:00`).toISOString())}${d.simulated ? ' (محاكاة)' : ''}` : String(k); }} />} cursor={{ fill: '#f6f2fb' }} />
            {hasIntervention && <ReferenceLine x={interventionKey!} stroke="#C2302B" strokeDasharray="4 3" label={{ value: 'بدء التدخل', position: 'top', fill: '#a1241f', fontSize: 11 }} />}
            <Bar dataKey="count" name="شكاوى مرتبطة" radius={[4, 4, 0, 0]} maxBarSize={34} minPointSize={(_v: unknown, i: number) => (data[i]?.simulated ? 4 : 0)}>
              {data.map((d, i) => (
                <Cell key={i} fill={d.simulated ? 'url(#hatch)' : d.phase === 'after' ? '#00A19A' : '#4F2A84'} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

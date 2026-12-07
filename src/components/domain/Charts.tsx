/**
 * Shared chart chrome (Recharts). Thin marks, recessive grid, hover tooltip,
 * legends with text-coloured labels. Category hues come from the validated
 * palette in config/taxonomy.ts.
 */
import type { ReactNode } from 'react';
import { Card, CardHeader } from '@/components/ui/Card';

export const AXIS = { fontSize: 11.5, fill: '#7d7690', fontFamily: 'IBM Plex Sans Arabic' };
export const GRID = { stroke: '#ece9f2', strokeDasharray: '0' };

export function ChartCard({ title, subtitle, children, actions, className, legend }: { title: string; subtitle?: string; children: ReactNode; actions?: ReactNode; className?: string; legend?: ReactNode }) {
  return (
    <Card className={className}>
      <CardHeader title={title} subtitle={subtitle} actions={actions} />
      {legend && <div className="flex flex-wrap gap-x-4 gap-y-1 px-5 pt-3">{legend}</div>}
      <div className="px-3 pt-3 pb-4" dir="ltr">
        {children}
      </div>
    </Card>
  );
}

export function LegendItem({ color, label, dashed }: { color: string; label: string; dashed?: boolean }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-[12px] text-ink-600">
      <span className="h-2.5 w-2.5 rounded-sm" style={{ background: dashed ? 'transparent' : color, border: dashed ? `2px dashed ${color}` : undefined }} />
      {label}
    </span>
  );
}

interface TipProps {
  active?: boolean;
  label?: string | number;
  payload?: { name?: string; value?: number | string; color?: string; payload?: { name?: string } }[];
  formatLabel?: (label: string | number) => string;
}
export function ChartTooltip({ active, payload, label, formatLabel }: TipProps) {
  if (!active || !payload?.length) return null;
  return (
    <div dir="rtl" className="rounded-lg border border-ink-200 bg-white px-3 py-2 text-[12px] shadow-lg">
      {label !== undefined && <div className="mb-1 font-semibold text-ink-900">{formatLabel ? formatLabel(label) : label}</div>}
      {payload.map((p, i) => (
        <div key={i} className="flex items-center gap-2 text-ink-700">
          <span className="size-2 rounded-full" style={{ background: p.color }} />
          <span>{p.name ?? p.payload?.name}</span>
          <span className="num ms-auto font-semibold text-ink-900">{p.value}</span>
        </div>
      ))}
    </div>
  );
}

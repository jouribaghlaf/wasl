import { Ban, Building2, Clock, Database, GitBranch, Link2, ListOrdered, MapPin, MessageSquareText, Users } from 'lucide-react';
import type { Evidence } from '@/types/domain';
import { cn } from '@/utils/cn';

const ICONS = {
  semantic: MessageSquareText,
  serviceLink: GitBranch,
  temporal: Clock,
  geo: MapPin,
  group: Users,
  provider: Building2,
  operational: Database,
  sequence: ListOrdered,
  counter: Ban,
} as const;

export function EvidenceList({ items, compact }: { items: Evidence[]; compact?: boolean }) {
  if (!items.length) return <p className="text-[13px] text-ink-500">لا توجد أدلة مسجلة.</p>;
  return (
    <ul className="space-y-2">
      {items.map((e, i) => {
        const Icon = ICONS[e.kind] ?? Link2;
        return (
          <li key={i} className={cn('flex items-start gap-2.5 rounded-xl border px-3 py-2', e.supports ? 'border-ink-100 bg-white' : 'border-danger-600/15 bg-danger-50/60')}>
            <span className={cn('mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-md', e.supports ? 'bg-brand-50 text-brand-700' : 'bg-danger-50 text-danger-600')}>
              <Icon className="size-3.5" aria-hidden />
            </span>
            <div className="min-w-0">
              <div className={cn('text-[13px] font-medium', e.supports ? 'text-ink-900' : 'text-danger-700')}>
                {e.supports ? '' : 'دليل معاكس: '}
                {e.label}
              </div>
              {!compact && e.detail && <div className="mt-0.5 text-[12.5px] leading-relaxed text-ink-500">{e.detail}</div>}
            </div>
          </li>
        );
      })}
    </ul>
  );
}

export const FACTOR_LABELS: Record<string, string> = {
  semantic: 'التشابه الدلالي',
  serviceLink: 'علاقة الخدمات',
  temporal: 'التقارب الزمني',
  geo: 'التقارب الجغرافي',
  group: 'المجموعة التشغيلية',
  provider: 'مقدم الخدمة',
  operational: 'بيانات تشغيلية',
  sequence: 'التسلسل الزمني',
};

export function FactorBars({ factors }: { factors: Record<string, number> }) {
  return (
    <div className="grid grid-cols-2 gap-x-4 gap-y-2">
      {Object.entries(FACTOR_LABELS).map(([k, label]) => {
        const v = factors[k] ?? 0;
        return (
          <div key={k}>
            <div className="mb-1 flex justify-between text-[11.5px] text-ink-600">
              <span>{label}</span>
              <span className="num text-ink-400">{v >= 0.66 ? 'مرتفع' : v >= 0.33 ? 'متوسط' : v > 0 ? 'منخفض' : '—'}</span>
            </div>
            <div className="h-1.5 rounded-full bg-ink-100">
              <div className="h-1.5 rounded-full bg-brand-600 transition-all" style={{ width: `${Math.round(v * 100)}%` }} />
            </div>
          </div>
        );
      })}
    </div>
  );
}

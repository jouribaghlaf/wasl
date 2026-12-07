import type { ReactNode } from 'react';
import { cn } from '@/utils/cn';
import type { EvidenceBand } from '@/types/domain';
import { BANDS } from '@/config/taxonomy';

export type Tone = 'neutral' | 'violet' | 'success' | 'warning' | 'danger' | 'info' | 'teal';

const TONES: Record<Tone, string> = {
  neutral: 'bg-ink-100 text-ink-700 ring-ink-200',
  violet: 'bg-brand-50 text-brand-800 ring-brand-200',
  success: 'bg-success-50 text-success-700 ring-success-600/20',
  warning: 'bg-warning-50 text-warning-700 ring-warning-500/25',
  danger: 'bg-danger-50 text-danger-700 ring-danger-600/20',
  info: 'bg-info-50 text-info-700 ring-info-600/20',
  teal: 'bg-accent-50 text-accent-700 ring-accent-500/25',
};
const DOTS: Record<Tone, string> = {
  neutral: 'bg-ink-400',
  violet: 'bg-brand-600',
  success: 'bg-success-600',
  warning: 'bg-warning-500',
  danger: 'bg-danger-600',
  info: 'bg-info-600',
  teal: 'bg-accent-500',
};

export function Badge({ tone = 'neutral', children, dot, className }: { tone?: Tone | string; children: ReactNode; dot?: boolean; className?: string }) {
  const t = (tone in TONES ? tone : 'neutral') as Tone;
  return (
    <span className={cn('inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[12px] font-medium whitespace-nowrap ring-1 ring-inset', TONES[t], className)}>
      {dot && <span className={cn('size-1.5 rounded-full', DOTS[t])} aria-hidden />}
      {children}
    </span>
  );
}

/** Evidence strength shown as bars + label — deliberately not a percentage. */
export function EvidenceMeter({ band, score, compact }: { band: EvidenceBand | null; score?: number; compact?: boolean }) {
  const b = band ?? 'weak';
  const bars = band ? BANDS[b].bars : 0;
  const color = b === 'strong' ? 'bg-success-600' : b === 'moderate' ? 'bg-warning-500' : 'bg-ink-400';
  return (
    <span className="inline-flex items-center gap-2" title={score !== undefined ? `مؤشر قوة الأدلة: ${score.toFixed(2)} (ليس احتمالًا)` : undefined}>
      <span className="flex items-end gap-0.5" aria-hidden>
        {[1, 2, 3].map((i) => (
          <span key={i} className={cn('w-1.5 rounded-sm', i <= bars ? color : 'bg-ink-200')} style={{ height: 6 + i * 3 }} />
        ))}
      </span>
      {!compact && <span className="text-[12px] font-medium text-ink-700">{band ? BANDS[b].label : 'لا توجد أدلة كافية'}</span>}
    </span>
  );
}

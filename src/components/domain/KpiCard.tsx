import type { ReactNode } from 'react';
import { cn } from '@/utils/cn';

export function KpiCard({ label, value, hint, icon, tone = 'brand', onClick }: { label: string; value: ReactNode; hint?: ReactNode; icon?: ReactNode; tone?: 'brand' | 'warning' | 'success' | 'danger' | 'neutral' | 'teal'; onClick?: () => void }) {
  const toneCls = {
    brand: 'bg-brand-50 text-brand-700',
    warning: 'bg-warning-50 text-warning-600',
    success: 'bg-success-50 text-success-600',
    danger: 'bg-danger-50 text-danger-600',
    neutral: 'bg-ink-100 text-ink-600',
    teal: 'bg-accent-50 text-accent-600',
  }[tone];
  const Comp = onClick ? 'button' : 'div';
  return (
    <Comp onClick={onClick} className={cn('card flex flex-col items-start p-4 text-start transition-shadow', onClick && 'hover:shadow-md hover:border-brand-200 cursor-pointer')}>
      <div className="flex w-full items-center justify-between gap-2">
        <span className="text-[12.5px] font-medium text-ink-500">{label}</span>
        {icon && <span className={cn('flex size-7 items-center justify-center rounded-lg', toneCls)}>{icon}</span>}
      </div>
      <div className="mt-2 text-[26px] leading-none font-bold text-ink-900 num" data-testid={`kpi-${label}`}>{value}</div>
      {hint && <div className="mt-2 text-[12px] text-ink-500">{hint}</div>}
    </Comp>
  );
}

import type { ReactNode } from 'react';
import { cn } from '@/utils/cn';

export function Tabs<T extends string>({ value, onChange, items }: { value: T; onChange: (v: T) => void; items: { value: T; label: ReactNode; count?: number }[] }) {
  return (
    <div role="tablist" className="relative flex gap-1 overflow-x-auto border-b border-ink-200 scroll-thin">
      {items.map((it) => (
        <button
          key={it.value}
          role="tab"
          aria-selected={value === it.value}
          onClick={() => onChange(it.value)}
          className={cn(
            '-mb-px flex items-center gap-2 border-b-2 px-3.5 py-2.5 text-[14px] font-medium whitespace-nowrap transition-colors',
            value === it.value ? 'border-brand-700 text-brand-800' : 'border-transparent text-ink-500 hover:text-ink-800',
          )}
        >
          {it.label}
          {it.count !== undefined && <span className={cn('rounded-full px-1.5 text-[11px] num', value === it.value ? 'bg-brand-100 text-brand-800' : 'bg-ink-100 text-ink-600')}>{it.count}</span>}
        </button>
      ))}
    </div>
  );
}

export function Segmented<T extends string>({ value, onChange, items, label }: { value: T; onChange: (v: T) => void; items: { value: T; label: ReactNode }[]; label?: string }) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex rounded-[10px] border border-ink-200 bg-white p-0.5">
      {items.map((it) => (
        <button
          key={it.value}
          role="radio"
          aria-checked={value === it.value}
          onClick={() => onChange(it.value)}
          className={cn('rounded-lg px-3 py-1.5 text-[13px] font-medium transition-colors', value === it.value ? 'bg-brand-700 text-white' : 'text-ink-600 hover:bg-ink-50')}
        >
          {it.label}
        </button>
      ))}
    </div>
  );
}

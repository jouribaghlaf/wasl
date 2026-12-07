import type { ReactNode } from 'react';
import { AlertTriangle, Inbox, Loader2 } from 'lucide-react';
import { cn } from '@/utils/cn';

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn('animate-pulse rounded-lg bg-ink-100', className)} aria-hidden />;
}

export function Spinner({ label = 'جارٍ التحميل' }: { label?: string }) {
  return (
    <div className="flex items-center gap-2 text-sm text-ink-500" role="status">
      <Loader2 className="size-4 animate-spin" /> {label}
    </div>
  );
}

export function EmptyState({ title, description, action, icon }: { title: string; description?: string; action?: ReactNode; icon?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
      <div className="mb-3 flex size-12 items-center justify-center rounded-2xl bg-ink-100 text-ink-400">{icon ?? <Inbox className="size-6" />}</div>
      <h3 className="text-[15px] font-semibold text-ink-800">{title}</h3>
      {description && <p className="mt-1 max-w-sm text-[13px] text-ink-500">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function ErrorState({ title = 'حدث خطأ', description, action }: { title?: string; description?: string; action?: ReactNode }) {
  return (
    <div role="alert" className="flex flex-col items-center justify-center rounded-2xl border border-danger-600/20 bg-danger-50 px-6 py-10 text-center">
      <AlertTriangle className="mb-2 size-7 text-danger-600" />
      <h3 className="text-[15px] font-semibold text-danger-700">{title}</h3>
      {description && <p className="mt-1 max-w-md text-[13px] text-danger-700/80">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function Notice({ tone = 'info', children, icon, className }: { tone?: 'info' | 'warning' | 'violet'; children: ReactNode; icon?: ReactNode; className?: string }) {
  const t = { info: 'bg-info-50 text-info-700 border-info-600/15', warning: 'bg-warning-50 text-warning-700 border-warning-500/25', violet: 'bg-brand-50 text-brand-800 border-brand-200' }[tone];
  return <div className={cn('flex items-start gap-2.5 rounded-xl border px-3.5 py-2.5 text-[13px] leading-relaxed', t, className)}>{icon}<div>{children}</div></div>;
}

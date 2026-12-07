import { CheckCircle2, Info, XCircle } from 'lucide-react';
import { useWasl } from '@/stores/useWaslStore';
import { cn } from '@/utils/cn';

export function Toaster() {
  const toasts = useWasl((s) => s.toasts);
  const dismiss = useWasl((s) => s.dismiss);
  return (
    <div className="pointer-events-none fixed bottom-5 left-5 z-[60] flex w-80 flex-col gap-2" aria-live="polite">
      {toasts.map((t) => {
        const Icon = t.tone === 'success' ? CheckCircle2 : t.tone === 'error' ? XCircle : Info;
        return (
          <div
            key={t.id}
            role="status"
            onClick={() => dismiss(t.id)}
            className={cn(
              'pointer-events-auto flex cursor-pointer items-start gap-2.5 rounded-xl border bg-white px-3.5 py-3 text-[13px] shadow-[var(--shadow-pop)] animate-rise',
              t.tone === 'error' ? 'border-danger-600/25' : 'border-ink-200',
            )}
          >
            <Icon className={cn('mt-0.5 size-4 shrink-0', t.tone === 'success' ? 'text-success-600' : t.tone === 'error' ? 'text-danger-600' : 'text-info-600')} />
            <span className="text-ink-800">{t.text}</span>
          </div>
        );
      })}
    </div>
  );
}

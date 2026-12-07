import { appConfig } from '@/config/app.config';
import { cn } from '@/utils/cn';

/**
 * WASL mark: scattered complaints (right) converge into one shared problem
 * (centre) that leads to one solution (left, teal) — read right-to-left.
 */
export function WaslMark({ className, title = 'شعار وَصْل' }: { className?: string; title?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} role="img" aria-label={title}>
      <defs>
        <linearGradient id="wasl-g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#6A3FA8" />
          <stop offset="1" stopColor="#3A1D63" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="16" fill="url(#wasl-g)" />
      <g fill="none" stroke="#fff" strokeLinecap="round" strokeWidth="2.6" strokeOpacity="0.55">
        <path d="M47 17 C 38 19, 35 27, 29 32" />
        <path d="M50 32 C 42 32, 37 32, 29 32" />
        <path d="M46 47 C 38 44, 34 37, 29 32" />
      </g>
      <g fill="#fff" fillOpacity="0.85">
        <circle cx="47" cy="17" r="3.6" />
        <circle cx="50" cy="32" r="3.6" />
        <circle cx="46" cy="47" r="3.6" />
      </g>
      <circle cx="28" cy="32" r="7.5" fill="#fff" />
      <circle cx="28" cy="32" r="3" fill="#4F2A84" />
      <path d="M20.5 32 H 15" stroke="#4FD1C5" strokeWidth="2.8" strokeLinecap="round" />
      <circle cx="13" cy="32" r="3.4" fill="#4FD1C5" />
    </svg>
  );
}

export function WaslLogo({ className, inverted }: { className?: string; inverted?: boolean }) {
  return (
    <div className={cn('flex items-center gap-2.5', className)}>
      <WaslMark className="size-9 shrink-0" />
      <div className="leading-none">
        <div className={cn('text-[20px] font-bold', inverted ? 'text-white' : 'text-ink-900')}>{appConfig.name.ar}</div>
        <div className={cn('mt-1 text-[10px] font-semibold tracking-[0.3em]', inverted ? 'text-brand-200' : 'text-brand-500')}>{appConfig.name.en}</div>
      </div>
    </div>
  );
}

/** Hackathon participation marker. Shows the official Elm logo only when its file is configured. */
export function HackathonMark({ className }: { className?: string }) {
  const logo = appConfig.logos.hackathonPartner;
  return (
    <div className={cn('flex items-center gap-2 text-[11px] text-ink-500', className)}>
      {logo ? <img src={logo} alt="شعار عِلم" className="h-5 w-auto" /> : null}
      <span>مشاركة في {appConfig.hackathon}</span>
    </div>
  );
}

import { useId, useState, type ReactNode } from 'react';

/** Lightweight accessible tooltip (hover + focus). */
export function Tooltip({ content, children }: { content: ReactNode; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <span className="relative inline-flex" onMouseEnter={() => setOpen(true)} onMouseLeave={() => setOpen(false)} onFocus={() => setOpen(true)} onBlur={() => setOpen(false)}>
      <span aria-describedby={open ? id : undefined}>{children}</span>
      {open && (
        <span id={id} role="tooltip" className="pointer-events-none absolute bottom-full left-1/2 z-50 mb-2 w-max max-w-64 -translate-x-1/2 rounded-lg bg-ink-900 px-2.5 py-1.5 text-[12px] leading-relaxed text-white shadow-lg animate-fade-in">
          {content}
        </span>
      )}
    </span>
  );
}

import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useUi } from '@/stores/useUiStore';
import { DEMO_STEPS } from './demoSteps';

interface Box {
  top: number;
  left: number;
  width: number;
  height: number;
}

const PAD = 8;

function find(selectors: string[]): HTMLElement | null {
  for (const sel of selectors) {
    const el = document.querySelector<HTMLElement>(sel);
    if (el && el.getClientRects().length > 0) return el;
  }
  return null;
}

/** The part of the element that is on screen, padded and clipped to the viewport (minus the demo bar). */
function measure(el: HTMLElement): Box | null {
  const r = el.getBoundingClientRect();
  const bar = document.querySelector<HTMLElement>('[data-testid="demo-bar"]');
  const bottomLimit = bar ? bar.getBoundingClientRect().top - 6 : window.innerHeight;
  const top = Math.max(r.top - PAD, 4);
  const left = Math.max(r.left - PAD, 4);
  const bottom = Math.min(r.bottom + PAD, bottomLimit);
  const right = Math.min(r.right + PAD, window.innerWidth - 4);
  if (bottom - top < 8 || right - left < 8) return null;
  return { top, left, width: right - left, height: bottom - top };
}

const same = (a: Box | null, b: Box | null) =>
  a === b || (!!a && !!b && Math.abs(a.top - b.top) < 0.5 && Math.abs(a.left - b.left) < 0.5 && Math.abs(a.width - b.width) < 0.5 && Math.abs(a.height - b.height) < 0.5);

/**
 * Demo-mode spotlight: dims the whole platform and leaves only the part the
 * current step presents undimmed. It never blocks clicks (pointer-events: none).
 */
export function DemoSpotlight() {
  const { demoActive, demoStep } = useUi();
  const { pathname, search } = useLocation();
  const [box, setBox] = useState<Box | null>(null);
  const scrolledFor = useRef<string | null>(null);

  useEffect(() => {
    if (!demoActive) return;
    const step = DEMO_STEPS[demoStep];
    const key = `${demoStep}|${pathname}${search}`;
    let frame = 0;
    let last: Box | null = null;
    const tick = () => {
      const el = find(step.focus);
      if (el && scrolledFor.current !== key) {
        scrolledFor.current = key;
        const r = el.getBoundingClientRect();
        const fits = r.height < window.innerHeight * 0.7;
        if (r.top < 80 || r.bottom > window.innerHeight - 180) el.scrollIntoView({ block: fits ? 'center' : 'start', behavior: 'smooth' });
      }
      const next = el ? measure(el) : null;
      if (!same(next, last)) {
        last = next;
        setBox(next);
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [demoActive, demoStep, pathname, search]);

  if (!demoActive) return null;
  return (
    <div className="no-print pointer-events-none fixed inset-0 z-[52]" aria-hidden data-testid="demo-spotlight" data-target={box ? 'found' : 'none'}>
      {box ? (
        <div
          className="absolute rounded-2xl ring-2 ring-accent-500/90 transition-all duration-300 ease-out motion-reduce:transition-none"
          style={{ ...box, boxShadow: '0 0 0 200vmax rgb(17 12 32 / 0.62)' }}
        />
      ) : (
        <div className="absolute inset-0 bg-[rgb(17_12_32/0.62)] transition-opacity duration-300" />
      )}
    </div>
  );
}

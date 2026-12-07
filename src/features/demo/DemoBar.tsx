import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Presentation, RotateCcw, X } from 'lucide-react';
import { useUi } from '@/stores/useUiStore';
import { useWasl } from '@/stores/useWaslStore';
import { Button } from '@/components/ui/Button';
import { cn } from '@/utils/cn';
import { DEMO_STEPS } from './demoSteps';

export function useDemoControls() {
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const go = async (index: number) => {
    if (busy) return;
    setBusy(true);
    try {
      const current = useUi.getState().demoStep;
      // run intermediate steps so jumping ahead keeps the story consistent
      const from = index > current ? current + 1 : index;
      for (let i = Math.max(0, from); i < index; i++) await DEMO_STEPS[i].run(navigate);
      // show the new step (title + spotlight) while it runs, e.g. during the analysis animation
      useUi.getState().setDemo({ demoStep: index });
      await DEMO_STEPS[index].run(navigate);
    } finally {
      setBusy(false);
    }
  };
  const start = async () => {
    useWasl.getState().reset();
    useUi.setState({ demoActive: true, demoStep: 0, demoComplaintId: null, demoIssueId: null, intakeOpen: false });
    await DEMO_STEPS[0].run(navigate);
  };
  const reset = () => {
    useWasl.getState().reset();
    useUi.setState({ demoStep: 0, demoComplaintId: null, demoIssueId: null, intakeOpen: false, intakePhase: 'form' });
    useWasl.getState().toast('info', 'أُعيد ضبط العرض التجريبي إلى حالته الأصلية');
    if (useUi.getState().demoActive) void DEMO_STEPS[0].run(navigate);
    else navigate('/');
  };
  const exit = () => useUi.setState({ demoActive: false });
  return { go, start, reset, exit, busy };
}

export function DemoBar() {
  const { demoActive, demoStep } = useUi();
  const { go, reset, exit, busy } = useDemoControls();
  if (!demoActive) return null;
  const step = DEMO_STEPS[demoStep];
  return (
    <div className="no-print fixed inset-x-0 bottom-4 z-[55] flex justify-center px-4" data-testid="demo-bar">
      <div className="w-full max-w-4xl rounded-2xl border border-brand-800 bg-brand-950/95 p-3.5 text-white shadow-[var(--shadow-pop)] backdrop-blur animate-rise">
        <div className="flex items-start gap-3">
          <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-white/10">
            <Presentation className="size-5 text-accent-100" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2 text-[12px] text-brand-200">
              <span className="rounded-full bg-white/10 px-2 py-0.5 num">
                المرحلة {demoStep + 1} من {DEMO_STEPS.length}
              </span>
              <span>العرض التجريبي — Demo Mode</span>
            </div>
            <div className="mt-1 text-[15px] font-semibold" data-testid="demo-step-title">{step.title}</div>
            <p className="mt-0.5 text-[13px] leading-relaxed text-brand-100/90">{step.say}</p>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <Button size="sm" variant="ghost" className="text-white hover:bg-white/10" icon={<RotateCcw className="size-4" />} onClick={reset}>
              إعادة ضبط العرض
            </Button>
            <button onClick={exit} aria-label="إنهاء العرض التجريبي" className="rounded-lg p-1.5 text-brand-200 hover:bg-white/10">
              <X className="size-4" />
            </button>
          </div>
        </div>
        <div className="mt-3 flex items-center gap-3">
          <Button size="sm" variant="ghost" className="text-white hover:bg-white/10" disabled={demoStep === 0 || busy} onClick={() => go(demoStep - 1)} icon={<ChevronRight className="size-4" />}>
            السابق
          </Button>
          <div className="flex flex-1 items-center justify-center gap-1.5" role="tablist" aria-label="مراحل العرض">
            {DEMO_STEPS.map((s, i) => (
              <button
                key={i}
                title={s.title}
                aria-label={`المرحلة ${i + 1}: ${s.title}`}
                aria-current={i === demoStep}
                onClick={() => go(i)}
                className={cn('h-2 rounded-full transition-all', i === demoStep ? 'w-7 bg-accent-500' : i < demoStep ? 'w-2 bg-brand-300' : 'w-2 bg-white/25 hover:bg-white/40')}
              />
            ))}
          </div>
          <Button size="sm" variant="primary" className="bg-accent-500 hover:bg-accent-600" disabled={demoStep === DEMO_STEPS.length - 1} loading={busy} onClick={() => go(demoStep + 1)} data-testid="demo-next">
            التالي
            <ChevronLeft className="size-4" />
          </Button>
        </div>
      </div>
    </div>
  );
}

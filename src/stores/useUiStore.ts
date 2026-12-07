/**
 * UI orchestration store: the CRM complaint intake dialog (form → live
 * analysis → result) and the guided judges' demo. Not persisted.
 */
import { create } from 'zustand';
import type { NewComplaintInput } from '@/types/domain';
import { addComplaint, runAnalysis, type AnalysisReport } from '@/services/domain';
import { useWasl } from './useWaslStore';

export type IntakePhase = 'form' | 'analyzing' | 'result';

interface UiStore {
  intakeOpen: boolean;
  intakePhase: IntakePhase;
  intakePrefill: Partial<NewComplaintInput> | null;
  intakeComplaintId: string | null;
  intakeReport: AnalysisReport | null;
  stageIndex: number;
  openIntake: (prefill?: Partial<NewComplaintInput>) => void;
  closeIntake: () => void;
  submitIntake: (input: NewComplaintInput) => Promise<AnalysisReport | null>;

  demoActive: boolean;
  demoStep: number;
  demoComplaintId: string | null;
  demoIssueId: string | null;
  setDemo: (p: Partial<Pick<UiStore, 'demoActive' | 'demoStep' | 'demoComplaintId' | 'demoIssueId'>>) => void;
  searchOpen: boolean;
  setSearchOpen: (v: boolean) => void;
}

export const ANALYSIS_STAGES = [
  { key: 'ingest', label: 'استلام الشكوى من CRM والتحقق من الحقول' },
  { key: 'normalize', label: 'معالجة النص العربي وتوحيده' },
  { key: 'semantic', label: 'التمثيل الدلالي واستخراج المفاهيم التشغيلية' },
  { key: 'compare', label: 'مقارنة الشكوى بالشكاوى والمشكلات السابقة' },
  { key: 'context', label: 'تحليل التقارب الزمني والجغرافي والمجموعة التشغيلية' },
  { key: 'cluster', label: 'التجميع واكتشاف المشكلة المشتركة' },
  { key: 'hypothesis', label: 'توليد الأسباب المحتملة والتوصيات' },
];

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

export const useUi = create<UiStore>((set, get) => ({
  intakeOpen: false,
  intakePhase: 'form',
  intakePrefill: null,
  intakeComplaintId: null,
  intakeReport: null,
  stageIndex: 0,
  openIntake: (prefill) => set({ intakeOpen: true, intakePhase: 'form', intakePrefill: prefill ?? null, intakeReport: null, intakeComplaintId: null, stageIndex: 0 }),
  closeIntake: () => set({ intakeOpen: false }),
  async submitIntake(input) {
    const store = useWasl.getState();
    const added = store.run((s) => addComplaint(s, input));
    if (!added) return null;
    set({ intakePhase: 'analyzing', intakeComplaintId: added.complaint.id, stageIndex: 0 });
    // The engine runs synchronously in milliseconds; the staged reveal only
    // makes each pipeline step visible to the audience.
    const reduced = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    for (let i = 0; i < ANALYSIS_STAGES.length; i++) {
      set({ stageIndex: i });
      await wait(reduced ? 0 : 380);
    }
    const analysed = store.run((s) => runAnalysis(s, added.complaint.id));
    if (!analysed) {
      set({ intakePhase: 'form' });
      return null;
    }
    set({ intakePhase: 'result', intakeReport: analysed.report, stageIndex: ANALYSIS_STAGES.length });
    if (get().demoActive) set({ demoComplaintId: added.complaint.id, demoIssueId: analysed.report.issueId ?? null });
    return analysed.report;
  },

  demoActive: false,
  demoStep: 0,
  demoComplaintId: null,
  demoIssueId: null,
  setDemo: (p) => set(p),
  searchOpen: false,
  setSearchOpen: (v) => set({ searchOpen: v }),
}));

/**
 * The 11-step judges' demo (60–90 seconds). Every step is idempotent, so the
 * presenter can jump forwards/backwards and the state stays consistent.
 */
import { DEMO_COMPLAINT, rawCreatedAt } from '@/data/seed/complaints';
import { completeRecommendation, decideRecommendation, startRecommendation } from '@/services/domain';
import { useWasl } from '@/stores/useWaslStore';
import { useUi } from '@/stores/useUiStore';
import type { NewComplaintInput } from '@/types/domain';

export const DEMO_INPUT: NewComplaintInput = {
  title: DEMO_COMPLAINT.title,
  text: DEMO_COMPLAINT.text,
  category: DEMO_COMPLAINT.category,
  subcategory: DEMO_COMPLAINT.subcategory,
  locationId: DEMO_COMPLAINT.locationId,
  groupId: DEMO_COMPLAINT.groupId,
  createdAt: rawCreatedAt(DEMO_COMPLAINT),
  priority: 'medium',
};

type Nav = (to: string) => void;

export interface DemoStep {
  title: string;
  say: string;
  /** CSS selectors (in priority order) of the part of the screen this step presents; the rest is dimmed. */
  focus: string[];
  run: (nav: Nav) => Promise<void> | void;
}

const issueId = () => useUi.getState().demoIssueId;

async function ensureAnalysed() {
  const ui = useUi.getState();
  if (ui.demoIssueId) return;
  if (!ui.intakeOpen) ui.openIntake(DEMO_INPUT);
  if (useUi.getState().intakePhase === 'form') await useUi.getState().submitIntake(DEMO_INPUT);
}

function firstRec(status: string[]) {
  const id = issueId();
  return useWasl.getState().state.recommendations.find((r) => r.issueId === id && status.includes(r.status));
}

export const DEMO_STEPS: DemoStep[] = [
  {
    title: 'الشكاوى مسجلة كحالات مستقلة',
    say: 'أربع شكاوى من المجموعة نفسها في منى، بأربعة تصنيفات مختلفة، تعالجها أربع جهات بشكل منفصل.',
    focus: ['[data-testid="complaints-table"]'],
    run: (nav) => {
      useUi.getState().closeIntake();
      nav('/complaints?group=MN-112');
    },
  },
  {
    title: 'محاكاة ورود شكوى جديدة من CRM',
    say: 'يسجل الموظف شكوى جديدة: «تأخرنا عن موعد التحرك» — تصنيف التنظيم.',
    focus: ['[data-testid="intake-form"]'],
    run: (nav) => {
      nav('/complaints?group=MN-112');
      const ui = useUi.getState();
      if (!ui.demoIssueId && !(ui.intakeOpen && ui.intakePhase !== 'form')) ui.openIntake(DEMO_INPUT);
    },
  },
  {
    title: 'بدء التحليل',
    say: 'يعالج المحرك النص العربي ويقارن الشكوى بالشكاوى السابقة دلاليًا وزمنيًا وجغرافيًا.',
    focus: ['[data-testid="intake-analyzing"]', '[data-testid="intake-result"]'],
    run: async () => {
      await ensureAnalysed();
    },
  },
  {
    title: 'اكتشاف الارتباط عبر تصنيفات مختلفة',
    say: 'ارتبطت الشكوى بشكاوى النقل والسكن والإعاشة والخدمات الميدانية، واستُبعدت شكاوى متشابهة نصيًا في سياق مختلف.',
    focus: ['[data-testid="intake-result"]'],
    run: async () => {
      await ensureAnalysed();
      const ui = useUi.getState();
      if (!ui.intakeOpen) useUi.setState({ intakeOpen: true, intakePhase: 'result' });
    },
  },
  {
    title: 'المشكلة التشغيلية المشتركة المحتملة',
    say: 'خلل محتمل في تنظيم حركة النقل تسبب في تأخر الوصول إلى السكن والإعاشة وزيادة مدة انتظار الحجاج.',
    focus: ['[data-spotlight="hypothesis"]'],
    run: async (nav) => {
      await ensureAnalysed();
      useUi.getState().closeIntake();
      nav(`/issues/${issueId()}`);
    },
  },
  {
    title: 'خريطة العلاقات',
    say: 'كل شكوى عقدة مستقلة، والمشكلة المشتركة في المركز، مع السبب المحتمل والخدمات المتأثرة والتوصيات.',
    focus: ['[data-testid="relationship-graph"]'],
    run: async (nav) => {
      await ensureAnalysed();
      useUi.getState().closeIntake();
      nav(`/graph?issue=${issueId()}`);
    },
  },
  {
    title: 'الأدلة التي تبرر الربط',
    say: 'نفس الموقع والمجموعة، فارق زمني قصير، علاقة تشغيلية بين الخدمات، وبيانات تجريبية بتأخر الحافلة 85 دقيقة.',
    focus: ['[data-testid="evidence-tab"]'],
    run: async (nav) => {
      await ensureAnalysed();
      useUi.getState().closeIntake();
      nav(`/issues/${issueId()}?tab=evidence`);
    },
  },
  {
    title: 'التوصيات الذكية',
    say: 'توصيات مسترجعة من قاعدة معرفة تجريبية، لكل منها سبب الاقتراح والأدلة والجهة والموارد.',
    focus: ['[data-spotlight="recommendations"]'],
    run: async (nav) => {
      await ensureAnalysed();
      useUi.getState().closeIntake();
      nav(`/recommendations?issue=${issueId()}`);
    },
  },
  {
    title: 'اعتماد أحد الحلول',
    say: 'يعتمد مسؤول القرار التوصية الأولى — الاعتماد قرار بشري، والمحرك يقترح فقط.',
    focus: ['[data-testid^="rec-REC-"]'],
    run: async (nav) => {
      await ensureAnalysed();
      nav(`/recommendations?issue=${issueId()}`);
      const r = firstRec(['proposed']);
      if (r && !firstRec(['approved', 'in_progress', 'completed'])) {
        const w = useWasl.getState();
        if (w.state.role !== 'decision_maker') w.apply((s) => ({ ...s, role: 'decision_maker' }));
        w.apply((s) => decideRecommendation(s, r.id, 'approve', 'اعتماد خلال العرض التجريبي'), `تم اعتماد التوصية ${r.id}`);
      }
    },
  },
  {
    title: 'تحديث حالة المشكلة',
    say: 'انتقلت المشكلة إلى «قيد المعالجة» وسُجل الإجراء في سجل التدقيق والتسلسل الزمني.',
    focus: ['[data-spotlight="timeline"]'],
    run: async (nav) => {
      await ensureAnalysed();
      nav(`/issues/${issueId()}?tab=timeline`);
    },
  },
  {
    title: 'متابعة أثر التدخل (محاكاة)',
    say: 'بعد تنفيذ الإجراء تنخفض الشكاوى المرتبطة في المحاكاة، ويبقى الإغلاق بانتظار تأكيد المسؤول.',
    focus: ['[data-spotlight="impact"]'],
    run: async (nav) => {
      await ensureAnalysed();
      const w = useWasl.getState();
      const approved = firstRec(['approved', 'assigned']);
      if (approved) w.apply((s) => startRecommendation(s, approved.id));
      const running = firstRec(['in_progress']);
      if (running) w.apply((s) => completeRecommendation(s, running.id, 'improving'), 'سُجل اكتمال الإجراء — بدأت متابعة الأثر');
      nav(`/monitoring?issue=${issueId()}`);
    },
  },
];

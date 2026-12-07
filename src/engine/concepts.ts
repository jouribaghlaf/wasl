/**
 * Operational concept lexicon and service-dependency graph.
 *
 * Concepts turn different wordings into the same meaning
 * («الباص تأخر» ≈ «الحافلة لم تصل»). Signals combine concepts into operational
 * events, and CAUSAL_EDGES encode how a failure in one service can surface as
 * complaints in another (e.g. transport → catering). This is the
 * "Operational Context Analysis" layer used for cross-category linking.
 */
import type { CategoryId } from '@/types/domain';
import { lightStem, normalizeArabic, tokenize } from './normalize';

export interface ConceptDef {
  label: string;
  /** stems matched as token prefixes after normalisation */
  stems: string[];
  /** multi-word phrases matched on the normalised text */
  phrases?: string[];
}

export const CONCEPTS: Record<string, ConceptDef> = {
  bus: { label: 'الحافلات', stems: ['حافل', 'باص', 'اتوبيس', 'ترددي', 'سايق', 'مركب', 'رحله'] },
  transport: { label: 'النقل', stems: ['نقل', 'مواصل', 'توصيل', 'قطار', 'مشاعر'] },
  delay: {
    label: 'التأخر',
    stems: ['تاخر', 'تاخير', 'متاخر', 'بطء', 'بطيء', 'متاخره'],
    phrases: ['لم تصل', 'لم يصل', 'لم تحضر', 'لم يحضر', 'لم تات', 'لم يات', 'ما وصل', 'ما وصلت', 'لم تجهز', 'لم يجهز'],
  },
  waiting: { label: 'الانتظار', stems: ['انتظار', 'ننتظر', 'منتظر', 'ينتظر', 'انتظرن', 'واقف', 'وقوف'], phrases: ['فتره طويله', 'ساعات طويله'] },
  heat: { label: 'الحرارة والشمس', stems: ['شمس', 'حر', 'حرار', 'حار', 'لهيب', 'اجهاد'], phrases: ['ضربه شمس', 'تحت الشمس'] },
  arrival: { label: 'الوصول', stems: ['وصول', 'نصل', 'وصلن'] },
  accommodation: { label: 'السكن', stems: ['سكن', 'خيم', 'مخيم', 'غرف', 'فندق', 'نزل', 'ايواء', 'مبني', 'عماره', 'تسكين'] },
  readiness: { label: 'الجاهزية', stems: ['جاهز', 'تجهيز', 'مفاتيح', 'تسليم', 'استقبال'], phrases: ['غير جاهزه', 'غير جاهز'] },
  meal: { label: 'الوجبات', stems: ['وجب', 'غداء', 'عشاء', 'افطار', 'طعام', 'اكل', 'اعاش', 'تموين', 'سفري'] },
  missed: {
    label: 'عدم الاستلام',
    stems: ['فات', 'فاتت', 'حرمان', 'نقص', 'ناقص', 'كافي', 'بدون'],
    phrases: ['لم نستلم', 'لم يستلم', 'لم تستلم', 'لم نحصل', 'لم يتم', 'لا يوجد', 'لا توجد', 'غير متوفر', 'غير كافيه'],
  },
  quality: { label: 'الجودة', stems: ['بارد', 'ردي', 'سيي', 'فاسد', 'سييه', 'جوده'] },
  water: { label: 'المياه', stems: ['ماء', 'مياه', 'شرب', 'براد', 'عطش'] },
  hvac: { label: 'التكييف', stems: ['مكيف', 'تكييف', 'تبريد', 'مراوح', 'مروح'] },
  power: { label: 'الكهرباء', stems: ['كهرب', 'اضاء', 'تيار'], phrases: ['انقطاع التيار'] },
  cleaning: { label: 'النظافة', stems: ['نظاف', 'نفايات', 'قمام', 'اوساخ', 'متسخ', 'رايح', 'حشرات', 'مخلفات', 'قذار'] },
  toilets: { label: 'دورات المياه', stems: ['دورات', 'حمام', 'مراحيض', 'مغاسل'] },
  schedule: { label: 'المواعيد والتحرك', stems: ['موعد', 'مواعيد', 'جدول', 'توقيت', 'تحرك', 'مغادر', 'رحيل', 'تفويج', 'نفره', 'نفير'] },
  crowding: { label: 'الازدحام', stems: ['زحام', 'ازدحام', 'تكدس', 'تدافع', 'طوابير', 'طابور'] },
  communication: {
    label: 'التواصل',
    stems: ['يرد', 'اتصال', 'هاتف', 'جوال', 'مرشد', 'مطوف', 'تبليغ', 'ابلاغ', 'معلومات', 'رسال', 'تعليمات', 'استفسار'],
  },
  no_response: {
    label: 'انقطاع الرد والمعلومات',
    stems: ['غياب'],
    phrases: ['لا يرد', 'لم يرد', 'لا احد يرد', 'لم يتم ابلاغ', 'لم يتم ابلاغهم', 'لم نتلق', 'لم تتلق', 'لا توجد معلومات', 'لا معلومات', 'دون اي توضيح'],
  },
  health: { label: 'كبار السن والصحة', stems: ['كبار', 'مسن', 'مرضي', 'مريض', 'اعياء', 'اغماء', 'اسعاف', 'تعب', 'دوار', 'سكري'] },
  luggage: { label: 'الأمتعة', stems: ['امتع', 'حقايب', 'شنط'] },
  jamarat: { label: 'الجمرات', stems: ['جمرات', 'رمي'] },
  guidance: { label: 'الإرشاد', stems: ['تايه', 'ضاع', 'ارشاد', 'توجيه', 'لوحات'] },
};

/** Pre-normalised lexicon entries */
const LEXICON = Object.entries(CONCEPTS).map(([id, def]) => ({
  id,
  stems: def.stems.map((s) => normalizeArabic(s)),
  phrases: (def.phrases ?? []).map((p) => normalizeArabic(p)),
}));

export function extractConcepts(text: string): string[] {
  const norm = ` ${normalizeArabic(text)} `;
  const toks = tokenize(text);
  const tokenForms = new Set<string>();
  for (const t of toks) {
    tokenForms.add(t);
    tokenForms.add(lightStem(t));
  }
  const found = new Set<string>();
  for (const entry of LEXICON) {
    if (entry.phrases.some((p) => norm.includes(` ${p} `) || norm.includes(` ${p}`))) {
      found.add(entry.id);
      continue;
    }
    outer: for (const form of tokenForms) {
      for (const s of entry.stems) {
        if (s.length <= 2 ? form === s : form.startsWith(s)) {
          found.add(entry.id);
          break outer;
        }
      }
    }
  }
  return [...found].sort();
}

/* ------------------------------------------------------------------ */
/* Operational signals                                                 */
/* ------------------------------------------------------------------ */

export type SignalId =
  | 'transport_disruption'
  | 'late_arrival'
  | 'meal_missed'
  | 'meal_quality'
  | 'prolonged_waiting'
  | 'heat_exposure'
  | 'schedule_slip'
  | 'hvac_failure'
  | 'housing_not_ready'
  | 'sanitation_failure'
  | 'comms_failure'
  | 'crowding'
  | 'health_risk'
  | 'water_shortage';

export const SIGNAL_LABELS: Record<SignalId, string> = {
  transport_disruption: 'اضطراب في حركة النقل',
  late_arrival: 'تأخر الوصول إلى السكن',
  meal_missed: 'فوات أو تأخر الوجبات',
  meal_quality: 'جودة الوجبات',
  prolonged_waiting: 'انتظار مطول',
  heat_exposure: 'التعرض للحرارة',
  schedule_slip: 'اضطراب مواعيد التحرك',
  hvac_failure: 'تعطل التكييف أو الكهرباء',
  housing_not_ready: 'عدم جاهزية السكن',
  sanitation_failure: 'قصور النظافة',
  comms_failure: 'انقطاع التواصل والمعلومات',
  crowding: 'ازدحام وتكدس',
  health_risk: 'مخاطر صحية',
  water_shortage: 'نقص المياه',
};

export const SIGNAL_CATEGORY: Record<SignalId, CategoryId> = {
  transport_disruption: 'transport',
  late_arrival: 'housing',
  meal_missed: 'catering',
  meal_quality: 'catering',
  prolonged_waiting: 'field',
  heat_exposure: 'field',
  schedule_slip: 'organization',
  hvac_failure: 'housing',
  housing_not_ready: 'housing',
  sanitation_failure: 'cleaning',
  comms_failure: 'communication',
  crowding: 'organization',
  health_risk: 'field',
  water_shortage: 'catering',
};

export function deriveSignals(concepts: string[], category: CategoryId): SignalId[] {
  const c = new Set(concepts);
  const has = (...ids: string[]) => ids.some((i) => c.has(i));
  const s = new Set<SignalId>();
  const problem = has('delay', 'missed', 'waiting');
  if (has('bus', 'transport') && (problem || category === 'transport')) s.add('transport_disruption');
  if (has('accommodation', 'arrival') && has('delay') && !has('hvac', 'power')) s.add('late_arrival');
  if (has('meal') && has('missed', 'delay')) s.add('meal_missed');
  if (has('meal') && has('quality')) s.add('meal_quality');
  if (has('waiting')) s.add('prolonged_waiting');
  if (has('heat')) s.add('heat_exposure');
  if (has('schedule') && (has('delay', 'missed') || category === 'organization')) s.add('schedule_slip');
  if (has('hvac', 'power')) s.add('hvac_failure');
  if (has('readiness') || (has('accommodation') && has('luggage'))) s.add('housing_not_ready');
  if (has('cleaning', 'toilets')) s.add('sanitation_failure');
  if ((has('communication') && (has('no_response', 'missed') || category === 'communication')) || has('no_response'))
    s.add('comms_failure');
  if (has('crowding')) s.add('crowding');
  if (has('health')) s.add('health_risk');
  if (has('water') && has('missed', 'delay', 'heat')) s.add('water_shortage');
  if (s.size === 0 && category) {
    // Fall back on the CRM category so every complaint has at least one signal.
    const fallback: Record<CategoryId, SignalId> = {
      transport: 'transport_disruption',
      housing: 'housing_not_ready',
      catering: 'meal_quality',
      cleaning: 'sanitation_failure',
      field: 'prolonged_waiting',
      communication: 'comms_failure',
      organization: 'schedule_slip',
    };
    s.add(fallback[category]);
  }
  return [...s].sort();
}

/** Whether the text itself (not only the CRM category) yields an operational signal. */
export function hasTextSignal(concepts: string[]): boolean {
  return deriveSignals(concepts, undefined as unknown as CategoryId).length > 0;
}

export interface CausalEdge {
  from: SignalId;
  to: SignalId;
  explanation: string;
}

export const CAUSAL_EDGES: CausalEdge[] = [
  { from: 'transport_disruption', to: 'late_arrival', explanation: 'تأخر الحافلات يؤخر وصول المجموعة إلى السكن' },
  { from: 'transport_disruption', to: 'meal_missed', explanation: 'تأخر وصول المجموعة قد يفوّت موعد توزيع الوجبات' },
  { from: 'transport_disruption', to: 'prolonged_waiting', explanation: 'عدم وصول الحافلة يطيل انتظار الحجاج في نقاط التجمع' },
  { from: 'transport_disruption', to: 'schedule_slip', explanation: 'تأخر النقل يربك مواعيد التحرك التالية للمجموعة' },
  { from: 'transport_disruption', to: 'heat_exposure', explanation: 'الانتظار في نقاط التجمع المكشوفة يعرض الحجاج للشمس' },
  { from: 'late_arrival', to: 'meal_missed', explanation: 'الوصول المتأخر للسكن يتعارض مع جدول الإعاشة' },
  { from: 'late_arrival', to: 'schedule_slip', explanation: 'تأخر الوصول ينعكس على مواعيد المراحل التالية' },
  { from: 'prolonged_waiting', to: 'heat_exposure', explanation: 'الانتظار الطويل في الخارج يزيد التعرض للحرارة' },
  { from: 'prolonged_waiting', to: 'health_risk', explanation: 'الانتظار الطويل يرفع مخاطر الإجهاد لدى كبار السن' },
  { from: 'heat_exposure', to: 'health_risk', explanation: 'الحرارة المرتفعة ترفع مخاطر الإجهاد الحراري' },
  { from: 'hvac_failure', to: 'heat_exposure', explanation: 'تعطل التكييف يرفع الحرارة داخل الخيام' },
  { from: 'hvac_failure', to: 'health_risk', explanation: 'تعطل التكييف يهدد صحة كبار السن والمرضى' },
  { from: 'hvac_failure', to: 'water_shortage', explanation: 'ارتفاع الحرارة يزيد الطلب على مياه الشرب الباردة' },
  { from: 'housing_not_ready', to: 'prolonged_waiting', explanation: 'عدم جاهزية السكن يبقي الحجاج في الانتظار' },
  { from: 'housing_not_ready', to: 'sanitation_failure', explanation: 'السكن غير المجهز يظهر غالبًا مع قصور في النظافة' },
  { from: 'meal_missed', to: 'crowding', explanation: 'اضطراب توزيع الوجبات يسبب تكدسًا عند نقاط التوزيع' },
  { from: 'meal_missed', to: 'comms_failure', explanation: 'تغيير مواعيد الوجبات دون إبلاغ يولد شكاوى تواصل' },
  { from: 'meal_quality', to: 'meal_missed', explanation: 'خلل التوريد يظهر كتأخر وكقصور في الجودة' },
  { from: 'comms_failure', to: 'schedule_slip', explanation: 'غياب المعلومات يربك مواعيد التحرك' },
  { from: 'comms_failure', to: 'prolonged_waiting', explanation: 'عدم إبلاغ الحجاج بالتغييرات يطيل انتظارهم' },
  { from: 'comms_failure', to: 'transport_disruption', explanation: 'عدم التنسيق مع المرشد قد يفوت على المجموعة الحافلة' },
  { from: 'sanitation_failure', to: 'health_risk', explanation: 'قصور النظافة يرفع المخاطر الصحية' },
  { from: 'water_shortage', to: 'sanitation_failure', explanation: 'نقص المياه يؤثر على نظافة دورات المياه' },
  { from: 'crowding', to: 'prolonged_waiting', explanation: 'التكدس يطيل زمن الانتظار' },
  { from: 'crowding', to: 'schedule_slip', explanation: 'الازدحام يؤخر تنفيذ جدول التفويج' },
];

export interface ServiceLink {
  strength: number;
  explanation?: string;
  from?: SignalId;
  to?: SignalId;
}

/** Strength of the operational dependency between two signal sets (0..1). */
export function serviceLink(a: SignalId[], b: SignalId[]): ServiceLink {
  const shared = a.find((x) => b.includes(x));
  if (shared) return { strength: 1, explanation: `الشكويان تعكسان الحدث التشغيلي نفسه: ${SIGNAL_LABELS[shared]}`, from: shared, to: shared };
  for (const e of CAUSAL_EDGES) {
    if ((a.includes(e.from) && b.includes(e.to)) || (b.includes(e.from) && a.includes(e.to))) {
      return { strength: 0.9, explanation: e.explanation, from: e.from, to: e.to };
    }
  }
  // two-hop dependency
  for (const e1 of CAUSAL_EDGES) {
    if (!a.includes(e1.from) && !b.includes(e1.from)) continue;
    for (const e2 of CAUSAL_EDGES) {
      if (e2.from !== e1.to) continue;
      const fwd = a.includes(e1.from) && b.includes(e2.to);
      const back = b.includes(e1.from) && a.includes(e2.to);
      if (fwd || back) {
        return {
          strength: 0.5,
          explanation: `علاقة غير مباشرة: ${SIGNAL_LABELS[e1.from]} ← ${SIGNAL_LABELS[e1.to]} ← ${SIGNAL_LABELS[e2.to]}`,
          from: e1.from,
          to: e2.to,
        };
      }
    }
  }
  return { strength: 0 };
}

/**
 * Root-cause hypothesis generation.
 * Finds the "upstream" operational signal that explains the largest share of
 * the cluster through the service-dependency graph, then produces a primary
 * hypothesis, alternative hypotheses and the data still needed to verify it.
 * Hypotheses are always phrased as "محتمل" and start in status `proposed`.
 */
import type { Complaint, EvidenceBand, OperationalRecord, RootCauseHypothesis } from '@/types/domain';
import { CAUSAL_EDGES, SIGNAL_CATEGORY, SIGNAL_LABELS, type SignalId } from './concepts';
import type { EngineContext } from './context';
import { describeRecord } from './relationship';

interface Template {
  title: (g: string, loc: string) => string;
  cause: string;
  alternatives: string[];
  verification: string[];
}

const CONSEQUENCE: Partial<Record<SignalId, string>> = {
  late_arrival: 'تأخر الوصول إلى السكن',
  meal_missed: 'فوات مواعيد الإعاشة',
  prolonged_waiting: 'زيادة مدة انتظار الحجاج',
  heat_exposure: 'تعرض الحجاج للحرارة',
  schedule_slip: 'اضطراب مواعيد التحرك',
  health_risk: 'مخاطر صحية على كبار السن',
  sanitation_failure: 'قصور في النظافة',
  water_shortage: 'نقص في المياه',
  crowding: 'تكدس عند نقاط الخدمة',
  comms_failure: 'شكاوى في التواصل والمعلومات',
  transport_disruption: 'اضطراب في حركة النقل',
};

export const TEMPLATES: Partial<Record<SignalId, Template>> = {
  transport_disruption: {
    title: (g, l) => `تأخر حركة النقل للمجموعة ${g} في ${l}`,
    cause: 'خلل محتمل في تنظيم حركة النقل',
    alternatives: [
      'ازدحام مروري على الطرق المؤدية إلى الموقع خارج سيطرة مقدم الخدمة',
      'نقص في عدد الحافلات المخصصة للمجموعة مقارنة بعدد الحجاج',
      'خطأ في جدولة المجموعة لدى مقدم الخدمة أو تعارض مع جدول التفويج',
    ],
    verification: [
      'سجل تتبع الحافلات للرحلة المعنية',
      'إفادة مشرف النقل في نقطة التجمع',
      'جدول التفويج المعتمد للمجموعة',
      'حالة الحركة المرورية على الطرق في الفترة نفسها',
    ],
  },
  meal_missed: {
    title: (_g, l) => `خلل في تنسيق توزيع الوجبات في ${l}`,
    cause: 'خلل محتمل في تنسيق توزيع الوجبات',
    alternatives: ['تأخر توريد الوجبات من المطبخ المركزي', 'نقص في الكميات مقارنة بأعداد الحجاج الفعلية', 'نقص في عدد العاملين بنقاط التوزيع'],
    verification: ['سجل توريد الوجبات', 'كشف أعداد الحجاج في الموقع', 'إفادة مراقب الإعاشة'],
  },
  meal_quality: {
    title: (_g, l) => `قصور في جودة الوجبات في ${l}`,
    cause: 'قصور محتمل في سلسلة توريد الوجبات وحفظها',
    alternatives: ['تأخر النقل من المطبخ المركزي', 'خلل في التخزين المبرد'],
    verification: ['سجل درجات حرارة الحفظ', 'زمن خروج الوجبات من المطبخ'],
  },
  hvac_failure: {
    title: (_g, l) => `تعطل خدمات التكييف في ${l}`,
    cause: 'تعطل محتمل في منظومة التكييف أو الكهرباء',
    alternatives: ['حمل زائد على لوحة الكهرباء في ساعات الذروة', 'تأخر الصيانة الدورية لوحدات التكييف', 'انقطاع خارجي في التيار الكهربائي'],
    verification: ['بلاغات الصيانة للمخيم', 'قراءات لوحة الكهرباء', 'إفادة مشرف المخيم'],
  },
  housing_not_ready: {
    title: (_g, l) => `تأخر تجهيز السكن في ${l}`,
    cause: 'تأخر محتمل في تجهيز وتسليم السكن',
    alternatives: ['تأخر خروج النزلاء السابقين', 'نقص في فرق التنظيف والتجهيز', 'خطأ في توزيع الغرف على المجموعات'],
    verification: ['سجل تسليم الغرف', 'كشف التسكين المعتمد', 'إفادة مشرف السكن'],
  },
  sanitation_failure: {
    title: (_g, l) => `قصور في النظافة في مواقع مترابطة حول ${l}`,
    cause: 'قصور محتمل في تنفيذ جولات النظافة لدى مقدم الخدمة',
    alternatives: ['ضغط استخدام يفوق الطاقة التصميمية لدورات المياه', 'انقطاع في إمداد المياه'],
    verification: ['جدول جولات النظافة الفعلي', 'سجل إمداد المياه', 'تقارير المراقبين'],
  },
  comms_failure: {
    title: (g, _l) => `انقطاع التواصل مع مرشد المجموعة ${g}`,
    cause: 'انقطاع محتمل في قناة التواصل بين المجموعة ومرشدها',
    alternatives: ['تغيير رقم التواصل دون تحديث البيانات', 'ضغط اتصالات يفوق قدرة المرشد'],
    verification: ['بيانات التواصل المسجلة لدى مقدم الخدمة', 'سجل الاتصالات'],
  },
  crowding: {
    title: (_g, l) => `ازدحام في مسارات التفويج حول ${l}`,
    cause: 'تزامن محتمل في أوقات تفويج عدة مجموعات',
    alternatives: ['إغلاق مؤقت لأحد المسارات', 'عدم التزام بعض المجموعات بالمواعيد'],
    verification: ['جدول التفويج المعتمد', 'بيانات كثافة الحشود'],
  },
  schedule_slip: {
    title: (g, l) => `اضطراب مواعيد التحرك للمجموعة ${g} في ${l}`,
    cause: 'خلل محتمل في الجدول التشغيلي للمجموعة',
    alternatives: ['تأخر في خدمة سابقة أثّر على المواعيد', 'عدم إبلاغ الحجاج بالجدول المحدث'],
    verification: ['الجدول التشغيلي المعتمد', 'إفادة المرشد'],
  },
};

const FALLBACK: Template = {
  title: (_g, l) => `مشكلة تشغيلية مشتركة في ${l}`,
  cause: 'سبب تشغيلي مشترك لم يُحدد بعد',
  alternatives: ['تزامن عرضي لشكاوى غير مرتبطة'],
  verification: ['مراجعة ميدانية للموقع'],
};

const RECORD_ROOT: Record<OperationalRecord['type'], SignalId> = {
  bus_trip: 'transport_disruption',
  meal_distribution: 'meal_missed',
  hvac: 'hvac_failure',
  housing_readiness: 'housing_not_ready',
  cleaning_round: 'sanitation_failure',
};

/** Signals reachable from `from` through the dependency graph, with hop distance. */
function reachable(from: SignalId, present: Set<SignalId>): Map<SignalId, number> {
  const seen = new Map<SignalId, number>([[from, 0]]);
  const queue: SignalId[] = [from];
  while (queue.length) {
    const s = queue.shift()!;
    for (const e of CAUSAL_EDGES)
      if (e.from === s && present.has(e.to) && !seen.has(e.to)) {
        seen.set(e.to, seen.get(s)! + 1);
        queue.push(e.to);
      }
  }
  return seen;
}

export interface HypothesisResult {
  root: SignalId;
  title: string;
  hypotheses: RootCauseHypothesis[];
  consequences: SignalId[];
}

export function generateHypotheses(
  complaints: Complaint[],
  records: OperationalRecord[],
  avgScore: number,
  ctx: EngineContext,
  groupLabel: string,
  locationLabel: string,
  idPrefix: string,
): HypothesisResult {
  const perComplaint = complaints.map((c) => new Set(ctx.profile(c).signals));
  const present = new Set<SignalId>(perComplaint.flatMap((s) => [...s]));
  const recordRoots = new Set(records.map((r) => RECORD_ROOT[r.type]));

  const candidates = [...present].map((s) => {
    const reach = reachable(s, present);
    const explained = perComplaint.filter((sigs) => [...sigs].some((x) => reach.has(x))).length;
    const incoming = CAUSAL_EDGES.filter((e) => e.to === s && present.has(e.from)).length;
    const first = Math.min(...complaints.filter((_, i) => perComplaint[i].has(s)).map((c) => Date.parse(c.createdAt)));
    return { s, reach, explained, incoming, supported: recordRoots.has(s), first, templated: Boolean(TEMPLATES[s]) };
  });
  candidates.sort(
    (a, b) =>
      b.explained - a.explained ||
      Number(b.supported) - Number(a.supported) ||
      Number(b.templated) - Number(a.templated) ||
      a.incoming - b.incoming ||
      a.first - b.first,
  );
  const top = candidates[0];
  const root = top.s;
  const tpl = TEMPLATES[root] ?? FALLBACK;

  const ORDER: SignalId[] = ['late_arrival', 'meal_missed', 'prolonged_waiting', 'crowding', 'heat_exposure', 'health_risk', 'schedule_slip', 'sanitation_failure', 'water_shortage', 'comms_failure', 'transport_disruption'];
  const consequences = [...top.reach.keys()]
    .filter((s) => s !== root)
    .sort((a, b) => top.reach.get(a)! - top.reach.get(b)! || ORDER.indexOf(a) - ORDER.indexOf(b));
  const parts: string[] = [];
  const has = (s: SignalId) => consequences.includes(s);
  if (has('late_arrival') && has('meal_missed')) parts.push('تأخر الوصول إلى السكن والإعاشة');
  else {
    if (has('late_arrival')) parts.push(CONSEQUENCE.late_arrival!);
    if (has('meal_missed')) parts.push(CONSEQUENCE.meal_missed!);
  }
  for (const s of consequences)
    if (s !== 'late_arrival' && s !== 'meal_missed' && CONSEQUENCE[s] && !(s === 'heat_exposure' && has('prolonged_waiting'))) parts.push(CONSEQUENCE[s]!);
  const effects = parts.slice(0, 2);
  const statement = effects.length ? `${tpl.cause} تسبب في ${effects.join(' و')}.` : `${tpl.cause}.`;

  const band: EvidenceBand = top.supported && avgScore >= 0.7 ? 'strong' : avgScore >= 0.62 || top.supported ? 'moderate' : 'weak';
  const supporting = [
    `${top.explained} من ${complaints.length} شكاوى يفسرها هذا السبب عبر علاقات الخدمات`,
    ...[...new Set(complaints.map((c) => c.category))].length > 1
      ? [`الشكاوى تمتد عبر ${new Set(complaints.map((c) => c.category)).size} تصنيفات مختلفة يربطها السبب نفسه`]
      : [],
    ...records.filter((r) => RECORD_ROOT[r.type] === root).map((r) => `بيانات تشغيلية (تجريبية): ${describeRecord(r, ctx)}`),
  ];

  const hypotheses: RootCauseHypothesis[] = [
    {
      id: `${idPrefix}-H1`,
      statement,
      upstreamCategory: SIGNAL_CATEGORY[root],
      isPrimary: true,
      band,
      supporting,
      verificationNeeded: tpl.verification,
      status: 'proposed',
    },
    ...tpl.alternatives.map((alt, i) => ({
      id: `${idPrefix}-H${i + 2}`,
      statement: alt,
      upstreamCategory: SIGNAL_CATEGORY[root],
      isPrimary: false,
      band: 'weak' as EvidenceBand,
      supporting: ['سبب بديل يتسق مع الأعراض نفسها ويحتاج إلى بيانات إضافية للتمييز'],
      verificationNeeded: tpl.verification.slice(0, 2),
      status: 'proposed' as const,
    })),
  ];
  // A second strong root (different upstream) is offered as an alternative too
  const second = candidates.find((c) => c.s !== root && c.explained >= 2 && c.incoming === 0 && TEMPLATES[c.s]);
  if (second)
    hypotheses.push({
      id: `${idPrefix}-H${hypotheses.length + 1}`,
      statement: `${TEMPLATES[second.s]!.cause} (${SIGNAL_LABELS[second.s]}) بشكل مستقل عن السبب الأول`,
      upstreamCategory: SIGNAL_CATEGORY[second.s],
      isPrimary: false,
      band: 'weak',
      supporting: [`${second.explained} شكاوى تتسق مع هذا السبب`],
      verificationNeeded: TEMPLATES[second.s]!.verification.slice(0, 2),
      status: 'proposed',
    });

  return { root, title: tpl.title(groupLabel, locationLabel), hypotheses, consequences };
}

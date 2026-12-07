/**
 * Synthetic operational data (bus trips, meal distribution, maintenance,
 * housing readiness, cleaning rounds). Providers are fictional.
 */
import type { OperationalRecord } from '@/types/domain';
import { riyadh } from '@/utils/time';

export const PROVIDERS = {
  transportA: 'مقدم خدمة النقل «أ» (افتراضي)',
  transportB: 'مقدم خدمة النقل «ب» (افتراضي)',
  cateringA: 'مقدم خدمة الإعاشة «أ» (افتراضي)',
  cateringB: 'مقدم خدمة الإعاشة «ب» (افتراضي)',
  maintenance: 'مقاول الصيانة «م» (افتراضي)',
  housing: 'مشغل السكن «س» (افتراضي)',
  cleaning: 'مقدم خدمة النظافة «ن» (افتراضي)',
};

type R = Omit<OperationalRecord, 'delayMinutes'> & { delayMinutes?: number };
const rec = (r: R): OperationalRecord => {
  if (r.actualAt && r.delayMinutes === undefined) {
    const d = Math.round((Date.parse(r.actualAt) - Date.parse(r.scheduledAt)) / 60000);
    return { ...r, delayMinutes: d > 0 ? d : undefined };
  }
  return r;
};

export const OPERATIONAL_RECORDS: OperationalRecord[] = [
  // --- main scenario: Mina, group MN-112, 28 May -----------------------
  rec({
    id: 'BUS-0528-112',
    type: 'bus_trip',
    groupId: 'MN-112',
    locationId: 'mina-a112',
    provider: PROVIDERS.transportA,
    scheduledAt: riyadh('2026-05-28', '11:00'),
    actualAt: riyadh('2026-05-28', '12:25'),
    status: 'delayed',
    description: 'رحلة الحافلة من محطة الحافلات الشمالية إلى المخيم',
  }),
  rec({
    id: 'MEAL-0528-112',
    type: 'meal_distribution',
    groupId: 'MN-112',
    locationId: 'mina-a112',
    provider: PROVIDERS.cateringA,
    scheduledAt: riyadh('2026-05-28', '12:00'),
    status: 'missed',
    description: 'توزيع وجبة الغداء — تعذر التسليم لعدم وجود المجموعة في المخيم',
  }),
  rec({
    id: 'BUS-0528-118',
    type: 'bus_trip',
    groupId: 'MN-118',
    locationId: 'mina-a118',
    provider: PROVIDERS.transportB,
    scheduledAt: riyadh('2026-05-28', '11:15'),
    actualAt: riyadh('2026-05-28', '11:18'),
    status: 'on_time',
    description: 'رحلة الحافلة من محطة الحافلات الشمالية إلى المخيم',
  }),
  rec({
    id: 'MEAL-0528-118',
    type: 'meal_distribution',
    groupId: 'MN-118',
    locationId: 'mina-a118',
    provider: PROVIDERS.cateringA,
    scheduledAt: riyadh('2026-05-28', '12:00'),
    actualAt: riyadh('2026-05-28', '12:05'),
    status: 'ok',
    description: 'توزيع وجبة الغداء',
  }),
  // earlier delay of the same group (different event, 26 May)
  rec({
    id: 'BUS-0526-112',
    type: 'bus_trip',
    groupId: 'MN-112',
    locationId: 'mina-a112',
    provider: PROVIDERS.transportA,
    scheduledAt: riyadh('2026-05-26', '06:30'),
    actualAt: riyadh('2026-05-26', '07:10'),
    status: 'delayed',
    description: 'رحلة الحافلة من المخيم إلى عرفات',
  }),
  // --- Arafat meals, 26 May -------------------------------------------
  rec({
    id: 'MEAL-0526-AR07',
    type: 'meal_distribution',
    groupId: 'AR-07',
    locationId: 'arafat-07',
    provider: PROVIDERS.cateringB,
    scheduledAt: riyadh('2026-05-26', '11:30'),
    actualAt: riyadh('2026-05-26', '13:05'),
    status: 'delayed',
    description: 'توريد وجبة الغداء من المطبخ المركزي إلى المخيم',
  }),
  rec({
    id: 'MEAL-0526-AR15',
    type: 'meal_distribution',
    groupId: 'AR-15',
    locationId: 'arafat-15',
    provider: PROVIDERS.cateringA,
    scheduledAt: riyadh('2026-05-26', '11:30'),
    actualAt: riyadh('2026-05-26', '11:35'),
    status: 'ok',
    description: 'توريد وجبة الغداء',
  }),
  rec({
    id: 'BUS-0526-AR15',
    type: 'bus_trip',
    groupId: 'AR-15',
    locationId: 'arafat-15',
    provider: PROVIDERS.transportB,
    scheduledAt: riyadh('2026-05-26', '06:00'),
    actualAt: riyadh('2026-05-26', '06:35'),
    status: 'delayed',
    description: 'رحلة الحافلة من منى إلى عرفات',
  }),
  // --- Mina camp C-34 HVAC, 25 May ------------------------------------
  rec({
    id: 'HVAC-0525-C34',
    type: 'hvac',
    groupId: 'MN-034',
    locationId: 'mina-c34',
    provider: PROVIDERS.maintenance,
    scheduledAt: riyadh('2026-05-25', '13:40'),
    status: 'fault',
    description: 'بلاغ صيانة: فصل لوحة كهرباء تغذي وحدات التكييف في القطاع الشرقي من المخيم',
  }),
  // --- Aziziyah housing readiness, 24 May -----------------------------
  rec({
    id: 'HOUS-0524-17',
    type: 'housing_readiness',
    groupId: 'MK-017',
    locationId: 'aziziyah-17',
    provider: PROVIDERS.housing,
    scheduledAt: riyadh('2026-05-24', '14:00'),
    actualAt: riyadh('2026-05-24', '18:30'),
    status: 'delayed',
    description: 'تسليم الغرف للمجموعة',
  }),
  // --- Muzdalifah cleaning rounds, 26–27 May ---------------------------
  ...['MZ-03', 'MZ-05', 'MZ-09'].map((g, i) =>
    rec({
      id: `CLN-0526-${g}`,
      type: 'cleaning_round',
      groupId: g,
      locationId: i === 0 ? 'muz-n1' : 'muz-n2',
      provider: PROVIDERS.cleaning,
      scheduledAt: riyadh('2026-05-26', '21:00'),
      status: 'missed',
      description: 'جولة تنظيف دورات المياه ونقاط النفايات — لم تُسجل',
    }),
  ),
  rec({
    id: 'CLN-0528-C34',
    type: 'cleaning_round',
    groupId: 'MN-034',
    locationId: 'mina-c34',
    provider: PROVIDERS.cleaning,
    scheduledAt: riyadh('2026-05-28', '07:00'),
    actualAt: riyadh('2026-05-28', '07:10'),
    status: 'ok',
    description: 'جولة تنظيف دورات المياه',
  }),
  // --- Kudai station, 27 May (different event from the Mina scenario) --
  rec({
    id: 'BUS-0527-K08',
    type: 'bus_trip',
    groupId: 'MK-008',
    locationId: 'kudai',
    provider: PROVIDERS.transportB,
    scheduledAt: riyadh('2026-05-27', '07:45'),
    actualAt: riyadh('2026-05-27', '08:05'),
    status: 'delayed',
    description: 'رحلة الحافلة من كدي إلى منى',
  }),
];

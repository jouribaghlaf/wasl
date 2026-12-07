import type { SiteLocation } from '@/types/domain';

/**
 * Demo sites. Coordinates are approximate positions in Makkah and the holy
 * sites; camp/building codes are FICTIONAL and do not refer to real camps.
 */
export const LOCATIONS: SiteLocation[] = [
  { id: 'mina-a112', name: 'منى — المخيم أ-112', area: 'mina', lat: 21.4148, lng: 39.8905 },
  { id: 'mina-a118', name: 'منى — المخيم أ-118', area: 'mina', lat: 21.4139, lng: 39.8921 },
  { id: 'mina-c34', name: 'منى — المخيم ج-34', area: 'mina', lat: 21.4182, lng: 39.8822 },
  { id: 'mina-bus-north', name: 'منى — محطة الحافلات الشمالية', area: 'mina', lat: 21.4196, lng: 39.8968 },
  { id: 'jamarat', name: 'منشأة الجمرات', area: 'mina', lat: 21.4226, lng: 39.8727 },
  { id: 'muz-n1', name: 'مزدلفة — القطاع الشمالي (1)', area: 'muzdalifah', lat: 21.3885, lng: 39.9298 },
  { id: 'muz-n2', name: 'مزدلفة — القطاع الشمالي (2)', area: 'muzdalifah', lat: 21.3868, lng: 39.9330 },
  { id: 'muz-s', name: 'مزدلفة — القطاع الجنوبي', area: 'muzdalifah', lat: 21.3792, lng: 39.9431 },
  { id: 'arafat-07', name: 'عرفات — المخيم ع-07', area: 'arafat', lat: 21.3561, lng: 39.9808 },
  { id: 'arafat-15', name: 'عرفات — المخيم ع-15', area: 'arafat', lat: 21.3528, lng: 39.9861 },
  { id: 'aziziyah-17', name: 'العزيزية — مبنى السكن 17', area: 'makkah', lat: 21.4087, lng: 39.862 },
  { id: 'aziziyah-23', name: 'العزيزية — مبنى السكن 23', area: 'makkah', lat: 21.4123, lng: 39.8668 },
  { id: 'haram-ajyad', name: 'المسجد الحرام — منطقة أجياد', area: 'makkah', lat: 21.4189, lng: 39.8267 },
  { id: 'kudai', name: 'كدي — محطة النقل', area: 'makkah', lat: 21.3976, lng: 39.8346 },
];

export const AREA_LABELS: Record<SiteLocation['area'], string> = {
  mina: 'منى',
  arafat: 'عرفات',
  muzdalifah: 'مزدلفة',
  makkah: 'مكة المكرمة',
};

/** Fictional operational groups per site, used for standalone complaints. */
export const SITE_GROUPS: Record<string, string[]> = {
  'mina-a112': ['MN-112', 'MN-113'],
  'mina-a118': ['MN-118', 'MN-119'],
  'mina-c34': ['MN-034', 'MN-035'],
  'mina-bus-north': ['MN-112', 'MN-118', 'MN-201'],
  jamarat: ['JM-21', 'JM-22', 'JM-30'],
  'muz-n1': ['MZ-03', 'MZ-04'],
  'muz-n2': ['MZ-05', 'MZ-09'],
  'muz-s': ['MZ-12', 'MZ-14'],
  'arafat-07': ['AR-07', 'AR-08'],
  'arafat-15': ['AR-15', 'AR-16'],
  'aziziyah-17': ['MK-017', 'MK-018'],
  'aziziyah-23': ['MK-044', 'MK-031'],
  'haram-ajyad': ['MK-052', 'MK-060'],
  kudai: ['MK-008', 'MK-009'],
};

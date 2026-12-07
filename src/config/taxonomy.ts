import type { CategoryId, EvidenceBand, IssueStatus, Priority, RecommendationStatus, RoleId } from '@/types/domain';

export const CATEGORIES: Record<
  CategoryId,
  { label: string; color: string; icon: string; agency: string; service: string; subcategories: string[] }
> = {
  transport: {
    label: 'النقل',
    color: '#6B3FB0',
    icon: 'Bus',
    agency: 'إدارة النقل والتفويج',
    service: 'خدمة النقل والترددية',
    subcategories: ['تأخر الحافلات', 'عدم وصول الحافلة', 'ازدحام نقاط التجمع', 'سلوك السائق'],
  },
  housing: {
    label: 'السكن',
    color: '#0891B2',
    icon: 'BedDouble',
    agency: 'إدارة السكن والمخيمات',
    service: 'خدمة السكن والإيواء',
    subcategories: ['تأخر الدخول للسكن', 'جاهزية الغرف', 'التكييف والكهرباء', 'الأمتعة'],
  },
  catering: {
    label: 'الإعاشة',
    color: '#C2410C',
    icon: 'UtensilsCrossed',
    agency: 'إدارة الإعاشة',
    service: 'خدمة الإعاشة والتغذية',
    subcategories: ['عدم استلام الوجبة', 'تأخر الوجبات', 'جودة الوجبات', 'مياه الشرب'],
  },
  cleaning: {
    label: 'النظافة',
    color: '#2563EB',
    icon: 'Sparkles',
    agency: 'إدارة النظافة والإصحاح',
    service: 'خدمة النظافة ودورات المياه',
    subcategories: ['دورات المياه', 'تراكم النفايات', 'نظافة الخيام', 'الروائح'],
  },
  field: {
    label: 'الخدمات الميدانية',
    color: '#15803D',
    icon: 'Users',
    agency: 'الفرق الميدانية',
    service: 'الخدمات الميدانية والإرشاد',
    subcategories: ['الانتظار في الشمس', 'كبار السن', 'التوجيه والإرشاد', 'الإسعاف والرعاية'],
  },
  communication: {
    label: 'التواصل',
    color: '#DB2777',
    icon: 'PhoneCall',
    agency: 'مركز خدمات المستفيدين',
    service: 'التواصل والإبلاغ',
    subcategories: ['عدم الرد', 'نقص المعلومات', 'تعارض التعليمات', 'اللغة'],
  },
  organization: {
    label: 'التنظيم',
    color: '#A16207',
    icon: 'CalendarClock',
    agency: 'إدارة التنظيم والجدولة',
    service: 'التنظيم والجدولة التشغيلية',
    subcategories: ['مواعيد التحرك', 'التفويج', 'الازدحام', 'تعارض الجداول'],
  },
};

export const CATEGORY_IDS = Object.keys(CATEGORIES) as CategoryId[];

export const PRIORITIES: Record<Priority, { label: string; tone: string; rank: number }> = {
  critical: { label: 'حرجة', tone: 'danger', rank: 4 },
  high: { label: 'عالية', tone: 'warning', rank: 3 },
  medium: { label: 'متوسطة', tone: 'info', rank: 2 },
  low: { label: 'منخفضة', tone: 'neutral', rank: 1 },
};

export const ISSUE_STATUSES: Record<IssueStatus, { label: string; tone: string; step: number }> = {
  new: { label: 'مكتشفة حديثًا', tone: 'violet', step: 1 },
  pending_verification: { label: 'بانتظار التحقق', tone: 'warning', step: 2 },
  confirmed: { label: 'مؤكدة', tone: 'info', step: 3 },
  pending_approval: { label: 'بانتظار اعتماد التوصيات', tone: 'warning', step: 4 },
  in_progress: { label: 'قيد المعالجة', tone: 'info', step: 5 },
  monitoring: { label: 'تحت المتابعة', tone: 'teal', step: 6 },
  resolved: { label: 'تمت المعالجة', tone: 'success', step: 7 },
};

export const REC_STATUSES: Record<RecommendationStatus, { label: string; tone: string }> = {
  proposed: { label: 'مقترحة', tone: 'violet' },
  approved: { label: 'معتمدة', tone: 'success' },
  rejected: { label: 'مرفوضة', tone: 'danger' },
  info_requested: { label: 'بانتظار معلومات', tone: 'warning' },
  assigned: { label: 'مسندة', tone: 'info' },
  in_progress: { label: 'قيد التنفيذ', tone: 'info' },
  completed: { label: 'مكتملة', tone: 'teal' },
};

export const BANDS: Record<EvidenceBand, { label: string; tone: string; bars: number }> = {
  strong: { label: 'أدلة قوية', tone: 'success', bars: 3 },
  moderate: { label: 'أدلة متوسطة', tone: 'warning', bars: 2 },
  weak: { label: 'أدلة ضعيفة', tone: 'neutral', bars: 1 },
};

export const ANALYSIS_STATUSES = {
  pending: { label: 'بانتظار التحليل', tone: 'neutral' },
  linked: { label: 'مرتبطة بمشكلة', tone: 'violet' },
  standalone: { label: 'مستقلة', tone: 'neutral' },
  needs_review: { label: 'تحتاج مراجعة بشرية', tone: 'warning' },
} as const;

export const COMPLAINT_STATUSES = {
  new: { label: 'جديدة', tone: 'violet' },
  in_progress: { label: 'قيد المعالجة', tone: 'info' },
  resolved: { label: 'تمت المعالجة', tone: 'success' },
  closed: { label: 'مغلقة', tone: 'neutral' },
} as const;

export const ROLES: Record<RoleId, { label: string; description: string; permissions: Permission[] }> = {
  agent: {
    label: 'موظف خدمات المستفيدين',
    description: 'يسجل الشكاوى ويعدل بياناتها ويطلع على نتائج التحليل.',
    permissions: ['complaint.create', 'complaint.edit', 'complaint.analyze'],
  },
  supervisor: {
    label: 'مشرف العمليات',
    description: 'يتحقق من العلاقات والمشكلات ويسند الإجراءات ويتابع تنفيذها.',
    permissions: [
      'complaint.create',
      'complaint.edit',
      'complaint.analyze',
      'relationship.review',
      'issue.edit',
      'issue.assign',
      'recommendation.edit',
      'recommendation.execute',
    ],
  },
  decision_maker: {
    label: 'مسؤول اتخاذ القرار',
    description: 'يعتمد التوصيات أو يرفضها ويؤكد إغلاق المشكلات.',
    permissions: [
      'complaint.create',
      'complaint.edit',
      'complaint.analyze',
      'relationship.review',
      'issue.edit',
      'issue.assign',
      'issue.close',
      'recommendation.edit',
      'recommendation.decide',
      'recommendation.execute',
      'settings.manage',
    ],
  },
};

export type Permission =
  | 'complaint.create'
  | 'complaint.edit'
  | 'complaint.analyze'
  | 'relationship.review'
  | 'issue.edit'
  | 'issue.assign'
  | 'issue.close'
  | 'recommendation.edit'
  | 'recommendation.decide'
  | 'recommendation.execute'
  | 'settings.manage';

export const can = (role: RoleId, p: Permission) => ROLES[role].permissions.includes(p);

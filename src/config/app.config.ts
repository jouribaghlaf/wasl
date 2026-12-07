/**
 * Central product configuration. Change the name, taglines, logo paths,
 * brand colours and team here — every screen and export reads from this file.
 */
export const appConfig = {
  name: { ar: 'وَصْل', en: 'WASL', plainAr: 'وصل' },
  repository: 'wasl-hajj-intelligence',
  tagline: 'نربط الشكاوى، لنكتشف المشكلة، ونصل إلى الحل.',
  slogan: 'شكاوى متعددة، مشكلة مشتركة، معالجة موحدة.',
  track: 'ذكاء التشغيل وتكامل منظومة الحج والعمرة',
  hackathon: 'هاكاثون عِلم',
  disclaimer:
    'نموذج أولي مستقل مقدم لهاكاثون عِلم. ليس منتجًا رسميًا لشركة عِلم ولا لوزارة الحج والعمرة. جميع البيانات افتراضية وجميع الإجراءات محاكاة.',
  logos: {
    product: 'assets/logos/wasl-logo.svg',
    productMark: 'assets/logos/wasl-mark.svg',
    /**
     * Official Elm logo, used only to signal hackathon participation.
     * The sandbox could not reach elm.sa, so no file is bundled. Drop the
     * official file at public/assets/logos/elm-logo.svg and set this path.
     */
    hackathonPartner: null as string | null,
  },
  /** Brand tokens — mirrored as CSS variables in src/styles/index.css */
  colors: {
    primary: '#4F2A84',
    primaryStrong: '#3A1D63',
    primarySoft: '#EFE9F8',
    accent: '#00A19A',
    ink: '#1D1630',
  },
  team: [
    {
      name: 'جوري ماجد بغلف',
      specialty: 'الذكاء الاصطناعي',
      title: 'قائد الفريق',
      role: 'قيادة المشروع وإدارة المنتج وتحليل الاحتياجات التشغيلية',
    },
    {
      name: 'رفال أحمد زين الدين',
      specialty: 'الذكاء الاصطناعي',
      title: 'عضو الفريق',
      role: 'تطوير محرك الذكاء الاصطناعي والتحليل الدلالي',
    },
    {
      name: 'غدير سامي نفادي',
      specialty: 'الذكاء الاصطناعي',
      title: 'عضو الفريق',
      role: 'تحليل البيانات واكتشاف العلاقات وتقييم النماذج',
    },
    {
      name: 'رغد عناد الشريف',
      specialty: 'علوم الحاسب',
      title: 'عضو الفريق',
      role: 'تطوير النظام والواجهات والتكامل التقني',
    },
  ],
  /** Initial project targets — shown as targets, never as measured results. */
  targets: [
    { key: 'mttd', value: 50, label: 'خفض متوسط زمن اكتشاف المشكلات التشغيلية' },
    { key: 'mttr', value: 30, label: 'تقليل زمن المعالجة' },
    { key: 'dup', value: 40, label: 'خفض تكرار جهود معالجة الشكاوى المرتبطة' },
    { key: 'recur', value: 25, label: 'الحد من تكرار الشكاوى الناتجة عن المشكلة نفسها' },
  ],
  storageKey: 'wasl-state-v1',
} as const;

export type AppConfig = typeof appConfig;

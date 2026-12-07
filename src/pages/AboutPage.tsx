import { Briefcase, Compass, GitMerge, Goal, Handshake, Lightbulb, Target, UserRound } from 'lucide-react';
import { appConfig } from '@/config/app.config';
import { Card, CardHeader } from '@/components/ui/Card';
import { HackathonMark, WaslMark } from '@/components/brand/Logo';
import { Badge } from '@/components/ui/Badge';
import { Notice } from '@/components/ui/States';

const GOALS = [
  'اكتشاف المشكلات التشغيلية المشتركة خلف شكاوى مختلفة الصياغة والتصنيف.',
  'توحيد معالجة الشكاوى المرتبطة بدلًا من تكرار الجهد في معالجتها منفردة.',
  'تقديم أسباب محتملة مدعومة بأدلة قابلة للتفسير، مع إبقاء القرار للمسؤول.',
  'اقتراح إجراءات تشغيلية تعالج المشكلة من مصدرها ومتابعة أثرها.',
];

export function AboutPage() {
  return (
    <div className="space-y-6">
      <div className="overflow-hidden rounded-3xl bg-gradient-to-br from-brand-800 via-brand-900 to-brand-950 p-8 text-white animate-rise">
        <div className="flex flex-wrap items-center gap-5">
          <WaslMark className="size-20 shrink-0 drop-shadow-xl" />
          <div>
            <div className="flex items-baseline gap-3"><h1 className="text-[40px] leading-none font-bold">{appConfig.name.ar}</h1><span className="text-[15px] font-semibold tracking-[0.35em] text-brand-200">{appConfig.name.en}</span></div>
            <p className="mt-3 text-[18px] text-brand-100">{appConfig.tagline}</p>
            <p className="mt-1 text-[14px] text-brand-200">{appConfig.slogan}</p>
          </div>
        </div>
        <div className="mt-6 flex flex-wrap gap-2 text-[12.5px]">
          <span className="rounded-full bg-white/10 px-3 py-1">المسار: {appConfig.track}</span>
          <span className="rounded-full bg-white/10 px-3 py-1"><HackathonMark className="text-brand-100" /></span>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader title="فكرة المشروع" icon={<Lightbulb className="size-4" />} />
          <div className="space-y-3 p-5 text-[14px] leading-loose text-ink-700">
            <p>يتواصل ضيوف الرحمن مع الرقم الموحد لتقديم الشكاوى، ويسجلها الموظفون نصيًا في نظام إدارة علاقات المستفيدين. تُعامل كل شكوى عادةً كحالة مستقلة، رغم أن عدة شكاوى قد تنتج عن مشكلة تشغيلية واحدة.</p>
            <p><b>وَصْل</b> طبقة ذكاء تشغيلي فوق نظام CRM القائم: تفهم الشكاوى العربية، وتكتشف العلاقات بينها دلاليًا وزمنيًا وجغرافيًا وتشغيليًا، وتجمعها تحت مشكلة مشتركة، وتقترح أسبابًا محتملة وإجراءات تعالج المشكلة من مصدرها — مع إبقاء الاعتماد للمسؤول المختص.</p>
            <p className="text-[13px] text-ink-500">لا يستبدل المشروع نظام CRM، ولا يتطلب تطبيقًا جديدًا للحجاج، ولا يحلل المكالمات الصوتية أو يترجمها.</p>
          </div>
        </Card>
        <Card>
          <CardHeader title="الأهداف" icon={<Goal className="size-4" />} />
          <ul className="space-y-3 p-5">
            {GOALS.map((g) => <li key={g} className="flex gap-2.5 text-[14px] leading-relaxed text-ink-700"><Target className="mt-1 size-4 shrink-0 text-brand-600" />{g}</li>)}
          </ul>
        </Card>
      </div>

      <Card>
        <CardHeader title="فريق العمل" subtitle="الأدوار المقترحة داخل المشروع" icon={<UserRound className="size-4" />} />
        <div className="grid gap-4 p-5 sm:grid-cols-2 xl:grid-cols-4" data-testid="team">
          {appConfig.team.map((m) => (
            <div key={m.name} className="rounded-2xl border border-ink-200 p-4">
              <div className="flex size-11 items-center justify-center rounded-full bg-brand-50 text-[17px] font-bold text-brand-700" aria-hidden>{m.name.charAt(0)}</div>
              <div className="mt-3 text-[15px] font-semibold text-ink-900">{m.name}</div>
              <div className="mt-1 flex flex-wrap gap-1.5"><Badge tone="violet">{m.specialty}</Badge>{m.title === 'قائد الفريق' && <Badge tone="teal">قائد الفريق</Badge>}</div>
              <p className="mt-2 text-[13px] leading-relaxed text-ink-600">{m.role}</p>
            </div>
          ))}
        </div>
      </Card>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader title="نموذج العمل المقترح (B2G / B2B2G)" icon={<Briefcase className="size-4" />} />
          <div className="space-y-3 p-5 text-[13.5px] leading-relaxed text-ink-700">
            <p><b>العملاء المحتملون:</b> الجهات الحكومية المسؤولة عن خدمات الحج والعمرة، شركات تقديم خدمات الحجاج، مراكز خدمات المستفيدين، الجهات التشغيلية.</p>
            <p><b>الإيرادات المقترحة:</b> ترخيص مؤسسي، رسوم تكامل وتهيئة، دعم وصيانة وتطوير.</p>
            <p><b>الاستدامة:</b> تحديث قاعدة المعرفة، الاستفادة من نتائج التدخلات السابقة، التكامل مع الأنظمة القائمة، والتوسع إلى العمرة والقطاعات الخدمية الأخرى.</p>
            <Notice tone="warning">نموذج العمل مقترح ويحتاج إلى دراسة جدوى والتحقق من احتياجات العملاء. لا توجد أسعار أو عقود أو شراكات.</Notice>
          </div>
        </Card>
        <Card>
          <CardHeader title="التوافق مع أهداف عِلم" icon={<Compass className="size-4" />} />
          <div className="space-y-3 p-5 text-[13.5px] leading-relaxed text-ink-700">
            <div className="flex flex-wrap gap-1.5">
              {['التحول الرقمي', 'رفع الكفاءة التشغيلية', 'الاستفادة من البيانات', 'دعم اتخاذ القرار', 'تكامل الأنظمة والجهات', 'تحسين جودة الخدمات', 'تحسين تجربة ضيوف الرحمن'].map((x) => <Badge key={x} tone="violet">{x}</Badge>)}
            </div>
            <p className="flex gap-2"><Handshake className="mt-0.5 size-4 shrink-0 text-brand-600" />توجد فرصة محتملة للتكامل مستقبلًا مع حل عِلم «محلل المكالمات لضيوف الرحمن»، إذ يركز وَصْل على مرحلة ما بعد تسجيل الشكاوى داخل CRM. لا يوجد تكامل فعلي حاليًا مع أي من منتجات عِلم.</p>
            <p className="flex gap-2"><GitMerge className="mt-0.5 size-4 shrink-0 text-brand-600" />{appConfig.disclaimer}</p>
          </div>
        </Card>
      </div>
    </div>
  );
}

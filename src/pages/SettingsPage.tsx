import { useState } from 'react';
import { CheckCircle2, CircleSlash, Cpu, Database, KeyRound, Palette, PlugZap, RotateCcw, ShieldCheck } from 'lucide-react';
import { useAppState, useWasl } from '@/stores/useWaslStore';
import { updateSettings } from '@/services/domain';
import { can, CATEGORIES, CATEGORY_IDS, ROLES, type Permission } from '@/config/taxonomy';
import { appConfig } from '@/config/app.config';
import { conceptVectorEmbedder } from '@/engine/embeddings';
import { PageHeader, Card, CardHeader } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Field, Input, Select } from '@/components/ui/Form';
import { Tabs } from '@/components/ui/Tabs';
import { Badge, EvidenceMeter } from '@/components/ui/Badge';
import { Dialog } from '@/components/ui/Dialog';
import { EmptyState, ErrorState, Skeleton, Spinner } from '@/components/ui/States';
import { Tooltip } from '@/components/ui/Tooltip';
import { CategoryChip } from '@/components/domain/Category';
import { PriorityBadge } from '@/components/domain/StatusBadges';
import type { RoleId } from '@/types/domain';

type Tab = 'engine' | 'integration' | 'roles' | 'privacy' | 'design';

const ENDPOINTS = [
  ['GET', '/api/health', 'حالة الخادم ووضع المحرك'],
  ['GET', '/api/complaints', 'قائمة الشكاوى (CRM محاكاة)'],
  ['POST', '/api/complaints', 'استقبال شكوى جديدة'],
  ['POST', '/api/complaints/:id/analyze', 'تحليل شكوى'],
  ['GET', '/api/issues', 'المشكلات المكتشفة'],
  ['GET', '/api/issues/:id', 'تفاصيل مشكلة'],
  ['POST', '/api/issues/:id/confirm', 'تأكيد السبب المحتمل'],
  ['GET', '/api/recommendations', 'التوصيات'],
  ['POST', '/api/recommendations/:id/approve', 'اعتماد توصية'],
  ['POST', '/api/recommendations/:id/reject', 'رفض توصية'],
  ['GET', '/api/metrics', 'المؤشرات'],
  ['POST', '/api/demo/reset', 'إعادة ضبط العرض'],
];

export function SettingsPage() {
  const s = useAppState();
  const apply = useWasl((w) => w.apply);
  const reset = useWasl((w) => w.reset);
  const toast = useWasl((w) => w.toast);
  const [tab, setTab] = useState<Tab>('engine');
  const [confirmReset, setConfirmReset] = useState(false);
  const [demoDialog, setDemoDialog] = useState(false);
  const allowed = can(s.role, 'settings.manage');

  return (
    <div className="space-y-5">
      <PageHeader title="الإعدادات والتكامل" description="إعدادات محرك التحليل، حالة التكامل مع CRM (محاكاة)، الأدوار والصلاحيات، والخصوصية." />
      <Tabs<Tab>
        value={tab}
        onChange={setTab}
        items={[
          { value: 'engine', label: 'محرك التحليل' },
          { value: 'integration', label: 'التكامل وواجهات API' },
          { value: 'roles', label: 'الأدوار والصلاحيات' },
          { value: 'privacy', label: 'الخصوصية وحدود النموذج' },
          { value: 'design', label: 'نظام التصميم' },
        ]}
      />

      {tab === 'engine' && (
        <div className="grid gap-5 xl:grid-cols-2">
          <Card>
            <CardHeader title="محرك التحليل" icon={<Cpu className="size-4" />} />
            <div className="space-y-4 p-5">
              <div className="rounded-xl bg-ink-50 p-4 text-[13px] leading-relaxed text-ink-700">
                <b>محرك وَصْل (يعمل الآن):</b> تحليل ديناميكي حقيقي لكل شكوى داخل المتصفح دون مفاتيح API ودون إرسال أي بيانات إلى خدمات خارجية، باستخدام: توحيد النص العربي، {conceptVectorEmbedder.label}، تقييم متعدد العوامل، تجميع، توليد فرضيات وتوصيات بالاسترجاع. هذا التحليل <b>ليس نموذجًا عصبيًا</b>.
              </div>
              <div className="rounded-xl border border-ink-200 p-4 text-[13px] leading-relaxed text-ink-700">
                <b>قابلية التطوير:</b> محول التمثيل الدلالي (Embeddings) واجهة قابلة للاستبدال بنموذج عربي محلي مستقبلًا دون تغيير بقية المحرك.
              </div>
            </div>
          </Card>
          <Card>
            <CardHeader title="عتبات الربط" subtitle="تؤثر في التحليلات الجديدة فقط" />
            <div className="grid gap-4 p-5 sm:grid-cols-2">
              <Threshold label="عتبة الربط التلقائي" value={s.settings.linkThreshold} min={0.5} max={0.9} step={0.01} disabled={!allowed} onChange={(v) => apply((x) => updateSettings(x, { linkThreshold: v }))} />
              <Threshold label="عتبة المراجعة البشرية" value={s.settings.reviewThreshold} min={0.3} max={0.6} step={0.01} disabled={!allowed} onChange={(v) => apply((x) => updateSettings(x, { reviewThreshold: v }))} />
              <Threshold label="نافذة التقارب الزمني (ساعات)" value={s.settings.temporalWindowHours} min={1} max={6} step={0.5} disabled={!allowed} onChange={(v) => apply((x) => updateSettings(x, { temporalWindowHours: v }))} />
              <Threshold label="نطاق التقارب الجغرافي (كم)" value={s.settings.geoRadiusKm} min={0.5} max={4} step={0.25} disabled={!allowed} onChange={(v) => apply((x) => updateSettings(x, { geoRadiusKm: v }))} />
              <Field label="الحد الأدنى لحجم المجموعة">
                <Select value={s.settings.minClusterSize} disabled={!allowed} onChange={(e) => apply((x) => updateSettings(x, { minClusterSize: Number(e.target.value) }))}>
                  {[2, 3, 4, 5].map((n) => <option key={n} value={n}>{n} شكاوى</option>)}
                </Select>
              </Field>
            </div>
            <div className="border-t border-ink-100 p-5">
              <Button variant="danger" icon={<RotateCcw className="size-4" />} onClick={() => setConfirmReset(true)}>إعادة ضبط بيانات العرض</Button>
            </div>
          </Card>
        </div>
      )}

      {tab === 'integration' && (
        <div className="grid gap-5 xl:grid-cols-2">
          <Card>
            <CardHeader title="محول CRM" icon={<PlugZap className="size-4" />} />
            <div className="space-y-3 p-5 text-[13px] leading-relaxed text-ink-700">
              <div className="flex items-center gap-2"><Badge tone="warning">محاكاة</Badge><span>MockCrmAdapter — بيانات افتراضية</span></div>
              <p>لا يوجد اتصال فعلي بنظام CRM الخاص بالوزارة. صُمم المحول وفق واجهة <code className="rounded bg-ink-100 px-1" dir="ltr">CrmAdapter</code> بحيث يُستبدل بتكامل حقيقي بعد الحصول على الموافقات والصلاحيات اللازمة دون إعادة بناء التطبيق.</p>
              <p>التدفق: CRM ← محول التكامل ← التحقق من البيانات (Zod) ← معالجة النص ← التحليل الدلالي ← العلاقات السياقية ← التجميع ← المشكلات ← الفرضيات ← التوصيات ← اعتماد بشري ← لوحة التشغيل ← متابعة الأثر.</p>
            </div>
          </Card>
          <Card>
            <CardHeader title="واجهات Mock CRM API" subtitle="متاحة عند تشغيل الخادم المحلي (npm run server)" icon={<Database className="size-4" />} />
            <table className="w-full text-[12.5px]" dir="ltr">
              <tbody className="divide-y divide-ink-100">
                {ENDPOINTS.map(([m, p, d]) => (
                  <tr key={p + m}>
                    <td className="px-4 py-2"><span className={`rounded px-1.5 py-0.5 text-[11px] font-semibold ${m === 'GET' ? 'bg-info-50 text-info-700' : 'bg-success-50 text-success-700'}`}>{m}</span></td>
                    <td className="font-mono text-ink-800">{p}</td>
                    <td className="px-4 text-end text-ink-500" dir="rtl">{d}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        </div>
      )}

      {tab === 'roles' && (
        <Card>
          <CardHeader title="الأدوار التجريبية والصلاحيات" subtitle="محاكاة لتوضيح الفصل بين الصلاحيات — ليست نظام حماية إنتاجيًا" icon={<ShieldCheck className="size-4" />} />
          <div className="relative overflow-x-auto p-5">
            <table className="w-full min-w-[720px] text-[13px]">
              <thead className="text-[12px] text-ink-500"><tr><th className="py-2 text-start">الصلاحية</th>{(Object.keys(ROLES) as RoleId[]).map((r) => <th key={r} className="text-center">{ROLES[r].label}</th>)}</tr></thead>
              <tbody className="divide-y divide-ink-100">
                {(
                  [
                    ['complaint.create', 'تسجيل الشكاوى'],
                    ['complaint.edit', 'تعديل بيانات الشكاوى'],
                    ['relationship.review', 'تأكيد/رفض العلاقات'],
                    ['issue.edit', 'تعديل المشكلات والتحقق من الأسباب'],
                    ['issue.assign', 'إسناد المشكلات'],
                    ['recommendation.decide', 'اعتماد/رفض التوصيات'],
                    ['recommendation.execute', 'تنفيذ الإجراءات'],
                    ['issue.close', 'إغلاق المشكلات'],
                    ['settings.manage', 'إدارة الإعدادات'],
                  ] as [Permission, string][]
                ).map(([p, label]) => (
                  <tr key={p}>
                    <td className="py-2.5">{label}</td>
                    {(Object.keys(ROLES) as RoleId[]).map((r) => (
                      <td key={r} className="text-center">{can(r, p) ? <CheckCircle2 className="mx-auto size-4 text-success-600" aria-label="مسموح" /> : <CircleSlash className="mx-auto size-4 text-ink-300" aria-label="غير مسموح" />}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="mt-3 text-[12.5px] text-ink-500">بدّل الدور من الملف الشخصي في الشريط العلوي لتجربة القيود. كل إجراء يُسجل في سجل التدقيق مع الدور المنفذ.</p>
          </div>
        </Card>
      )}

      {tab === 'privacy' && (
        <Card>
          <CardHeader title="الخصوصية وأمن المعلومات وحدود النموذج" icon={<KeyRound className="size-4" />} />
          <ul className="space-y-2.5 p-5 text-[13.5px] leading-relaxed text-ink-700">
            <li>• جميع البيانات افتراضية: لا أسماء حجاج ولا أرقام هويات ولا سجلات حكومية حقيقية.</li>
            <li>• لا تُخزن أسرار داخل الكود؛ أي مفاتيح تكون في متغيرات بيئة الخادم فقط، ولا تصل إلى الواجهة.</li>
            <li>• لا تُرسل أي بيانات إلى خدمات خارجية؛ التحليل كله يعمل محليًا.</li>
            <li>• التحقق من المدخلات في الواجهة والخادم (Zod)، وسجل تدقيق لكل إجراء وتعديل.</li>
            <li>• تُحفظ حالة العرض في التخزين المحلي للمتصفح فقط، ويمكن مسحها بزر إعادة الضبط.</li>
            <li>• الأدوار محاكاة؛ التصميم قابل لدعم RBAC ومصادقة مؤسسية مستقبلًا.</li>
            <li>• {appConfig.disclaimer}</li>
          </ul>
        </Card>
      )}

      {tab === 'design' && (
        <div className="grid gap-5 xl:grid-cols-2" data-testid="design-system">
          <Card>
            <CardHeader title="الألوان (Color tokens)" icon={<Palette className="size-4" />} />
            <div className="space-y-3 p-5">
              <div className="flex overflow-hidden rounded-xl">{['50', '100', '200', '300', '400', '500', '600', '700', '800', '900', '950'].map((k) => <div key={k} className="h-12 flex-1" style={{ background: `var(--color-brand-${k})` }} title={`brand-${k}`} />)}</div>
              <div className="flex flex-wrap gap-2">{CATEGORY_IDS.map((c) => <CategoryChip key={c} category={c} />)}</div>
              <p className="text-[12px] text-ink-500">ألوان التصنيفات مُتحقق منها لتمييز عمى الألوان، وتُعرض دائمًا مع أيقونة واسم.</p>
              <div className="text-[12px] text-ink-500">الهوية: {CATEGORIES.transport.label} … الألوان الأساسية من <code dir="ltr">app.config.ts</code></div>
            </div>
          </Card>
          <Card>
            <CardHeader title="الطباعة والأزرار والحالات" />
            <div className="space-y-4 p-5">
              <div><div className="text-[26px] font-bold">عنوان رئيسي</div><div className="text-[17px] font-semibold">عنوان فرعي</div><div className="text-[14px] text-ink-600">نص أساسي بخط IBM Plex Sans Arabic</div></div>
              <div className="flex flex-wrap gap-2"><Button variant="primary">أساسي</Button><Button>ثانوي</Button><Button variant="subtle">هادئ</Button><Button variant="success">نجاح</Button><Button variant="danger">خطر</Button><Button loading>تحميل</Button></div>
              <div className="flex flex-wrap items-center gap-2"><PriorityBadge p="critical" /><PriorityBadge p="high" /><PriorityBadge p="medium" /><Badge tone="teal">حالة</Badge><EvidenceMeter band="strong" /><EvidenceMeter band="moderate" /><EvidenceMeter band="weak" /></div>
              <div className="grid grid-cols-2 gap-3"><Field label="حقل إدخال"><Input placeholder="نص" /></Field><Field label="قائمة"><Select><option>خيار</option></Select></Field></div>
              <div className="flex items-center gap-3"><Tooltip content="تلميح يظهر عند التمرير أو التركيز"><Button size="sm">تلميح</Button></Tooltip><Button size="sm" onClick={() => setDemoDialog(true)}>نافذة حوار</Button><Spinner /></div>
              <div className="space-y-2"><Skeleton className="h-4 w-2/3" /><Skeleton className="h-4 w-1/2" /></div>
              <div className="grid gap-3 md:grid-cols-2"><div className="card"><EmptyState title="حالة فارغة" description="لا توجد بيانات" /></div><ErrorState description="مثال لحالة خطأ" /></div>
            </div>
          </Card>
        </div>
      )}

      <Dialog open={demoDialog} onClose={() => setDemoDialog(false)} title="مثال نافذة حوار" footer={<Button variant="primary" onClick={() => setDemoDialog(false)}>حسنًا</Button>}>
        <p className="text-[14px] text-ink-700">نوافذ الحوار تدعم الإغلاق بمفتاح Esc والتركيز التلقائي.</p>
      </Dialog>
      <Dialog
        open={confirmReset}
        onClose={() => setConfirmReset(false)}
        title="إعادة ضبط بيانات العرض؟"
        description="ستُستعاد البيانات الافتراضية الأصلية وتُحذف جميع الشكاوى والإجراءات المضافة."
        footer={<><Button variant="ghost" onClick={() => setConfirmReset(false)}>إلغاء</Button><Button variant="danger" onClick={() => { reset(); setConfirmReset(false); toast('success', 'أُعيد ضبط البيانات'); }}>إعادة الضبط</Button></>}
      >
        <p className="text-[13px] text-ink-600">لا يتطلب ذلك إعادة تحميل الصفحة.</p>
      </Dialog>
    </div>
  );
}

function Threshold({ label, value, min, max, step, onChange, disabled }: { label: string; value: number; min: number; max: number; step: number; onChange: (v: number) => void; disabled?: boolean }) {
  return (
    <Field label={`${label}: ${value}`}>
      <input type="range" className="w-full accent-brand-700" min={min} max={max} step={step} value={value} disabled={disabled} onChange={(e) => onChange(Number(e.target.value))} aria-label={label} />
    </Field>
  );
}

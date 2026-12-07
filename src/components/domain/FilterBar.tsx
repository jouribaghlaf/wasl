import { Filter } from 'lucide-react';
import type { Filters } from '@/services/metrics';
import { CATEGORIES, CATEGORY_IDS, ISSUE_STATUSES, PRIORITIES } from '@/config/taxonomy';
import { AREA_LABELS } from '@/data/seed/locations';
import { Select } from '@/components/ui/Form';
import { Segmented } from '@/components/ui/Tabs';
import type { IssueStatus, Priority } from '@/types/domain';

export function FilterBar({ value, onChange }: { value: Filters; onChange: (f: Filters) => void }) {
  const set = <K extends keyof Filters>(k: K, v: Filters[K]) => onChange({ ...value, [k]: v });
  return (
    <div className="flex flex-wrap items-center gap-2.5 rounded-2xl border border-ink-200 bg-white px-3 py-2.5" role="group" aria-label="عوامل التصفية">
      <Filter className="size-4 text-ink-400" aria-hidden />
      <Segmented
        label="الفترة الزمنية"
        value={value.period}
        onChange={(v) => set('period', v)}
        items={[
          { value: 'all', label: 'الموسم كاملًا' },
          { value: '72h', label: 'آخر 72 ساعة' },
          { value: '24h', label: 'آخر 24 ساعة' },
        ]}
      />
      <Select aria-label="الموقع" className="h-9 w-auto min-w-32" value={value.area} onChange={(e) => set('area', e.target.value as Filters['area'])}>
        <option value="all">كل المواقع</option>
        {Object.entries(AREA_LABELS).map(([k, v]) => (
          <option key={k} value={k}>{v}</option>
        ))}
      </Select>
      <Select aria-label="التصنيف" className="h-9 w-auto min-w-32" value={value.category} onChange={(e) => set('category', e.target.value as Filters['category'])}>
        <option value="all">كل التصنيفات</option>
        {CATEGORY_IDS.map((c) => (
          <option key={c} value={c}>{CATEGORIES[c].label}</option>
        ))}
      </Select>
      <Select aria-label="الأولوية" className="h-9 w-auto min-w-28" value={value.priority} onChange={(e) => set('priority', e.target.value as Filters['priority'])}>
        <option value="all">كل الأولويات</option>
        {(Object.keys(PRIORITIES) as Priority[]).map((p) => (
          <option key={p} value={p}>{PRIORITIES[p].label}</option>
        ))}
      </Select>
      <Select aria-label="الحالة" className="h-9 w-auto min-w-36" value={value.status} onChange={(e) => set('status', e.target.value as Filters['status'])}>
        <option value="all">كل حالات المعالجة</option>
        {(Object.keys(ISSUE_STATUSES) as IssueStatus[]).map((p) => (
          <option key={p} value={p}>{ISSUE_STATUSES[p].label}</option>
        ))}
      </Select>
    </div>
  );
}

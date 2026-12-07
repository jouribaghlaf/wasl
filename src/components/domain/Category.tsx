import { Bus, BedDouble, CalendarClock, PhoneCall, Sparkles, Users, UtensilsCrossed, type LucideIcon } from 'lucide-react';
import type { CategoryId } from '@/types/domain';
import { CATEGORIES } from '@/config/taxonomy';
import { cn } from '@/utils/cn';

export const CATEGORY_ICONS: Record<CategoryId, LucideIcon> = {
  transport: Bus,
  housing: BedDouble,
  catering: UtensilsCrossed,
  cleaning: Sparkles,
  field: Users,
  communication: PhoneCall,
  organization: CalendarClock,
};

export function CategoryIcon({ category, className }: { category: CategoryId; className?: string }) {
  const Icon = CATEGORY_ICONS[category];
  return <Icon className={cn('size-4', className)} style={{ color: CATEGORIES[category].color }} aria-hidden />;
}

export function CategoryChip({ category, size = 'md' }: { category: CategoryId; size?: 'sm' | 'md' }) {
  const meta = CATEGORIES[category];
  const Icon = CATEGORY_ICONS[category];
  return (
    <span
      className={cn('inline-flex items-center gap-1.5 rounded-full font-medium whitespace-nowrap', size === 'sm' ? 'px-2 py-0.5 text-[11.5px]' : 'px-2.5 py-1 text-[12.5px]')}
      style={{ backgroundColor: `${meta.color}12`, color: meta.color, boxShadow: `inset 0 0 0 1px ${meta.color}30` }}
    >
      <Icon className={size === 'sm' ? 'size-3' : 'size-3.5'} aria-hidden />
      {meta.label}
    </span>
  );
}

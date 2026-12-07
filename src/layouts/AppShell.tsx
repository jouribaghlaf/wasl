import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  Activity,
  BarChart3,
  Bell,
  ChevronDown,
  Clock3,
  Info,
  LayoutDashboard,
  Lightbulb,
  Map as MapIcon,
  MessagesSquare,
  Network,
  Play,
  Radar,
  Search,
  Settings2,
  ShieldCheck,
  UserRound,
} from 'lucide-react';
import { appConfig } from '@/config/app.config';
import { ROLES } from '@/config/taxonomy';
import type { RoleId } from '@/types/domain';
import { useAppState, useWasl } from '@/stores/useWaslStore';
import { useUi } from '@/stores/useUiStore';
import { markNotificationsRead, setRole } from '@/services/domain';
import { HackathonMark, WaslLogo } from '@/components/brand/Logo';
import { Toaster } from '@/components/domain/Toaster';
import { Button } from '@/components/ui/Button';
import { DemoBar, useDemoControls } from '@/features/demo/DemoBar';
import { DemoSpotlight } from '@/features/demo/DemoSpotlight';
import { IntakeDialog } from '@/features/intake/IntakeDialog';
import { cn } from '@/utils/cn';
import { formatDateTime } from '@/utils/time';
import { normalizeArabic } from '@/engine/normalize';

export function AppShell() {
  const location = useLocation();
  const main = useRef<HTMLElement>(null);
  useEffect(() => {
    main.current?.scrollTo({ top: 0 });
  }, [location.pathname]);
  return (
    <div dir="rtl" className="flex h-screen overflow-hidden bg-ink-50">
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar />
        <main ref={main} className="flex-1 overflow-y-auto scroll-thin" id="main">
          <div className="mx-auto w-full max-w-[1440px] px-5 py-6 pb-40 lg:px-8">
            <Outlet />
          </div>
          <footer className="mx-auto max-w-[1440px] px-8 pb-28 text-[11.5px] leading-relaxed text-ink-400">{appConfig.disclaimer}</footer>
        </main>
      </div>
      <IntakeDialog />
      <DemoSpotlight />
      <DemoBar />
      <Toaster />
    </div>
  );
}

function Sidebar() {
  const s = useAppState();
  const openIssues = s.issues.filter((i) => i.status !== 'resolved').length;
  const pendingRecs = s.recommendations.filter((r) => r.status === 'proposed').length;
  const review = s.complaints.filter((c) => c.analysisStatus === 'needs_review' || c.analysisStatus === 'pending').length;
  const sections = [
    {
      title: 'العمليات',
      items: [
        { to: '/', label: 'نظرة عامة', icon: LayoutDashboard, end: true, badge: 0 },
        { to: '/complaints', label: 'إدارة الشكاوى', icon: MessagesSquare, badge: review },
        { to: '/issues', label: 'المشكلات التشغيلية المكتشفة', icon: Radar, badge: openIssues },
        { to: '/graph', label: 'خريطة العلاقات', icon: Network, badge: 0 },
        { to: '/map', label: 'الخريطة التشغيلية', icon: MapIcon, badge: 0 },
        { to: '/recommendations', label: 'التوصيات الذكية', icon: Lightbulb, badge: pendingRecs },
        { to: '/monitoring', label: 'متابعة المعالجة', icon: Activity, badge: 0 },
      ],
    },
    {
      title: 'الإدارة',
      items: [
        { to: '/reports', label: 'التقارير ومؤشرات الأداء', icon: BarChart3, badge: 0 },
        { to: '/settings', label: 'الإعدادات والتكامل', icon: Settings2, badge: 0 },
      ],
    },
  ];
  return (
    <aside className="flex w-[76px] shrink-0 flex-col border-s border-ink-200 bg-white xl:w-[280px]" aria-label="القائمة الرئيسية">
      <Link to="/" className="flex h-16 items-center border-b border-ink-100 px-4 xl:px-5" aria-label={`${appConfig.name.ar} — الصفحة الرئيسية`}>
        <WaslLogo className="hidden xl:flex" />
        <WaslLogo className="xl:hidden [&>div:last-child]:hidden" />
      </Link>
      <nav className="flex-1 overflow-y-auto px-3 py-4 scroll-thin">
        {sections.map((sec, i) => (
          <div
            key={sec.title}
            role="group"
            aria-label={sec.title}
            className={cn('space-y-0.5', i > 0 && 'mt-4 border-t border-ink-100 pt-4')}
            data-testid={`nav-section-${i}`}
          >
            <div className="mb-1.5 hidden px-3 text-[11.5px] font-semibold text-ink-400 xl:block">{sec.title}</div>
            {sec.items.map((it) => (
              <NavLink
                key={it.to}
                to={it.to}
                end={it.end}
                title={it.label}
                className={({ isActive }) =>
                  cn(
                    'group relative flex items-center gap-3 rounded-[10px] px-3 py-2.5 text-[14px] font-medium transition-colors',
                    isActive ? 'bg-brand-50 text-brand-800' : 'text-ink-600 hover:bg-ink-50 hover:text-ink-900',
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    {isActive && <span className="absolute inset-y-2 -start-3 w-1 rounded-e-full bg-brand-700" aria-hidden />}
                    <it.icon className={cn('size-[18px] shrink-0', isActive ? 'text-brand-700' : 'text-ink-400 group-hover:text-ink-600')} />
                    <span className="hidden flex-1 truncate xl:block">{it.label}</span>
                    {!!it.badge && (
                      <span className={cn('num absolute -top-0.5 start-8 rounded-full px-1.5 text-[10.5px] xl:static', isActive ? 'bg-brand-700 text-white' : 'bg-ink-100 text-ink-600')}>
                        {it.badge}
                      </span>
                    )}
                  </>
                )}
              </NavLink>
            ))}
          </div>
        ))}
      </nav>
      <div className="border-t border-ink-100 p-3">
        <NavLink
          to="/about"
          title="عن وَصْل"
          className={({ isActive }) => cn('flex items-center gap-3 rounded-[10px] px-3 py-2.5 text-[14px] font-medium', isActive ? 'bg-brand-50 text-brand-800' : 'text-ink-600 hover:bg-ink-50')}
        >
          <Info className="size-[18px] shrink-0 text-ink-400" />
          <span className="hidden xl:block">عن وَصْل</span>
        </NavLink>
        <div className="mt-3 hidden rounded-xl bg-gradient-to-br from-brand-800 to-brand-950 p-3.5 text-white xl:block">
          <div className="text-[12px] font-semibold">{appConfig.slogan}</div>
          <HackathonMark className="mt-2 text-brand-200" />
        </div>
      </div>
    </aside>
  );
}

function Topbar() {
  const s = useAppState();
  const { start } = useDemoControls();
  const demoActive = useUi((u) => u.demoActive);
  return (
    <header className="relative z-30 flex h-16 shrink-0 items-center gap-3 border-b border-ink-200 bg-white/90 px-4 backdrop-blur lg:px-6">
      <div className="hidden min-w-0 shrink-0 2xl:block">
        <div className="truncate text-[14px] font-semibold whitespace-nowrap text-ink-900">{appConfig.name.ar} — منصة الذكاء التشغيلي</div>
        <div className="truncate text-[11.5px] whitespace-nowrap text-ink-500">{appConfig.track}</div>
      </div>
      <GlobalSearch />
      <div className="ms-auto flex items-center gap-1.5">
        <span className="hidden items-center gap-1.5 rounded-lg bg-ink-100 px-2.5 py-1.5 text-[12px] text-ink-600 md:flex" title="الوقت المحاكى لموسم الحج التجريبي">
          <Clock3 className="size-3.5" />
          <span className="num whitespace-nowrap">{formatDateTime(s.now)}</span>
          <span className="text-ink-400">(محاكى)</span>
        </span>
        <Notifications />
        <ProfileMenu />
        <Button variant="primary" size="sm" icon={<Play className="size-3.5" />} onClick={start} data-testid="start-demo" className={cn(demoActive && 'animate-pulse-ring')}>
          <span className="hidden sm:inline">بدء العرض التجريبي</span>
          <span className="sm:hidden">العرض</span>
        </Button>
      </div>
    </header>
  );
}

function useOutside(ref: React.RefObject<HTMLElement | null>, onOut: () => void) {
  useEffect(() => {
    const h = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && onOut();
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, [ref, onOut]);
}

function GlobalSearch() {
  const s = useAppState();
  const navigate = useNavigate();
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useOutside(ref, () => setOpen(false));
  const results = useMemo(() => {
    const n = normalizeArabic(q);
    if (n.length < 2) return [];
    const hit = (t: string) => normalizeArabic(t).includes(n) || t.toLowerCase().includes(q.toLowerCase());
    return [
      ...s.issues.filter((i) => hit(`${i.id} ${i.title}`)).slice(0, 4).map((i) => ({ kind: 'مشكلة', id: i.id, label: i.title, to: `/issues/${i.id}` })),
      ...s.complaints.filter((c) => hit(`${c.id} ${c.title} ${c.text} ${c.groupId ?? ''}`)).slice(0, 6).map((c) => ({ kind: 'شكوى', id: c.id, label: c.title, to: `/complaints?open=${c.id}` })),
      ...s.recommendations.filter((r) => hit(`${r.id} ${r.title}`)).slice(0, 3).map((r) => ({ kind: 'توصية', id: r.id, label: r.title, to: `/recommendations?issue=${r.issueId}` })),
    ];
  }, [q, s]);
  return (
    <div ref={ref} className="relative w-full max-w-sm">
      <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-ink-400" />
      <input
        value={q}
        onChange={(e) => {
          setQ(e.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onKeyDown={(e) => e.key === 'Escape' && setOpen(false)}
        placeholder="بحث عام: رقم شكوى، مشكلة، مجموعة، توصية…"
        aria-label="البحث العام"
        className="h-10 w-full rounded-[10px] border border-ink-200 bg-ink-50 ps-9 pe-3 text-[13.5px] placeholder:text-ink-400 focus:border-brand-400 focus:bg-white focus:outline-none focus:ring-3 focus:ring-brand-100"
      />
      {open && q.length >= 2 && (
        <div className="absolute inset-x-0 top-12 z-40 overflow-hidden rounded-xl border border-ink-200 bg-white shadow-[var(--shadow-pop)] animate-fade-in">
          {results.length === 0 ? (
            <div className="px-4 py-6 text-center text-[13px] text-ink-500">لا توجد نتائج مطابقة</div>
          ) : (
            <ul className="max-h-96 overflow-y-auto py-1 scroll-thin" data-testid="search-results">
              {results.map((r) => (
                <li key={r.kind + r.id}>
                  <button
                    onClick={() => {
                      navigate(r.to);
                      setOpen(false);
                      setQ('');
                    }}
                    className="flex w-full items-center gap-3 px-4 py-2 text-start hover:bg-ink-50"
                  >
                    <span className="w-12 shrink-0 text-[11px] text-brand-600">{r.kind}</span>
                    <span className="num shrink-0 text-[12px] text-ink-400">{r.id}</span>
                    <span className="truncate text-[13px] text-ink-800">{r.label}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

function Notifications() {
  const s = useAppState();
  const apply = useWasl((w) => w.apply);
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useOutside(ref, () => setOpen(false));
  const unread = s.notifications.filter((n) => !n.read).length;
  const tone = { critical: 'bg-danger-600', warning: 'bg-warning-500', info: 'bg-info-600', success: 'bg-success-600' };
  return (
    <div ref={ref} className="relative">
      <button onClick={() => setOpen((o) => !o)} aria-label={`مركز التنبيهات (${unread} غير مقروءة)`} className="relative rounded-lg p-2 text-ink-600 hover:bg-ink-100" data-testid="notifications">
        <Bell className="size-5" />
        {unread > 0 && <span className="num absolute -top-0.5 -end-0.5 flex min-w-4.5 items-center justify-center rounded-full bg-danger-600 px-1 text-[10px] font-semibold text-white">{unread}</span>}
      </button>
      {open && (
        <div className="absolute end-0 top-12 z-40 w-[380px] overflow-hidden rounded-xl border border-ink-200 bg-white shadow-[var(--shadow-pop)] animate-fade-in">
          <div className="flex items-center justify-between border-b border-ink-100 px-4 py-3">
            <div className="text-[14px] font-semibold">مركز التنبيهات الذكي</div>
            <button className="text-[12px] text-brand-700 hover:underline" onClick={() => apply((st) => markNotificationsRead(st))}>
              تعليم الكل كمقروء
            </button>
          </div>
          <ul className="max-h-[420px] overflow-y-auto scroll-thin">
            {s.notifications.length === 0 && <li className="px-4 py-8 text-center text-[13px] text-ink-500">لا توجد تنبيهات</li>}
            {s.notifications.slice(0, 20).map((n) => (
              <li key={n.id}>
                <button
                  className={cn('flex w-full gap-3 border-b border-ink-50 px-4 py-3 text-start hover:bg-ink-50', !n.read && 'bg-brand-50/40')}
                  onClick={() => {
                    apply((st) => markNotificationsRead(st, [n.id]));
                    if (n.link) navigate(n.link);
                    setOpen(false);
                  }}
                >
                  <span className={cn('mt-1.5 size-2 shrink-0 rounded-full', tone[n.level])} />
                  <span className="min-w-0">
                    <span className="block text-[13px] font-medium text-ink-900">{n.title}</span>
                    <span className="mt-0.5 block text-[12px] leading-relaxed text-ink-500">{n.body}</span>
                    <span className="num mt-1 block text-[11px] text-ink-400">{formatDateTime(n.at)}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

function ProfileMenu() {
  const s = useAppState();
  const apply = useWasl((w) => w.apply);
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useOutside(ref, () => setOpen(false));
  return (
    <div ref={ref} className="relative">
      <button onClick={() => setOpen((o) => !o)} className="flex items-center gap-2 rounded-lg py-1 ps-1 pe-2 hover:bg-ink-100" aria-label="الملف الشخصي والدور" data-testid="profile">
        <span className="flex size-8 items-center justify-center rounded-full bg-brand-100 text-brand-800">
          <UserRound className="size-4" />
        </span>
        <span className="hidden text-start leading-tight whitespace-nowrap md:block">
          <span className="block text-[12.5px] font-medium text-ink-900">مستخدم تجريبي</span>
          <span className="block text-[11px] text-ink-500">{ROLES[s.role].label}</span>
        </span>
        <ChevronDown className="size-3.5 text-ink-400" />
      </button>
      {open && (
        <div className="absolute end-0 top-12 z-40 w-80 rounded-xl border border-ink-200 bg-white p-2 shadow-[var(--shadow-pop)] animate-fade-in">
          <div className="px-2.5 pt-1.5 pb-2 text-[12px] text-ink-500">الدور التجريبي (محاكاة صلاحيات — ليس نظام حماية إنتاجيًا)</div>
          {(Object.keys(ROLES) as RoleId[]).map((r) => (
            <button
              key={r}
              onClick={() => {
                apply((st) => setRole(st, r), `تم التبديل إلى دور: ${ROLES[r].label}`);
                setOpen(false);
              }}
              className={cn('flex w-full items-start gap-2.5 rounded-lg px-2.5 py-2 text-start hover:bg-ink-50', s.role === r && 'bg-brand-50')}
            >
              <ShieldCheck className={cn('mt-0.5 size-4 shrink-0', s.role === r ? 'text-brand-700' : 'text-ink-400')} />
              <span>
                <span className="block text-[13px] font-medium">{ROLES[r].label}</span>
                <span className="block text-[11.5px] leading-relaxed text-ink-500">{ROLES[r].description}</span>
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

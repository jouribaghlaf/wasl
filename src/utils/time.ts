const TZ = 'Asia/Riyadh';

export const hoursBetween = (a: string, b: string) => Math.abs(Date.parse(a) - Date.parse(b)) / 3_600_000;
export const minutesBetween = (a: string, b: string) => (Date.parse(b) - Date.parse(a)) / 60_000;
export const addMinutes = (iso: string, m: number) => new Date(Date.parse(iso) + m * 60_000).toISOString();

const fmt = (opts: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('ar-SA-u-ca-gregory-nu-latn', { timeZone: TZ, ...opts });
const dateTimeFmt = fmt({ day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hour12: false });
const timeFmt = fmt({ hour: '2-digit', minute: '2-digit', hour12: false });
const dateFmt = fmt({ day: 'numeric', month: 'long', year: 'numeric' });
const dayFmt = fmt({ day: 'numeric', month: 'short' });

export const formatDateTime = (iso: string) => dateTimeFmt.format(new Date(iso));
export const formatTime = (iso: string) => timeFmt.format(new Date(iso));
export const formatDate = (iso: string) => dateFmt.format(new Date(iso));
export const formatDay = (iso: string) => dayFmt.format(new Date(iso));

export function formatDuration(minutes: number): string {
  if (!Number.isFinite(minutes)) return '—';
  const m = Math.round(minutes);
  if (m < 60) return `${m} دقيقة`;
  const h = Math.floor(m / 60);
  const r = m % 60;
  if (h >= 48) {
    const d = Math.floor(h / 24);
    const rh = h % 24;
    const days = d === 2 ? 'يومان' : d <= 10 ? `${d} أيام` : `${d} يومًا`;
    return rh ? `${days} ${rh} س` : days;
  }
  return r ? `${h} س ${r} د` : `${h} ساعة`;
}

/** Riyadh local hour key, e.g. 2026-05-28T13 — used for hourly buckets. */
export function riyadhHourKey(iso: string): string {
  const d = new Date(Date.parse(iso) + 3 * 3_600_000);
  return d.toISOString().slice(0, 13);
}
export function riyadhDayKey(iso: string): string {
  const d = new Date(Date.parse(iso) + 3 * 3_600_000);
  return d.toISOString().slice(0, 10);
}
/** Build an ISO instant from Riyadh local time parts. */
export function riyadh(date: string, time: string): string {
  return new Date(`${date}T${time}:00+03:00`).toISOString();
}

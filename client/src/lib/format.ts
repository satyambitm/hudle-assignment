// Slots always read in venue time, wherever the visitor's device is set.
const timeZone = 'Asia/Kolkata';
const DAY_MS = 24 * 60 * 60 * 1000;

const time = new Intl.DateTimeFormat('en-IN', { timeZone, hour: 'numeric', minute: '2-digit', hour12: true });
const day = new Intl.DateTimeFormat('en-IN', { timeZone, weekday: 'short', day: 'numeric', month: 'short' });
const hour = new Intl.DateTimeFormat('en-GB', { timeZone, hour: '2-digit', hourCycle: 'h23' });
const isoDate = new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' });
const rupees = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });

export const formatPrice = (amount: number) => rupees.format(amount);
export const formatTime = (iso: string) => time.format(new Date(iso));
export const formatTimeRange = (start: string, end: string) => `${formatTime(start)} – ${formatTime(end)}`;
export const hourOf = (iso: string) => Number(hour.format(new Date(iso)));

/** The venue-local calendar date (YYYY-MM-DD) of an instant. */
export const dateOf = (instant: string | Date) => isoDate.format(new Date(instant));
export const today = () => dateOf(new Date());
export const addDays = (date: string, days: number) =>
  new Date(Date.parse(date) + days * DAY_MS).toISOString().slice(0, 10);
export const isDate = (value: string | null): value is string =>
  value !== null && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value));

/** "Today", "Tomorrow" or "Fri, 9 Jan". */
export function formatDay(instantOrDate: string): string {
  const date = dateOf(instantOrDate);
  if (date === today()) return 'Today';
  if (date === addDays(today(), 1)) return 'Tomorrow';
  return day.format(new Date(instantOrDate));
}

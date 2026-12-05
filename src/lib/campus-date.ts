// "Today" for Picknic is always campus time (America/Vancouver), as YYYY-MM-DD
const campusDateFormat = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/Vancouver',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

export function campusToday(): string {
  return campusDateFormat.format(new Date());
}

// YYYY-MM-DD strings compare correctly as text
export function isBeforeCampusToday(date: string): boolean {
  return date < campusToday();
}

const campusClockFormat = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'America/Vancouver',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
});

// Time left until the next campus midnight, when a new vote opens. Worked out from Vancouver's wall clock, so on
// the two daylight-saving change days it can be off by an hour.
export function msUntilCampusMidnight(now: Date = new Date()): number {
  const parts = Object.fromEntries(campusClockFormat.formatToParts(now).map((p) => [p.type, p.value]));
  const elapsed = (Number(parts.hour) * 3600 + Number(parts.minute) * 60 + Number(parts.second)) * 1000;
  return Math.max(0, 24 * 3600 * 1000 - elapsed - now.getMilliseconds());
}

// Shift a YYYY-MM-DD date by whole days (done in UTC, so the result doesn't depend on the phone's time zone)
export function addDays(date: string, days: number): string {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

const dayMonthFormat = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
const dayMonthYearFormat = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

// "Today", "Yesterday", else "29 Nov" (with the year when it isn't this year), for a campus day
export function campusDayLabel(date: string): string {
  const today = campusToday();
  if (date === today) return 'Today';
  if (date === addDays(today, -1)) return 'Yesterday';
  const [y, m, d] = date.split('-').map(Number);
  const utc = new Date(Date.UTC(y, m - 1, d));
  return (date.slice(0, 4) === today.slice(0, 4) ? dayMonthFormat : dayMonthYearFormat).format(utc);
}

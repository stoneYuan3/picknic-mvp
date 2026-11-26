// "Today" for PickNic is always campus time (America/Vancouver), as YYYY-MM-DD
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

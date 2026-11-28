const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

// February allows 29 so leap-day birthdays can be saved
const DAYS_IN_MONTH = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

export function isValidBirthday(month: number, day: number): boolean {
  return (
    Number.isInteger(month) &&
    Number.isInteger(day) &&
    month >= 1 &&
    month <= 12 &&
    day >= 1 &&
    day <= DAYS_IN_MONTH[month - 1]
  );
}

export function formatBirthday(month: number, day: number): string {
  return `${MONTHS[month - 1]} ${day}`;
}

export function isBirthdayToday(
  month: number | null,
  day: number | null,
  now: Date = new Date()
): boolean {
  if (month == null || day == null) return false;
  const m = now.getMonth() + 1;
  const d = now.getDate();

  // Feb 29 babies celebrate on Feb 28 in non-leap years
  if (month === 2 && day === 29) {
    const isLeapYear = new Date(now.getFullYear(), 1, 29).getMonth() === 1;
    if (!isLeapYear) return m === 2 && d === 28;
  }
  return m === month && d === day;
}
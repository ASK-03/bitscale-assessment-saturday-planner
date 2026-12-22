export interface NextSaturdayInfo {
  isoDate: string;
  badgeLabel: string;
  shortLabel: string;
  isToday: boolean;
}

const MONTH_SHORT = [
  "JAN",
  "FEB",
  "MAR",
  "APR",
  "MAY",
  "JUN",
  "JUL",
  "AUG",
  "SEP",
  "OCT",
  "NOV",
  "DEC",
];

const MONTH_TITLE = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

export function getNextSaturday(fromDate: Date = new Date()): NextSaturdayInfo {
  const base = new Date(
    fromDate.getFullYear(),
    fromDate.getMonth(),
    fromDate.getDate()
  );
  const dayOfWeek = base.getDay(); // 0 = Sun, 6 = Sat
  const daysUntilSaturday = (6 - dayOfWeek + 7) % 7;
  const target = new Date(base);
  target.setDate(base.getDate() + daysUntilSaturday);

  const yyyy = target.getFullYear();
  const mm = pad2(target.getMonth() + 1);
  const dd = pad2(target.getDate());
  const isoDate = `${yyyy}-${mm}-${dd}`;
  const isToday = daysUntilSaturday === 0;
  const monthUpper = MONTH_SHORT[target.getMonth()];
  const monthTitle = MONTH_TITLE[target.getMonth()];
  const dayNum = target.getDate();

  return {
    isoDate,
    isToday,
    badgeLabel: `${isToday ? "THIS SATURDAY" : "NEXT SATURDAY"} · ${monthUpper} ${dayNum}`,
    shortLabel: `Sat, ${monthTitle} ${dayNum}`,
  };
}

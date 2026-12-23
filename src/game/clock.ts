/** The gym keeps the same hours as the clock on your phone. */
export type DayPart = 'morning' | 'day' | 'evening' | 'night';
export const partOfDay = (hour: number): DayPart => (hour < 5 || hour >= 22 ? 'night' : hour < 11 ? 'morning' : hour < 17 ? 'day' : 'evening');

/** Who is not in at this hour. Never anyone the stage line needs. */
export const NOT_IN: Record<DayPart, string[]> = { morning: ['botsana'], day: [], evening: [], night: ['botmeera', 'botrik'] };
/** Seconds between two people saying something. */
export const CHATTER: Record<DayPart, number> = { morning: 5, day: 3, evening: 1.6, night: 7 };

/** Diwali moves with the moon, so its dates are listed. */
const DIWALI: Record<number, string> = { 2026: '2026-11-08', 2027: '2027-10-29', 2028: '2028-10-17', 2029: '2029-11-05', 2030: '2030-10-26' };
/** `day` is like "2026-12-23". */
export function festive(day: string): boolean {
  const md = day.slice(5);
  if (md >= '12-20' || md <= '01-05') return true;
  const diwali = DIWALI[Number(day.slice(0, 4))];
  return Boolean(diwali) && Math.abs(Date.parse(day) - Date.parse(diwali)) <= 5 * 86_400_000;
}
export const monsoon = (day: string) => ['07', '08', '09'].includes(day.slice(5, 7));

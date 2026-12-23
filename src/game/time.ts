/** The daily challenge, streaks and team weekends all run on Indian time. */
const IST_OFFSET = 5.5 * 3600_000;
const DAY = 86_400_000;

/** "2026-12-23" in IST. */
export const istDay = (now = Date.now()): string => new Date(now + IST_OFFSET).toISOString().slice(0, 10);

export const msToIstMidnight = (now = Date.now()): number => DAY - ((now + IST_OFFSET) % DAY);

export const daysBetween = (from: string, to: string): number =>
  Math.round((Date.parse(to) - Date.parse(from)) / DAY);

/** The Saturday that starts the current team weekend, or null on a weekday. */
export function weekendKey(now = Date.now()): string | null {
  const weekday = new Date(now + IST_OFFSET).getUTCDay();
  if (weekday === 6) return istDay(now);
  if (weekday === 0) return istDay(now - DAY);
  return null;
}

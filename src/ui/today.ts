import { useEffect, useState } from 'react';
import { istDay, msToIstMidnight } from '../game/time';

/** Today's date in IST, refreshed so the daily rolls over while the page is open. */
export function useToday() {
  const [now, setNow] = useState(Date.now);
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 30_000); return () => clearInterval(t); }, []);
  return { today: istDay(now), left: msToIstMidnight(now) };
}

import { useEffect, useMemo, useState } from 'react';
import type { Bar } from '../data/bars';
import type { Daily } from '../game/daily';
import { barBoard, dailyBoard } from '../online/backend';
import { houseDailyRows, houseRows, mergeBoard, type Row } from '../online/board';
import { useGame } from '../store/game';
import { Avatar } from './bits';

export function useBoard(bar: Bar, daily?: Daily): Row[] {
  const profile = useGame((s) => s.profile);
  const [remote, setRemote] = useState<Row[]>([]);
  const day = daily?.day;
  useEffect(() => {
    let stale = false;
    void (day ? dailyBoard(day) : barBoard(bar.id)).then((rows) => { if (!stale) setRemote(rows); });
    return () => { stale = true; };
  }, [bar.id, day]);
  return useMemo(() => {
    const mine = daily ? (profile.daily.day === daily.day ? profile.daily.best : 0) : profile.bestByBar[bar.id] ?? 0;
    const you: Row = { id: profile.id, name: profile.name || 'You', weight: mine, kind: 'you', look: profile.look };
    const friends: Row[] = daily ? [] : profile.friends.filter((f) => f.barId === bar.id).map((f) => ({ ...f, kind: 'rival' }));
    return mergeBoard([you], friends, remote, daily ? houseDailyRows(bar, daily.day, daily.start) : houseRows(bar));
  }, [bar, daily, profile, remote]);
}

const TAG = { you: 'you', player: '', house: 'house', rival: 'friend' };

export function Board({ rows }: { rows: Row[] }) {
  return (
    <>
      <ol className="divide-y divide-hair">
        {rows.slice(0, 10).map((r, i) => (
          <li key={r.id} className={`flex items-center gap-3 py-2 ${r.kind === 'you' ? 'font-bold text-amber' : ''}`}>
            <span className="w-6 text-right tabular-nums">{i + 1}</span>
            {r.look ? <Avatar look={r.look} size={36} /> : <span aria-hidden className="grid size-9 place-items-center text-xl">☕</span>}
            <span className="min-w-0 flex-1 truncate">{r.name}{TAG[r.kind] && <span className="ml-2 text-sm font-medium text-foam">{TAG[r.kind]}</span>}</span>
            <span className="tabular-nums">{r.weight} kg</span>
          </li>
        ))}
      </ol>
      {rows.some((r) => r.kind === 'house') && <p className="mt-2 text-sm text-foam">House lifters are made up, to give you someone to chase.</p>}
    </>
  );
}

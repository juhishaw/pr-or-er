import { describe, expect, it } from 'vitest';
import { TRACKS, noteAt, stepTime } from '../src/audio/music';
import { STORIES } from '../src/data/stories';
import { NOT_IN, festive, monsoon, partOfDay } from '../src/game/clock';
import { nextPart } from '../src/game/stories';
import { ENTRANCE, PLATFORMS } from '../src/gym/layout';
import { findPath } from '../src/gym/path';
import { STAGE_REGULARS } from '../src/gym/regulars';

describe('music', () => {
  it('has complete bars with nothing misspelt', () => {
    for (const t of TRACKS) {
      expect(t.bass).toHaveLength(t.lead.length);
      for (const row of [...t.lead, t.bassline]) { expect(row.split(' '), `${t.name}: ${row}`).toHaveLength(16); expect(row).toMatch(/^[-\d.x ]+$/); }
      for (const row of Object.values(t.beat)) expect(row).toHaveLength(16);
      for (let n = 1; n < 64; n++) expect(stepTime(t, n)).toBeGreaterThan(stepTime(t, n - 1));
    }
  });
  it('holds long notes and skips rests', () => {
    const bar = '7 - - . -3 . . . . . . . . . . .';
    expect([noteAt(bar, 0), noteAt(bar, 1), noteAt(bar, 3), noteAt(bar, 4)]).toEqual([{ note: 7, steps: 3 }, null, null, { note: -3, steps: 1 }]);
  });
});
describe('the real clock', () => {
  it('covers all 24 hours', () => {
    expect([4, 5, 10, 11, 16, 17, 21, 22].map(partOfDay)).toEqual(['night', 'morning', 'morning', 'day', 'day', 'evening', 'evening', 'night']);
  });
  it('never sends the stage line home', () => {
    for (const out of Object.values(NOT_IN)) for (const r of STAGE_REGULARS) expect(out).not.toContain(r.id);
  });
  it('knows the festivals and the rain', () => {
    expect(['2026-12-23', '2027-01-05', '2027-01-06', '2026-11-08', '2027-11-08', '2026-06-01'].map(festive)).toEqual([true, true, false, true, false, false]);
    expect(monsoon('2027-08-01')).toBe(true);
  });
});
describe('stories', () => {
  it('moves on once a day, and only for the right deed', () => {
    const one = nextPart('botbunty', undefined, 'talk', '2026-12-23')!;
    expect(one.progress).toEqual({ seen: 1, day: '2026-12-23' });
    expect(nextPart('botbunty', undefined, 'duel', '2026-12-23')).toBeNull();
    expect(nextPart('botbunty', one.progress, 'coffee', '2026-12-23')).toBeNull();
    const two = nextPart('botbunty', one.progress, 'coffee', '2026-12-24')!;
    const three = nextPart('botbunty', two.progress, 'duel', '2026-12-25')!;
    expect([two.last, three.last]).toEqual([false, true]);
    expect(nextPart('botbunty', three.progress, 'talk', '2026-12-26')).toBeNull();
    expect(nextPart('palfriend', undefined, 'talk', '2026-12-23')).toBeNull();
  });
  it('only asks the barista and the desk for things you can do there', () => {
    expect(new Set(STORIES.botkiran.parts.map((p) => p.need))).toEqual(new Set(['coffee']));
    expect(new Set(STORIES.botshalu.parts.map((p) => p.need))).toEqual(new Set(['talk']));
  });
});
it('lets the gym cat reach its bed', () => {
  expect(findPath(ENTRANCE, { x: PLATFORMS.season.x + 72, y: PLATFORMS.season.y + 22 }).at(-1)).toMatchObject({ x: PLATFORMS.season.x + 72 });
});

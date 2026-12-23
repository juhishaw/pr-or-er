import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { cleanName } from '../../shared/codec.js';
import { BRAND } from '../brand';
import { getBar } from '../data/bars';
import { CHALKS, DECORS, OUTFITS, POWER_UPS, type Look, type PowerUpId } from '../data/cosmetics';
import { rivalOfTheDay } from '../game/daily';
import { applyRun, newProfile, type Profile, type Rewards, type RunContext } from '../game/progress';
import { COFFEE, afterDuel, shift } from '../game/people';
import type { Run } from '../game/run';
import { STORY_BEANS, nextPart } from '../game/stories';
import type { Chapter, Deed } from '../data/stories';
import { istDay } from '../game/time';
import { randomId, trashTalk, type Challenge } from '../share/links';
import { settle } from '../share/rivalry';

/** Saved state plus every change to it. Screens never edit the profile directly. */
interface Settings {
  muted: boolean; tapMode: boolean; calm: boolean | null;
  introSeen: boolean;
  /** First-visit guide: 1 walk, 2 lift, 3 meet someone, 0 finished. */
  guide: number;
}
interface Store {
  profile: Profile;
  settings: Settings;
  setName(name: string): void;
  setLook(look: Partial<Look>): void;
  setDecor(id: string): void;
  setSetting(patch: Partial<Settings>): void;
  buy(id: string): boolean;
  spendPowerUp(id: PowerUpId): void;
  setTeam(name: string | null): void;
  finishRun(run: Run, ctx: RunContext): Rewards;
  meetFriend(c: Challenge): void;
  settleChallenge(c: Challenge, weight: number): ReturnType<typeof settle>;
  notify(id: string, text: string): void;
  readInbox(): void;
  /** Negative numbers spend, never below zero. */
  earn(beans: number): void;
  feel(id: string, by: number): void;
  duelOver(id: string, won: boolean): void;
  /** Moves someone's story on, if this is what it was waiting for. */
  storyStep(id: string, deed: Deed): Chapter | null;
}

export const cleanTeam = (name: string) => cleanTeamText(name).toUpperCase();
const cleanTeamText = (name: string) => name.replace(/[^\p{L}\p{M}\p{N} '&-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 24);

const PRICED = [...OUTFITS, ...CHALKS, ...DECORS];
export const isOwned = (p: Profile, item: { id: string; cost: number }) => item.cost === 0 || p.owned.includes(item.id);

/** Version 1 had bars across a map. Keep every PR by moving it to the closest platform in the gym. */
const MOVED: Record<string, string> = { cybercity: 'speed', bandra: 'speed', sector62: 'speed', meerut: 'heavy', indiranagar: 'heavy' };
export function moveIntoOneGym(saved: any): any {
  const p = saved?.profile;
  if (!p) return saved;
  const place = (id: string) => (['newyear', 'monsoon', 'baraat'].includes(id) ? id : MOVED[id] ?? 'focus');
  const fold = (from: Record<string, number> = {}, join: (a: number, b: number) => number) => {
    const out: Record<string, number> = {};
    for (const [id, n] of Object.entries(from)) out[place(id)] = join(out[place(id)] ?? 0, n);
    return out;
  };
  const { homeBar: _gone, ...rest } = p;
  return {
    ...saved,
    profile: {
      ...rest,
      bestByBar: fold(p.bestByBar, Math.max),
      teamVolume: fold(p.teamVolume, (a, b) => a + b),
      flags: [...new Set((p.flags ?? []).map(place))],
      friends: (p.friends ?? []).map((f: { barId: string }) => ({ ...f, barId: place(f.barId) })),
    },
  };
}

export const useGame = create<Store>()(
  persist(
    (set, get) => {
      const patch = (change: Partial<Profile>) => set((s) => ({ profile: { ...s.profile, ...change } }));
      return {
        profile: newProfile(randomId()),
        settings: { muted: false, tapMode: false, calm: null, introSeen: false, guide: 0 },
        setName: (name) => patch({ name: cleanName(name) }),
        setLook: (look) => patch({ look: { ...get().profile.look, ...look } }),
        setDecor: (decor) => patch({ decor }),
        setSetting: (change) => set((s) => ({ settings: { ...s.settings, ...change } })),
        buy: (id) => {
          const p = get().profile;
          const power = POWER_UPS.find((x) => x.id === id);
          const item = power ?? PRICED.find((x) => x.id === id);
          if (!item || p.beans < item.cost || (!power && isOwned(p, item))) return false;
          patch(power
            ? { beans: p.beans - item.cost, powerUps: { ...p.powerUps, [power.id]: p.powerUps[power.id] + 1 } }
            : { beans: p.beans - item.cost, owned: [...p.owned, id] });
          return true;
        },
        earn: (beans) => patch({ beans: Math.max(0, get().profile.beans + beans) }),
        feel: (id, by) => { const { people } = get().profile; patch({ people: { ...people, [id]: shift(people[id], by) } }); },
        duelOver: (id, won) => {
          const { people, beans } = get().profile;
          patch({ people: { ...people, [id]: afterDuel(people[id], won) }, beans: Math.max(0, beans + (won ? COFFEE : -COFFEE)) });
        },
        storyStep: (id, deed) => {
          const { stories, beans } = get().profile;
          const step = nextPart(id, stories[id], deed, istDay());
          if (!step) return null;
          patch({ stories: { ...stories, [id]: step.progress }, ...(step.last ? { beans: beans + STORY_BEANS } : {}) });
          return step.part;
        },
        spendPowerUp: (id) => {
          const { powerUps } = get().profile;
          patch({ powerUps: { ...powerUps, [id]: Math.max(0, powerUps[id] - 1) } });
        },
        setTeam: (name) => patch({ team: name && cleanTeam(name).length >= 2 ? cleanTeam(name) : null, teamVolume: {}, weekend: { key: '', volume: 0 } }),
        finishRun: (run, ctx) => {
          const { profile, rewards } = applyRun(get().profile, run, ctx);
          set((s) => ({ profile, settings: s.settings.guide === 2 ? { ...s.settings, guide: 3 } : s.settings }));
          return rewards;
        },
        meetFriend: (c) => {
          const { friends, id } = get().profile;
          if (c.fromId === id || c.weight <= 0) return;
          const old = friends.find((f) => f.id === c.fromId && f.barId === c.barId);
          if (old && old.weight >= c.weight) return;
          const { fromId, name, barId, weight, look } = c;
          patch({ friends: [{ id: fromId, name, barId, weight, look, talk: trashTalk(c) }, ...friends.filter((f) => f !== old)].slice(0, 60) });
        },
        settleChallenge: (c, weight) => {
          const result = settle(get().profile.rivals, c, get().profile.id, weight);
          patch({ rivals: result.rivals });
          return result;
        },
        notify: (id, text) => {
          const { inbox } = get().profile;
          if (!inbox.some((n) => n.id === id)) patch({ inbox: [{ id, text, at: Date.now(), read: false }, ...inbox].slice(0, 20) });
        },
        readInbox: () => patch({ inbox: get().profile.inbox.map((n) => ({ ...n, read: true })) }),
      };
    },
    {
      name: BRAND.storageKey,
      version: 2,
      migrate: (saved, version) => (version < 2 ? moveIntoOneGym(saved) : saved),
      partialize: ({ profile, settings }) => ({ profile, settings }),
      // Fill in anything a newer version of the game has added.
      merge: (saved, current) => {
        const s = saved as Partial<Store> | undefined;
        return {
          ...current,
          settings: { ...current.settings, ...s?.settings },
          profile: { ...current.profile, ...s?.profile, powerUps: { ...current.profile.powerUps, ...s?.profile?.powerUps } },
        };
      },
    },
  ),
);

/** Save the new player id straight away, and keep several open tabs in step with each other. */
export function startSync() {
  useGame.setState((s) => ({ profile: { ...s.profile } }));
  window.addEventListener('storage', (e) => { if (e.key === BRAND.storageKey) void useGame.persist.rehydrate(); });
}

/** Post today's callout to the inbox, once. */
export function checkRival() {
  const { profile, notify } = useGame.getState();
  const today = istDay();
  const rival = rivalOfTheDay(today);
  if (profile.defendedOn !== today)
    notify(`rival:${today}`, `${rival.name} lifted ${rival.weight} kg in the ${getBar(rival.barId).name}. Izzat ka sawaal hai: match it today.`);
}

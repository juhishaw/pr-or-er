import { useSyncExternalStore } from 'react';
import { create } from 'zustand';
import type { Look } from '../data/cosmetics';
import type { Challenge } from '../share/links';

/** Tiny hash router, so the back button works and any static host can serve the game. */
export const ROUTES = ['lift', 'cafe', 'locker', 'play'] as const;
export type Route = (typeof ROUTES)[number];
const read = (): Route => ROUTES.find((r) => location.hash === `#/${r}`) ?? 'lift';
const subscribe = (fn: () => void) => { addEventListener('hashchange', fn); return () => removeEventListener('hashchange', fn); };
export const useRoute = () => useSyncExternalStore(subscribe, read);
export const go = (route: Route) => { location.hash = `/${route}`; };

export interface PlayMode { barId: string; daily?: string; challenge?: Challenge }
interface Session {
  mode: PlayMode | null;
  /** Changes on every retry, which remounts the game. */
  attempt: number;
  /** Earned around the gym, spent on the next ordinary run. */
  perks: { drink?: boolean; spa?: boolean; warm?: boolean; cheer?: string; spot?: { name: string; look: Look } };
}
export const useSession = create<Session>(() => ({ mode: null, attempt: 0, perks: {} }));
export function play(mode: PlayMode) {
  useSession.setState((s) => ({ mode, attempt: s.attempt + 1 }));
  go('play');
}

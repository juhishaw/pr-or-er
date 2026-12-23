import { cleanName } from '../../shared/codec.js';
import { cleanLook, type Look } from '../data/cosmetics';
import type { Row } from './board';

/**
 * Optional Supabase layer. With no env vars, `online` is false and the library is never even
 * downloaded. Every call here resolves to a harmless fallback instead of throwing, so a paused or
 * unreachable database can never break the game.
 */
const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
export const online = Boolean(url && key);

let client: Promise<import('@supabase/supabase-js').SupabaseClient> | null = null;
export function supabase() {
  client ??= import('@supabase/supabase-js').then(({ createClient }) =>
    createClient(url!, key!, { auth: { persistSession: false }, realtime: { params: { eventsPerSecond: 10 } } }));
  return client;
}

type Reply = { data: unknown; error: { message: string } | null };
async function attempt<T>(work: () => PromiseLike<Reply>, fallback: T): Promise<T> {
  if (!online) return fallback;
  try {
    const timeout = new Promise<never>((_, no) => setTimeout(() => no(new Error('Timed out')), 6000));
    const { data, error } = await Promise.race([work(), timeout]);
    if (error) throw new Error(error.message);
    return (data ?? fallback) as T;
  } catch (error) {
    console.warn('Online scores unavailable, using this device only.', error);
    return fallback;
  }
}

export interface ScorePost {
  player: string; name: string; bar: string; day: string | null; team: string | null;
  weight: number; volume: number; look: Look;
}
export const postScore = (row: ScorePost) =>
  attempt(async () => (await supabase()).from('scores').insert(row), null);

interface Raw { player: string; name: string; weight: number; look: unknown }
const toRow = (r: Raw): Row => ({
  id: r.player, name: cleanName(r.name) || 'Lifter', weight: r.weight, look: cleanLook(r.look), kind: 'player',
});

export const barBoard = async (bar: string): Promise<Row[]> =>
  (await attempt<Raw[]>(async () =>
    (await supabase()).from('best_scores').select('player,name,weight,look').eq('bar', bar)
      .order('weight', { ascending: false }).limit(20), [])).map(toRow);

export const dailyBoard = async (day: string): Promise<Row[]> =>
  (await attempt<Raw[]>(async () =>
    (await supabase()).from('daily_scores').select('player,name,weight,look').eq('day', day)
      .order('weight', { ascending: false }).limit(20), [])).map(toRow);

export interface TeamTotal { team: string; bar: string; weekend: string | null; volume: number }
export const teamTotals = (): Promise<TeamTotal[]> =>
  attempt<TeamTotal[]>(async () =>
    (await supabase()).from('team_totals').select('team,bar,weekend,volume')
      .order('volume', { ascending: false }).limit(500), []);

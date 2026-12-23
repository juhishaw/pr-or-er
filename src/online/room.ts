import { cleanName, cleanTalk } from '../../shared/codec.js';
import { CHAT_LINES } from '../data/captions';
import { cleanLook, DECORS } from '../data/cosmetics';
import { ENTRANCE, WORLD } from '../gym/layout';
import { online, supabase } from './backend';
import type { Member } from './turns';

/**
 * A shared gym. Two transports share one interface:
 *  - Supabase Realtime, when configured: friends on different phones.
 *  - BroadcastChannel otherwise: several tabs of one browser. Handy for development too.
 */
export type RoomMessage =
  | { type: 'hold'; seconds: number }
  | { type: 'meter'; power: number; centre: number; width: number }
  | { type: 'result'; ok: boolean; perfect: boolean; late: boolean }
  | { type: 'cancel' }
  | { type: 'walk'; x: number; y: number }
  | { type: 'react'; kind: 'chalk' | 'heart' | 'ooh' }
  | { type: 'chat'; line: number }
  | { type: 'say'; text: string };

export interface Room {
  update(me: Member): void;
  send(message: RoomMessage): void;
  leave(): void;
}
export interface RoomEvents {
  onMembers(members: Member[]): void;
  onMessage(from: string, message: RoomMessage): void;
}

const num = (v: unknown, min: number, max: number, or: number) =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : or;

/** Other players' data is untrusted, even in a friendly cafe. */
function cleanMember(raw: Partial<Member> | undefined): Member | null {
  if (!raw || typeof raw.id !== 'string' || !/^[a-z0-9]{6,12}$/.test(raw.id)) return null;
  return {
    id: raw.id, name: cleanName(raw.name) || 'Lifter', look: cleanLook(raw.look),
    decor: DECORS.some((d) => d.id === raw.decor) ? raw.decor! : 'none',
    joined: num(raw.joined, 0, Number.MAX_SAFE_INTEGER, 0), turns: Math.floor(num(raw.turns, 0, 9999, 0)),
    weight: num(raw.weight, 40, 600, 60), best: num(raw.best, 0, 600, 0), waiting: raw.waiting === true,
    x: num(raw.x, 0, WORLD.w, ENTRANCE.x), y: num(raw.y, 0, WORLD.h, ENTRANCE.y),
  };
}
function cleanMessage(raw: any): RoomMessage | null {
  switch (raw?.type) {
    case 'hold': return { type: 'hold', seconds: num(raw.seconds, 0.3, 4, 1) };
    case 'meter': return { type: 'meter', power: num(raw.power, 0, 1, 0), centre: num(raw.centre, 0, 1, 0.7), width: num(raw.width, 0, 0.5, 0.1) };
    case 'result': return { type: 'result', ok: raw.ok === true, perfect: raw.perfect === true, late: raw.late === true };
    case 'walk': return { type: 'walk', x: num(raw.x, 0, WORLD.w, ENTRANCE.x), y: num(raw.y, 0, WORLD.h, ENTRANCE.y) };
    case 'cancel': return { type: 'cancel' };
    case 'react': return ['chalk', 'heart', 'ooh'].includes(raw.kind) ? { type: 'react', kind: raw.kind } : null;
    case 'chat': return CHAT_LINES[raw.line] ? { type: 'chat', line: raw.line } : null;
    case 'say': { const text = cleanTalk(raw.text); return text ? { type: 'say', text } : null; }
    default: return null;
  }
}

export const cleanRoomCode = (code: string) => code.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);

export async function openRoom(code: string, me: Member, events: RoomEvents): Promise<Room> {
  if (online) {
    try { return await openSupabase(code, me, events); }
    catch (error) { console.warn('Realtime room unavailable, using this device only.', error); }
  }
  return openTabs(code, me, events);
}

async function openSupabase(code: string, first: Member, events: RoomEvents): Promise<Room> {
  const db = await supabase();
  const channel = db.channel(`room:${code}`, { config: { presence: { key: first.id }, broadcast: { self: false } } });
  channel
    .on('presence', { event: 'sync' }, () => {
      const members = Object.values(channel.presenceState<Member>())
        .map((entries) => cleanMember(entries.at(-1)))
        .filter((m): m is Member => m !== null);
      events.onMembers(members.slice(0, 12));
    })
    .on('broadcast', { event: 'msg' }, ({ payload }) => {
      const message = cleanMessage(payload?.message);
      if (message && typeof payload.from === 'string') events.onMessage(payload.from, message);
    });
  await new Promise<void>((ok, no) => {
    const timer = setTimeout(() => no(new Error('Timed out joining the room')), 8000);
    channel.subscribe((status) => {
      if (status === 'SUBSCRIBED') { clearTimeout(timer); ok(); }
      if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') { clearTimeout(timer); no(new Error(status)); }
    });
  }).catch((error) => { void db.removeChannel(channel); throw error; });
  await channel.track(first);
  return {
    update: (me) => void channel.track(me),
    send: (message) => void channel.send({ type: 'broadcast', event: 'msg', payload: { from: first.id, message } }),
    leave: () => void db.removeChannel(channel),
  };
}

function openTabs(code: string, first: Member, events: RoomEvents): Room {
  let me = first;
  const others = new Map<string, { member: Member; seen: number }>();
  const channel = new BroadcastChannel(`pr-or-er:${code}`);
  const publish = () => events.onMembers([me, ...[...others.values()].map((o) => o.member)]);
  const announce = (hello = false) => channel.postMessage({ kind: 'member', member: me, hello });
  channel.onmessage = ({ data }) => {
    if (data?.kind === 'member') {
      const member = cleanMember(data.member);
      if (!member || member.id === me.id) return;
      others.set(member.id, { member, seen: Date.now() });
      if (data.hello) announce();
      publish();
    } else if (data?.kind === 'bye') { if (others.delete(data.id)) publish(); }
    else if (data?.kind === 'msg') {
      const message = cleanMessage(data.message);
      if (message && others.has(data.from)) events.onMessage(data.from, message);
    }
  };
  // Hidden tabs run timers about once a minute, so allow a long silence before dropping someone.
  const beat = setInterval(() => {
    announce();
    let changed = false;
    for (const [id, o] of others) if (Date.now() - o.seen > 75_000) { others.delete(id); changed = true; }
    if (changed) publish();
  }, 3000);
  const bye = () => channel.postMessage({ kind: 'bye', id: me.id });
  window.addEventListener('pagehide', bye);
  announce(true);
  publish();
  return {
    update: (next) => { me = next; announce(); publish(); },
    send: (message) => channel.postMessage({ kind: 'msg', from: me.id, message }),
    leave: () => { bye(); clearInterval(beat); window.removeEventListener('pagehide', bye); channel.close(); },
  };
}

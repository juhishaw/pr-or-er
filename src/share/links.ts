import { cleanName, cleanTalk, decode, encode } from '../../shared/codec.js';
import { findBar } from '../data/bars';
import { STICKERS } from '../data/captions';
import { packLook, unpackLook, type Look } from '../data/cosmetics';

export interface Challenge {
  fromId: string;
  name: string;
  weight: number;
  barId: string;
  sticker: number | null;
  /** Typed trash talk. Wins over a sticker. */
  talk?: string;
  look: Look;
  /** Unique per link. */
  nonce: string;
  /** Set on a rematch: who it is for, and the series from the sender's side. */
  toId: string | null;
  myWins: number;
  theirWins: number;
}

const ID = /^[a-z0-9]{6,12}$/;
export const randomId = (): string =>
  Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => (b % 36).toString(36)).join('');

/** Field order is shared with api/challenge.js: name, weight and bar name come first. */
export const challengeToken = (c: Challenge): string =>
  encode([
    c.name, c.weight, findBar(c.barId)?.name ?? '', c.barId, c.fromId, c.sticker, packLook(c.look),
    c.nonce, c.toId, c.myWins, c.theirWins, cleanTalk(c.talk),
  ]);

export const challengeUrl = (c: Challenge, origin: string): string => `${origin}/c?d=${challengeToken(c)}`;

export function readChallenge(token: string | null): Challenge | null {
  const f = decode(token);
  if (!f) return null;
  const [name, weight, , barId, fromId, sticker, look, nonce, toId, myWins, theirWins, talk] = f;
  const count = (n: unknown) => Number.isInteger(n) && (n as number) >= 0 && (n as number) < 10_000;
  if (!Number.isInteger(weight) || weight < 0 || weight > 600) return null;
  if (!findBar(barId) || !ID.test(fromId) || !ID.test(nonce) || !count(myWins) || !count(theirWins)) return null;
  return {
    name: cleanName(name) || 'Mystery Lifter',
    weight, barId, fromId, nonce,
    sticker: Number.isInteger(sticker) && STICKERS[sticker] ? sticker : null,
    look: unpackLook(look),
    toId: typeof toId === 'string' && ID.test(toId) ? toId : null,
    // Older links end before this field.
    myWins, theirWins, talk: cleanTalk(talk),
  };
}

/** The trash talk on a link, typed or picked. Empty when there is none. */
export const trashTalk = (c: Pick<Challenge, 'talk' | 'sticker'>): string =>
  cleanTalk(c.talk) || (c.sticker === null ? '' : `${STICKERS[c.sticker].emoji} ${STICKERS[c.sticker].text}`);

export const challengeText = (c: Challenge): string => {
  const line = c.weight > 0 ? `Maine ${findBar(c.barId)?.name} pe ${c.weight}kg uthaya.` : 'Main toh seedha ER gaya.';
  const talk = trashTalk(c);
  return `${line} Teri baari!${talk && ` ${talk}`}`;
};

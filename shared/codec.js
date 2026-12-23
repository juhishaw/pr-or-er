// @ts-check
/**
 * Challenge links. Plain JavaScript because two places need it unchanged: the game, and the
 * Vercel function that writes the WhatsApp preview.
 *
 * The signature only stops casual editing of the URL. The key ships to every browser, so a
 * determined person can forge a link. Real protection would need a server that checks each run.
 */
const SALT = 'pr-or-er/one-more-set-bas';
const VERSION = 1;

/** @param {string} text @param {number} seed */
function fnv(text, seed) {
  let h = seed >>> 0;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
  h ^= h >>> 15;
  return (Math.imul(h, 0x2c1b3c6d) ^ (h >>> 12)) >>> 0;
}

/** @param {string} body */
const sign = (body) =>
  fnv(SALT + body, 0x811c9dc5).toString(36) + fnv(body + SALT, 0x9e3779b9).toString(36);

/** Remove control and bidi characters, trim and cap a player name.
 * @param {unknown} name */
export function cleanName(name) {
  if (typeof name !== 'string') return '';
  return Array.from(name.replace(/[\p{C}<>]/gu, '').replace(/\s+/g, ' ').trim()).slice(0, 14).join('');
}

export const TALK_MAX = 60;
/** The same for typed trash talk. Joiners stay, because Hindi and many emoji need them.
 * @param {unknown} words */
export function cleanTalk(words) {
  if (typeof words !== 'string') return '';
  return Array.from(words.replace(/\s+/g, ' ').replace(/(?![\u200c\u200d])[\p{C}<>]/gu, '').trim()).slice(0, TALK_MAX).join('');
}

/** @param {unknown[]} fields @returns {string} */
export function encode(fields) {
  const bytes = new TextEncoder().encode(JSON.stringify([VERSION, ...fields]));
  const body = btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return `${body}.${sign(body)}`;
}

/** @param {string | null | undefined} token @returns {any[] | null} the fields, or null if damaged or edited */
export function decode(token) {
  if (!token || token.length > 1200) return null;
  const [body, signature] = token.split('.');
  if (!body || signature !== sign(body)) return null;
  try {
    const binary = atob(body.replace(/-/g, '+').replace(/_/g, '/'));
    const fields = JSON.parse(new TextDecoder().decode(Uint8Array.from(binary, (c) => c.charCodeAt(0))));
    return Array.isArray(fields) && fields[0] === VERSION ? fields.slice(1) : null;
  } catch {
    return null;
  }
}

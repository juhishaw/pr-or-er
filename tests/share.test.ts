import { describe, expect, it } from 'vitest';
import { GET, personalise } from '../api/challenge.js';
import { cleanName } from '../shared/codec.js';
import { cleanLook, DEFAULT_LOOK } from '../src/data/cosmetics';
import { mergeBoard } from '../src/online/board';
import { queue, startingTurns } from '../src/online/turns';
import { challengeToken, readChallenge, trashTalk, type Challenge } from '../src/share/links';
import { settle } from '../src/share/rivalry';

const base: Challenge = {
  fromId: 'juhi0001', name: 'Juhi', weight: 140, barId: 'focus', sticker: 1, look: DEFAULT_LOOK,
  nonce: 'aaaa0001', toId: null, myWins: 0, theirWins: 0,
};
const HTML = '<title>x</title><meta property="og:title" content="x"><meta name="twitter:title" content="x">';

describe('challenge links', () => {
  it('survives a round trip, including Hindi and emoji', () => {
    const c = { ...base, name: 'जूही 💪' };
    expect(readChallenge(challengeToken(c))).toEqual({ ...c, talk: '' });
  });
  it('rejects edits, junk and bad values', () => {
    const token = challengeToken(base);
    const [body, sig] = token.split('.');
    const forged = btoa(atob(body).replace('140', '590')).replace(/=+$/, '');
    expect(readChallenge(`${forged}.${sig}`)).toBeNull();
    for (const junk of ['', 'x', 'a.b', null]) expect(readChallenge(junk)).toBeNull();
    expect(readChallenge(challengeToken({ ...base, weight: 9999 }))).toBeNull();
    expect(readChallenge(challengeToken({ ...base, barId: 'nope' }))).toBeNull();
  });
  it('cleans names and looks', () => {
    expect(cleanName('  <b>Ra\u202Ehul</b>\n ')).toBe('bRahul/b');
    expect(cleanLook({ skin: 99, hair: -1, belt: '<script>x' })).toMatchObject({ skin: 0, hair: 0, belt: 'scriptx' });
  });
});

describe('typed trash talk', () => {
  const sent = (talk: string) => readChallenge(challengeToken({ ...base, talk }))!;
  it('travels in the link, in Hindi too, and wins over a sticker', () => {
    const words = 'तेरी form देख के क्\u200dया बोलूं 👨\u200d👩\u200d👧';
    expect(trashTalk(sent(words))).toBe(words);
  });
  it('is cleaned and capped, and falls back to the sticker', () => {
    expect(sent('<b>a\u202Eb\nc').talk).toBe('bab c');
    expect(Array.from(sent('😂'.repeat(200)).talk!)).toHaveLength(60);
    expect(trashTalk(sent('  '))).toBe(trashTalk(base));
  });
});

describe('preview function', () => {
  it('writes and escapes the preview title', () => {
    expect(personalise(HTML, challengeToken(base))).toContain('content="Juhi lifted 140kg at Focus Corner. Your turn."');
    const nasty = personalise(HTML, challengeToken({ ...base, name: '"$&\'' }));
    expect(nasty).toContain('content="&#34;$&#38;&#39; lifted');
    expect(personalise(HTML, 'junk')).toBe(HTML);
  });
  it('falls back to the static page', async () => {
    const original = globalThis.fetch;
    globalThis.fetch = async () => new Response('', { status: 401 });
    const res = await GET(new Request('https://x.test/c?d=abc.def'));
    globalThis.fetch = original;
    expect([res.status, res.headers.get('location')]).toEqual([302, 'https://x.test/?d=abc.def']);
  });
});

describe('rivalry', () => {
  it('tracks a series passed back and forth by link', () => {
    // Juhi challenges Rahul, who wins and sends a rematch. Juhi wins that one.
    const rahul = settle({}, base, 'rahul001', 150);
    expect(rahul.series).toMatchObject({ me: 1, them: 0 });
    const rematch: Challenge = {
      ...base, fromId: 'rahul001', name: 'Rahul', weight: 150, nonce: 'bbbb0001', toId: 'juhi0001', myWins: 1, theirWins: 0,
    };
    const juhi = settle({}, rematch, 'juhi0001', 160);
    expect(juhi.series).toMatchObject({ name: 'Rahul', me: 1, them: 1 });
    expect(settle(juhi.rivals, rematch, 'juhi0001', 200)).toMatchObject({ counted: false, series: { me: 1, them: 1 } });
  });
  it('ignores your own link and ties score nothing', () => {
    expect(settle({}, base, 'juhi0001', 200)).toMatchObject({ counted: false, rivals: {} });
    expect(settle({}, base, 'rahul001', 140).series).toMatchObject({ me: 0, them: 0 });
  });
});

describe('boards and queues', () => {
  it('keeps one best row per person', () => {
    const rows = mergeBoard(
      [{ id: 'me', name: 'Me', weight: 100, kind: 'you' }],
      [{ id: 'me', name: 'Me', weight: 120, kind: 'player' }, { id: 'h', name: 'H', weight: 120, kind: 'house' }],
    );
    expect(rows.map((r) => [r.kind, r.weight])).toEqual([['you', 120], ['house', 120]]);
  });
  it('takes turns fairly', () => {
    const m = [{ id: 'a', turns: 1, joined: 1 }, { id: 'b', turns: 0, joined: 3 }, { id: 'c', turns: 0, joined: 2 }];
    expect(queue(m).map((x) => x.id)).toEqual(['c', 'b', 'a']);
    expect(startingTurns(m)).toBe(0);
  });
});

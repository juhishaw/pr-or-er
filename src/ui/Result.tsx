import { useEffect, useMemo, useRef, useState } from 'react';
import { TALK_MAX } from '../../shared/codec.js';
import { getAchievement } from '../data/achievements';
import { getBar } from '../data/bars';
import { STICKERS } from '../data/captions';
import { dailyFor } from '../game/daily';
import { estimatedPercentile } from '../game/lift';
import type { Scene } from '../scene/draw';
import { challengeText, challengeUrl, randomId, trashTalk, type Challenge } from '../share/links';
import { copyText, replayGif, scoreCard, shareFile, whatsappUrl, type ShareResult } from '../share/media';
import { coffeeLine } from '../share/rivalry';
import { useGame } from '../store/game';
import { Avatar, Beans, Choices, say } from './bits';
import { go, play, type PlayMode } from './nav';
import type { Finished } from './Play';

const SHARED: Record<ShareResult, string> = {
  shared: 'Shared.', saved: 'Saved to your downloads. Post it from there.', cancelled: 'Not shared.',
};

export function Result({ mode, done }: { mode: PlayMode; done: Finished }) {
  const { run, rewards, settled } = done;
  const { profile, setName } = useGame();
  const bar = getBar(run.barId);
  const heading = useRef<HTMLHeadingElement>(null);
  const [status, setStatus] = useState('');
  const c = mode.challenge;

  const title = settled && c
    ? settled.outcome === 'win' ? `You beat ${c.name}!` : settled.outcome === 'lose' ? `${c.name} wins this one` : 'Dead heat!'
    : run.best === 0 ? 'Straight to the ER' : rewards.newPr ? 'New PR!' : 'Run over';
  const margin = c ? Math.abs(run.best - c.weight) : 0;

  useEffect(() => { heading.current?.focus(); say(`${title} Best lift ${run.best} kilos.`); }, [title, run.best]);

  const tell = (text: string) => { setStatus(text); say(text); };

  const news = [
    rewards.newPr && run.best > 0 && settled && `New PR: ${run.best} kg`,
    rewards.flag && `Flag planted at ${bar.name}`,
    rewards.dailyFirst && `Daily done. Streak: ${profile.streak.count} day${profile.streak.count === 1 ? '' : 's'}`,
    rewards.dailyTarget && mode.daily && `Daily target of ${dailyFor(mode.daily).target} kg cleared`,
    rewards.defended && `Home turf defended from ${rewards.defended}`,
    ...rewards.unlocked.map((id) => `Unlocked ${getBar(id).name}`),
    ...rewards.badges.map((id) => { const a = getAchievement(id)!; return `${a.emoji} Badge: ${a.name}${a.gift ? ', plus a free power-up' : ''}`; }),
  ].filter(Boolean) as string[];

  return (
    <section aria-label="Result" className="sheet absolute inset-x-0 bottom-0 max-h-[82dvh] overflow-y-auto rounded-t-2xl border-t border-hair bg-room pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-[0_-20px_50px_#000a]">
      <div className="mx-auto max-w-xl px-5 pt-6">
        <h2 ref={heading} tabIndex={-1} className="text-3xl">{title}</h2>
        <p className="mt-1 text-foam">
          {c ? `${run.best} kg against ${c.weight} kg${margin ? `. ${margin} kg ${settled?.outcome === 'win' ? 'ahead' : 'short'}.` : '.'}`
            : run.best ? `${run.best} kg at ${bar.name}. Heavier than about ${estimatedPercentile(run.best)}% of lifters (our estimate).`
            : `${run.crashedAt} kg won. The barista has seen worse.`}
        </p>

        {settled && c && c.fromId !== profile.id && (
          <div className="mt-4 rounded-xl bg-night p-4">
            <div className="flex items-center justify-between">
              <Avatar look={profile.look} face={settled.outcome === 'lose' ? 'dizzy' : 'win'} size={64} />
              <p className="text-center">
                <span className="block font-display text-4xl tabular-nums">{settled.series.me} – {settled.series.them}</span>
                <span className="text-sm text-foam">You against {c.name}</span>
              </p>
              <Avatar look={c.look} face={settled.outcome === 'win' ? 'dizzy' : 'win'} size={64} />
            </div>
            <p className="mt-2 text-center font-bold text-amber">☕ {coffeeLine(settled.series)}</p>
            {!settled.counted && <p className="mt-1 text-center text-sm text-foam">This link was already counted, so the series did not move.</p>}
            {trashTalk(c) && <p className="mt-1 text-center text-sm [overflow-wrap:anywhere]">{c.name} said: “{trashTalk(c)}”</p>}
          </div>
        )}

        <ul className="mt-4 space-y-1">
          <li className="flex items-center gap-2"><Beans n={rewards.beans} /> beans earned</li>
          {news.map((n) => <li key={n} className="font-semibold">{n}</li>)}
        </ul>

        <div className="mt-5 grid grid-cols-2 gap-2">
          <button type="button" className="btn btn-main" onClick={() => play(mode)}>Lift again</button>
          <button type="button" className="btn" onClick={() => go('lift')}>{mode.daily ? 'Done' : 'Back to the gym'}</button>
        </div>

        <ChallengeFriend mode={mode} done={done} tell={tell} name={profile.name} setName={setName} />
        <Media done={done} tell={tell} />
        <p className="mt-3 min-h-6 text-foam">{status}</p>
      </div>
    </section>
  );
}

function ChallengeFriend({ mode, done, tell, name, setName }: {
  mode: PlayMode; done: Finished; tell: (t: string) => void; name: string; setName: (n: string) => void;
}) {
  const { profile } = useGame();
  const [sticker, setSticker] = useState(-1);
  const [talk, setTalk] = useState('');
  const [draft, setDraft] = useState(name);
  // One id per run: changing the sticker must not turn one result into several.
  const nonce = useMemo(randomId, []);
  const rival = mode.challenge && mode.challenge.fromId !== profile.id ? mode.challenge : null;
  const link: Challenge = {
    fromId: profile.id, name: profile.name || 'Mystery Lifter', weight: done.run.best, barId: done.run.barId,
    sticker: sticker < 0 ? null : sticker, talk, look: profile.look, nonce,
    toId: rival?.fromId ?? null, myWins: done.settled?.series.me ?? 0, theirWins: done.settled?.series.them ?? 0,
  };
  const url = challengeUrl(link, location.origin);
  const text = `${challengeText(link)} ${url}`;

  return (
    <div className="mt-7 border-t border-hair pt-5">
      <h3 className="text-2xl">{rival ? `Send ${rival.name} a rematch` : 'Challenge a friend'}</h3>
      <label className="mt-3 mb-4 block">
        <span className="mb-1 block font-bold">Your name on the link</span>
        <input className="field" value={draft} maxLength={14} autoComplete="nickname" placeholder="Mystery Lifter"
          onChange={(e) => { setDraft(e.target.value); setName(e.target.value); }} />
      </label>
      <label className="mb-3 block">
        <span className="mb-1 block font-bold">Write your own trash talk</span>
        <input className="field" value={talk} maxLength={TALK_MAX} autoComplete="off" placeholder="Bol kya bolna hai"
          onChange={(e) => { setTalk(e.target.value); setSticker(-1); }} />
      </label>
      <Choices label="Or pick one" value={sticker} onChange={(s) => { setSticker(s); setTalk(''); }}
        options={[{ value: -1, name: 'None' }, ...STICKERS.map((s, i) => ({ value: i, name: `${s.emoji} ${s.text}` }))]} />
      <div className="grid grid-cols-2 gap-2">
        <a className="btn btn-main" href={whatsappUrl(text)} target="_blank" rel="noopener noreferrer">Send on WhatsApp</a>
        <button type="button" className="btn" onClick={async () => tell((await copyText(url)) ? 'Link copied.' : `Copy this link: ${url}`)}>Copy link</button>
      </div>
    </div>
  );
}

function Media({ done, tell }: { done: Finished; tell: (t: string) => void }) {
  const { profile } = useGame();
  const { run, settled, best, crash } = done;
  const [card, setCard] = useState<{ blob: Blob; url: string } | null>(null);
  const series = settled?.counted ? `Series: ${settled.series.me} – ${settled.series.them} against ${settled.series.name}` : undefined;

  useEffect(() => {
    let url = '';
    let stale = false;
    // Wait for typing to settle: the name is on the card.
    const timer = setTimeout(async () => {
      try {
        const blob = await scoreCard({
          name: profile.name, look: profile.look, weight: run.best, barId: run.barId, rivalry: series,
          rank: run.best ? `Heavier than about ${estimatedPercentile(run.best)}% of lifters (our estimate)` : 'Form was great until it was not',
        });
        if (stale) return;
        url = URL.createObjectURL(blob);
        setCard({ blob, url });
      } catch (error) { console.warn('Score card failed', error); }
    }, 350);
    return () => { stale = true; clearTimeout(timer); if (url) setTimeout(() => URL.revokeObjectURL(url), 1000); };
  }, [profile.name, profile.look, run, series]);

  return (
    <div className="mt-7 border-t border-hair pt-5">
      <h3 className="text-2xl">Show off</h3>
      <div className="mt-3 flex gap-4">
        {card
          ? <img src={card.url} alt={`Score card: ${run.best} kg at ${getBar(run.barId).name}`} className="w-28 shrink-0 self-start rounded-lg" />
          : <div className="aspect-9/16 w-28 shrink-0 rounded-lg bg-night" />}
        <div className="flex flex-1 flex-col gap-2">
          <button type="button" className="btn" disabled={!card}
            onClick={async () => tell(SHARED[await shareFile(card!.blob, 'pr-or-er.png', 'PR or ER?')])}>Share score card</button>
          {best && <GifButton label="best lift" caption={`${run.best} kg. Uth gaya!`} frames={best} tell={tell} />}
          {crash && <GifButton label="crash" caption={`${run.crashedAt} kg won`} frames={crash} tell={tell} />}
          <p className="text-sm text-foam">On a phone this opens your share menu, with Instagram and WhatsApp.</p>
        </div>
      </div>
    </div>
  );
}

/** Two steps, because phones only allow sharing right after a tap and encoding takes a moment. */
function GifButton({ label, caption, frames, tell }: { label: string; caption: string; frames: Scene[]; tell: (t: string) => void }) {
  const [state, setState] = useState<{ progress: number } | { blob: Blob; url: string } | null>(null);
  useEffect(() => () => { if (state && 'url' in state) URL.revokeObjectURL(state.url); }, [state]);
  const make = async () => {
    setState({ progress: 0 });
    try {
      const blob = await replayGif(frames, caption, (progress) => setState({ progress }));
      setState({ blob, url: URL.createObjectURL(blob) });
      say(`GIF of your ${label} is ready to share.`);
    } catch (error) { console.warn(error); setState(null); tell('Could not make the GIF. Try again.'); }
  };
  if (state && 'blob' in state)
    return (
      <div className="flex items-center gap-3">
        <img src={state.url} alt={`Replay of your ${label}`} className="w-16 rounded-md" />
        <button type="button" className="btn btn-main flex-1" onClick={async () => tell(SHARED[await shareFile(state.blob, `pr-or-er-${label.replace(' ', '-')}.gif`, 'PR or ER?')])}>Share {label}</button>
      </div>
    );
  return <button type="button" className="btn" disabled={Boolean(state)} onClick={make}>{state ? `Making GIF, ${Math.round(state.progress * 100)}%` : `Make ${label} GIF`}</button>;
}

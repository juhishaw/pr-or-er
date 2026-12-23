import { useEffect, useState } from 'react';
import { ACHIEVEMENTS } from '../data/achievements';
import { getBar } from '../data/bars';
import {
  CHALKS, COLOURS, COLOUR_NAMES, DECORS, HAIRS, HAIR_COLOURS, HAIR_COLOUR_NAMES, OUTFITS, POWER_UPS, SKINS, SKIN_NAMES,
  WEDDING_OUTFITS, isWeddingSeason, type Priced,
} from '../data/cosmetics';
import { HOUSE_TEAM, houseTeamTotal } from '../game/daily';
import { liveStreak } from '../game/progress';
import { weekendKey } from '../game/time';
import { teamTotals } from '../online/backend';
import { coffeeLine } from '../share/rivalry';
import { copyText } from '../share/media';
import { cleanTeam, isOwned, useGame } from '../store/game';
import { Beans, Choices, Switch, say, useCalm } from './bits';
import { go } from './nav';
import { useToday } from './today';
import { useStage } from './useStage';

const swatches = (hex: string[], names: string[]) => hex.map((swatch, value) => ({ value, swatch, name: names[value] }));

export function Locker({ teamInvite }: { teamInvite: string | null }) {
  const game = useGame();
  const { profile, setLook, setDecor, buy } = game;
  const { look } = profile;
  const { today } = useToday();
  const { canvas, kit } = useStage(look, getBar('focus'), 100);
  const [status, setStatus] = useState('');
  const [name, setName] = useState(profile.name);
  useEffect(() => { kit?.stage.setLook(look); }, [kit, look]);
  const tell = (t: string) => { setStatus(t); say(t); };

  /** Choosing something you do not own buys it, if you can afford it. */
  const wear = (item: Priced, apply: () => void) => {
    if (!isOwned(profile, item)) {
      if (!buy(item.id)) return tell(`${item.name} costs ${item.cost} beans. You have ${profile.beans}.`);
      tell(`Bought ${item.name} for ${item.cost} beans.`);
    }
    apply();
  };
  const priced = <T extends Priced>(items: T[], extra?: (item: T) => { swatch?: string }) =>
    items.map((item, value) => ({ value, name: item.name, note: isOwned(profile, item) ? undefined : `${item.cost} beans`, ...extra?.(item) }));
  const outfits = priced(OUTFITS).filter(({ value }) => !WEDDING_OUTFITS.includes(OUTFITS[value].id) || isWeddingSeason(today) || look.outfit === value);

  return (
    <main className="mx-auto max-w-5xl px-4 pt-5 pb-12 lg:grid lg:grid-cols-[1fr_1.2fr] lg:gap-10 lg:px-6">
      <div className="lg:sticky lg:top-20 lg:self-start">
        <div className="flex items-end justify-between gap-3">
          <h1 className="text-4xl">Locker</h1>
          <p className="text-xl"><Beans n={profile.beans} /></p>
        </div>
        <div className="relative mt-4 h-80 overflow-hidden rounded-2xl lg:h-[480px]"><canvas ref={canvas} aria-hidden className="absolute inset-0 size-full" /></div>
        <dl className="mt-4 grid grid-cols-4 gap-2 text-center">
          {[['PR', `${profile.pr} kg`], ['Runs', profile.runs], ['Streak', liveStreak(profile, today)], ['Honour', profile.honour]].map(([k, v]) => (
            <div key={k}><dt className="text-sm text-foam">{k}</dt><dd className="font-display text-2xl">{v}</dd></div>
          ))}
        </dl>
      </div>

      <div className="mt-8 lg:mt-2">
        <div className="mb-5 grid grid-cols-2 gap-3">
          <label><span className="mb-1 block font-bold">Name</span>
            <input className="field" value={name} maxLength={14} autoComplete="nickname" onChange={(e) => { setName(e.target.value); game.setName(e.target.value); }} /></label>
          <label><span className="mb-1 block font-bold">Text on belt</span>
            <input className="field" value={look.belt} maxLength={8} autoComplete="off" onChange={(e) => setLook({ belt: e.target.value.replace(/[^\p{L}\p{M}\p{N} .!-]/gu, '') })} /></label>
        </div>
        <Choices label="Outfit" value={look.outfit} options={outfits} onChange={(outfit) => wear(OUTFITS[outfit], () => setLook({ outfit }))} />
        <Choices label="Outfit colour" value={look.colour} options={swatches(COLOURS, COLOUR_NAMES)} onChange={(colour) => setLook({ colour })} />
        <Choices label="Skin tone" value={look.skin} options={swatches(SKINS, SKIN_NAMES)} onChange={(skin) => setLook({ skin })} />
        <Choices label="Hair" value={look.hair} options={HAIRS.map((n, value) => ({ value, name: n }))} onChange={(hair) => setLook({ hair })} />
        <Choices label="Hair colour" value={look.hairColour} options={swatches(HAIR_COLOURS, HAIR_COLOUR_NAMES)} onChange={(hairColour) => setLook({ hairColour })} />
        <Choices label="Beard" value={look.beard} options={[{ value: 0, name: 'No' }, { value: 1, name: 'Yes' }]} onChange={(beard) => setLook({ beard })} />
        <Choices label="Chalk" value={look.chalk} options={priced(CHALKS)} onChange={(chalk) => wear(CHALKS[chalk], () => setLook({ chalk }))} />
        <Choices label="Cafe table" value={DECORS.findIndex((d) => d.id === profile.decor)} options={priced(DECORS)} onChange={(i) => wear(DECORS[i], () => setDecor(DECORS[i].id))} />

        <h2 className="mt-8 text-2xl">Power-ups</h2>
        <ul className="mt-2 divide-y divide-hair">
          {POWER_UPS.map((p) => (
            <li key={p.id} className="flex items-center gap-3 py-3">
              <span className="text-2xl" aria-hidden>{p.emoji}</span>
              <span className="flex-1"><strong>{p.name}</strong> <span className="text-foam">x{profile.powerUps[p.id]}</span><span className="block text-sm text-foam">{p.what}</span></span>
              <button type="button" className="btn" aria-label={`Buy ${p.name} for ${p.cost} beans`} disabled={profile.beans < p.cost} onClick={() => { if (buy(p.id)) tell(`Bought ${p.name}.`); }}><Beans n={p.cost} /></button>
            </li>
          ))}
        </ul>
        <p className="min-h-6 text-amber">{status}</p>

        <h2 className="mt-8 text-2xl">Badges</h2>
        <ul className="mt-3 grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-3">
          {ACHIEVEMENTS.map((a) => {
            const got = profile.achievements.includes(a.id);
            return (
              <li key={a.id} className={`flex gap-3 ${got ? '' : 'text-foam'}`}>
                <span aria-hidden className={`grid size-11 shrink-0 place-items-center rounded-full border-2 text-xl ${got ? 'border-amber bg-room' : 'border-dashed border-line grayscale'}`}>{got ? a.emoji : '?'}</span>
                <span><strong className="block leading-tight">{a.name}</strong><span className="text-sm">{a.how}</span><span className="sr-only">{got ? '. Earned' : '. Not earned yet'}</span></span>
              </li>
            );
          })}
        </ul>

        <Team invite={teamInvite} tell={tell} />
        <Rivals />

        <h2 className="mt-8 mb-1 text-2xl">Settings</h2>
        <button type="button" className="btn my-2" onClick={() => { game.setSetting({ introSeen: false }); go('lift'); }}>Show the intro again</button>
        <Switch label="Mute sound" on={game.settings.muted} onChange={(muted) => game.setSetting({ muted })} />
        <Switch label="Tap to lift" hint="One tap starts the lift, a second one ends it. No holding." on={game.settings.tapMode} onChange={(tapMode) => game.setSetting({ tapMode })} />
        <Switch label="Reduce motion" hint="No shake or slow motion. The sweet spot stays still, but is a little smaller." on={useCalm()} onChange={(calm) => game.setSetting({ calm })} />
      </div>
    </main>
  );
}

function Rivals() {
  const rivals = Object.entries(useGame((s) => s.profile.rivals));
  return (
    <>
      <h2 className="mt-8 text-2xl">Rivals</h2>
      {rivals.length === 0 && <p className="mt-1 text-foam">No rivals yet. Finish a lift and send someone the link.</p>}
      <ul className="mt-1 divide-y divide-hair">
        {rivals.map(([id, r]) => (
          <li key={id} className="flex items-center justify-between gap-3 py-3">
            <span><strong>{r.name}</strong><span className="block text-sm text-foam">{coffeeLine(r)}</span></span>
            <span className="font-display text-2xl tabular-nums"><span className="sr-only">You </span>{r.me} – {r.them}</span>
          </li>
        ))}
      </ul>
    </>
  );
}

function Team({ invite, tell }: { invite: string | null; tell: (t: string) => void }) {
  const { profile, setTeam } = useGame();
  const [draft, setDraft] = useState(invite ?? '');
  const [board, setBoard] = useState<[string, number][]>([]);
  const weekend = weekendKey();
  useEffect(() => {
    if (!weekend) return;
    void teamTotals().then((rows) => {
      const sums = new Map<string, number>();
      for (const r of rows) if (r.weekend === weekend) sums.set(r.team, (sums.get(r.team) ?? 0) + r.volume);
      setBoard([...sums]);
    });
  }, [weekend]);

  const mine = weekend && profile.weekend.key === weekend ? profile.weekend.volume : 0;
  const table = new Map(board);
  if (weekend) table.set(HOUSE_TEAM, houseTeamTotal(weekend));
  if (profile.team) table.set(profile.team, Math.max(table.get(profile.team) ?? 0, mine));

  return (
    <section>
      <h2 className="mt-8 text-2xl">Team gym</h2>
      {profile.team ? (
        <>
          <p className="mt-1">You lift for <strong className="text-amber">{profile.team}</strong>.</p>
          {weekend ? (
            <>
              <p className="mt-1 text-foam">Team weekend is on. Every kilo you lock out counts until Sunday midnight.</p>
              <ol className="mt-2 divide-y divide-hair">
                {[...table].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([team, v]) => (
                  <li key={team} className={`flex justify-between gap-3 py-2 ${team === profile.team ? 'font-bold text-amber' : ''}`}>
                    <span>{team}{team === HOUSE_TEAM && <span className="ml-2 text-sm text-foam">house</span>}</span><span className="tabular-nums">{v.toLocaleString('en-IN')} kg</span>
                  </li>
                ))}
              </ol>
            </>
          ) : <p className="mt-1 text-foam">Team against team runs every Saturday and Sunday.</p>}
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" className="btn" onClick={async () => {
              const url = `${location.origin}/?team=${encodeURIComponent(profile.team!)}`;
              tell((await copyText(url)) ? 'Team invite copied.' : `Team invite: ${url}`);
            }}>Copy team invite</button>
            <button type="button" className="btn" onClick={() => setTeam(null)}>Leave team</button>
          </div>
        </>
      ) : (
        <form className="mt-2" onSubmit={(e) => { e.preventDefault(); if (cleanTeam(draft).length >= 2) { setTeam(draft); tell(`Joined ${cleanTeam(draft)}.`); } }}>
          <label className="block"><span className="mb-1 block text-foam">{invite ? 'You have been invited to this team.' : 'Type a name to start a team. Friends join by using the same name.'}</span>
            <input className="field" value={draft} maxLength={24} autoComplete="off" placeholder="Meerut Muscle Club" onChange={(e) => setDraft(e.target.value)} /></label>
          <button type="submit" className="btn mt-2" disabled={cleanTeam(draft).length < 2}>Join team</button>
        </form>
      )}
    </section>
  );
}

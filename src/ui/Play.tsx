import { useEffect, useMemo, useRef, useState } from 'react';
import * as sfx from '../audio/sfx';
import { getBar } from '../data/bars';
import { CAPTIONS, CRASH_LINES, GOOD_LINES, PERFECT_LINES, PRAISE, TRASH, pick } from '../data/captions';
import { CROWD_LOOKS } from '../gym/regulars';
import { POWER_UPS } from '../data/cosmetics';
import { dailyFor } from '../game/daily';
import { makeLift, type Verdict } from '../game/lift';
import type { Rewards } from '../game/progress';
import { seeded } from '../game/rng';
import { afterLift, canSip, sip, startRun, type Run } from '../game/run';
import { postScore } from '../online/backend';
import type { Scene } from '../scene/draw';
import type { settle } from '../share/rivalry';
import { useGame } from '../store/game';
import { Icon, MuteButton, say } from './bits';
import { Meter } from './Meter';
import { go, useSession, type PlayMode } from './nav';
import { Result } from './Result';
import { usePress } from './usePress';
import { useStage } from './useStage';

export interface Finished {
  run: Run;
  rewards: Rewards;
  best: Scene[] | null;
  crash: Scene[] | null;
  settled: ReturnType<typeof settle> | null;
}

export function Play({ mode }: { mode: PlayMode }) {
  const bar = getBar(mode.barId);
  const daily = useMemo(() => (mode.daily ? dailyFor(mode.daily) : null), [mode.daily]);
  const start = daily?.start ?? bar.start;
  const game = useGame();
  const { look, powerUps } = game.profile;
  const { canvas, kit, calm } = useStage(look, bar, start);
  // Dailies and challenges stay fair: no extras from around the gym.
  const [run, setRun] = useState(() => {
    const { drink, spa, warm, cheer } = useSession.getState().perks;
    return startRun(bar.id, start, mode.daily || mode.challenge ? undefined : { sips: Number(!!drink) + Number(!!spa), warm: !!warm, cheered: !!cheer });
  });
  // Someone from the gym standing behind you. They save one crash.
  const [spotter] = useState(() => (mode.daily || mode.challenge ? undefined : useSession.getState().perks.spot));
  const [fan] = useState(() => (mode.daily || mode.challenge ? undefined : useSession.getState().perks.cheer));
  useEffect(() => { if (!mode.daily && !mode.challenge) useSession.setState({ perks: {} }); }, [mode]);
  const [busy, setBusy] = useState<false | 'Lifting' | 'Sipping'>(false);
  const [boosts, setBoosts] = useState({ espresso: false, chalk: false });
  const [line, setLine] = useState(() => pick(CAPTIONS));
  const [shout, setShout] = useState<{ text: string; n: number } | null>(null);
  const [done, setDone] = useState<Finished | null>(null);
  const clips = useRef<{ best: Scene[] | null; crash: Scene[] | null }>({ best: null, crash: null });
  const pad = useRef<HTMLButtonElement>(null);
  const attempt = useRef(0);
  const press = usePress(kit?.control ?? null, !busy && !done);

  // Each lift gets its own seed. Dailies derive it from the date, so everyone faces the same lift.
  const seed = useRef(0);
  const armed = `${run.weight}:${run.lifts}:${run.socksUsed}`;
  useEffect(() => { seed.current = Math.random(); }, [armed]);

  const liftFor = (r: Run, b: typeof boosts) =>
    makeLift({
      weight: r.weight, bar, stamina: r.stamina, calm, warm: r.warm, support: r.cheered ? 1.2 : 1, quiet: bar.quiet, boost: b.espresso, chalk: b.chalk,
      random: seeded(daily ? `${daily.day}:${r.weight}` : `${seed.current}`),
    });

  useEffect(() => {
    if (!kit) return;
    const behind = spotter ? [spotter.look] : [];
    kit.stage.setCrowd(bar.quiet ? behind : [...behind, ...CROWD_LOOKS]);
    if (fan) setLine(`${fan} is cheering for you.`);
    if (mode.challenge) kit.stage.setGhost({ look: mode.challenge.look, name: mode.challenge.name });
    kit.control.arm(liftFor(run, boosts));
    pad.current?.focus({ preventScroll: true });
    say(`${start} kilos loaded at ${bar.name}. Hold Space to charge, release in the sweet spot.`);
    // Only when the stage is first ready.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kit]);

  const finish = (final: Run) => {
    const c = mode.challenge;
    const settled = c ? game.settleChallenge(c, final.best) : null;
    const rewards = game.finishRun(final, {
      now: Date.now(), daily: mode.daily, wonChallenge: Boolean(settled?.counted && settled.outcome === 'win'),
    });
    const p = useGame.getState().profile;
    if (final.best > 0)
      void postScore({
        player: p.id, name: p.name || 'Lifter', bar: bar.id, day: mode.daily ?? null, team: p.team,
        weight: final.best, volume: Math.min(20000, final.volume), look: p.look,
      });
    if (rewards.badges.length || rewards.flag) sfx.coins();
    setDone({ run: final, rewards, settled, ...clips.current });
  };

  const onVerdict = async (v: Verdict) => {
    if (!kit) return;
    const { stage, control } = kit;
    const mine = ++attempt.current;
    const alive = () => mine === attempt.current;
    setBusy('Lifting');
    const hasSocks = !daily && useGame.getState().profile.powerUps.socks > 0;
    const next = afterLift(run, v, hasSocks || Boolean(spotter));
    const saved = !v.ok && !next.over;
    if (saved && !spotter) game.spendPowerUp('socks');
    const saviour = spotter ? `${spotter.name} saved you.` : 'Lucky socks saved you.';
    const text = v.ok ? pick(v.perfect ? PERFECT_LINES : GOOD_LINES) : pick(CRASH_LINES);
    const why = v.miss === 'early' ? 'Let go too early' : 'Held too long';
    setShout((s) => ({ text: v.ok ? text : why, n: (s?.n ?? 0) + 1 }));
    if (!v.ok) setLine(text);
    if (mode.challenge) stage.ghostLift(run.weight <= mode.challenge.weight);

    if (v.ok) {
      say(`${v.perfect ? 'Perfect' : 'Good'} lockout at ${run.weight} kilos.`);
      await stage.lift(v.perfect);
      if (!alive()) return;
      clips.current.best = stage.replay();
    } else {
      say(`Crash at ${run.weight} kilos. ${why}.${saved ? ` ${saviour} Try again.` : ''}`);
      await stage.crash(v.miss === 'late');
      if (!alive()) return;
      clips.current.crash = stage.replay();
      if (next.over) { setRun(next); finish(next); return; }
      setShout((s) => ({ text: `${saviour} Ek aur mauka`, n: (s?.n ?? 0) + 1 }));
      await stage.getUp();
      if (!alive()) return;
    }
    seed.current = Math.random();
    const cleared = { espresso: false, chalk: false };
    setBoosts(cleared);
    setRun(next);
    stage.setWeight(next.weight);
    // On the busier platforms the crowd talks instead of the captions.
    if (v.ok) setLine(bar.quiet ? pick(CAPTIONS) : `“${pick([...PRAISE, ...TRASH])}”`);
    setShout(null);
    control.arm(liftFor(next, cleared));
    setBusy(false);
  };

  useEffect(() => {
    if (!kit) return;
    kit.control.onHold = (lift) => kit.stage.hold(lift.chaos, lift.chargeTime);
    kit.control.onAbort = () => void kit.stage.cancel();
    kit.control.onVerdict = (v) => void onVerdict(v);
  });
  useEffect(() => () => { attempt.current = -1; }, []);

  const drink = async () => {
    if (!kit || !canSip(run)) return;
    sfx.unlock();
    setBusy('Sipping');
    const next = sip(run);
    setRun(next);
    say(`Espresso sipped. ${next.stamina} of 3 shots, ${next.sips} sips left.`);
    await kit.stage.sip();
    if (attempt.current < 0) return;
    kit.control.swap(liftFor(next, boosts));
    setBusy(false);
    pad.current?.focus({ preventScroll: true });
  };

  const boost = (id: 'espresso' | 'chalk') => {
    if (!kit) return;
    game.spendPowerUp(id);
    const next = { ...boosts, [id]: true };
    setBoosts(next);
    setRun({ ...run, usedPowerUp: { ...run.usedPowerUp, [id]: true } });
    kit.control.swap(liftFor(run, next));
    sfx.unlock();
    if (id === 'chalk') kit.stage.react('chalk'); else sfx.sip();
    say(id === 'chalk' ? 'Chalk bomb. Slower meter for this lift.' : 'Double espresso. Bigger sweet spot for this lift.');
    pad.current?.focus({ preventScroll: true });
  };

  const target = mode.challenge && mode.challenge.weight > 0
    ? `Beat ${mode.challenge.name}: ${mode.challenge.weight} kg`
    : daily ? `Today's target: ${daily.target} kg` : null;

  return (
    <main className="fixed inset-0 flex flex-col bg-night">
      <header className="flex items-center justify-between gap-3 px-3 pt-3 pb-2">
        <button type="button" className="btn" onClick={() => go('lift')}>Leave</button>
        <div className="min-w-0 text-center">
          <h1 className="truncate text-lg">{daily ? 'Daily Bar' : bar.name}</h1>
          {target && <p className="truncate text-sm text-foam">{target}</p>}
        </div>
        <MuteButton />
      </header>

      <div className="relative min-h-0 flex-1" {...press}>
        <canvas ref={canvas} aria-hidden className="pad absolute inset-0 size-full" />
        <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between p-4">
          <p className="font-display text-5xl leading-none tabular-nums" aria-label={`${run.weight} kilos on the bar`}>
            {run.weight}<span className="ml-1 text-xl text-foam">kg</span>
          </p>
          <p className="flex text-amber" role="img" aria-label={`Stamina ${run.stamina} of 3 espresso shots`}>
            {[1, 2, 3].map((i) => <Icon.Cup key={i} full={i <= run.stamina} />)}
          </p>
        </div>
        {shout && !done && (
          <p key={shout.n} aria-hidden className="pop pointer-events-none absolute inset-x-4 top-[24%] text-center font-display text-4xl text-milk [text-shadow:0_2px_14px_#000]">{shout.text}</p>
        )}
      </div>

      <div className="mx-auto w-full max-w-xl px-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
        <p className="mb-2 min-h-6 text-center text-foam">{run.stamina === 0 && !busy ? 'Thak gaye? Sip karo, sweet spot chhota ho gaya.' : line}</p>
        <Meter control={kit?.control ?? null} />
        <button
          ref={pad} type="button" data-pad {...press} disabled={Boolean(done)} aria-disabled={Boolean(busy)}
          className="pad btn btn-main mt-3 min-h-18 w-full text-xl"
        >
          {busy ? busy : game.settings.tapMode ? 'Tap to pull, tap to lock out' : 'Hold to pull, release in the stripes'}
        </button>
        <div className="mt-3 grid grid-cols-3 gap-2">
          <button type="button" className="btn flex-col !gap-0 !px-1 text-sm" onClick={drink} disabled={Boolean(busy) || !canSip(run)}>
            Sip espresso<span className="font-medium text-foam">{run.sips} left</span>
          </button>
          {(['espresso', 'chalk'] as const).map((id) => {
            const info = POWER_UPS.find((p) => p.id === id)!;
            const off = Boolean(daily) || Boolean(busy) || run.usedPowerUp[id] || powerUps[id] < 1;
            return (
              <button key={id} type="button" className="btn flex-col !gap-0 !px-1 text-sm" disabled={off} onClick={() => boost(id)}>
                {info.name}
                <span className="font-medium text-foam">{daily ? 'Not in daily' : boosts[id] ? 'Active' : run.usedPowerUp[id] ? 'Used' : `${powerUps[id]} left`}</span>
              </button>
            );
          })}
        </div>
      </div>
      {done && <Result mode={mode} done={done} />}
    </main>
  );
}


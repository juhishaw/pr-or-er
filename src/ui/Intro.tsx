import { useEffect, useState } from 'react';
import * as sfx from '../audio/sfx';
import { getBar } from '../data/bars';
import { useGame } from '../store/game';
import { Icon } from './bits';
import { useStage } from './useStage';

const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));
const LINES = ['Lock it out, and it is a PR.', 'Let go too late, and it is the ER.', 'Either way, there is coffee.'];
const STEPS = [
  { icon: Icon.Person, name: 'Walk', text: 'Tap anywhere in the gym. Drag to look around.' },
  { icon: Icon.Bar, name: 'Lift', text: 'Hold to pull, let go in the stripes.' },
  { icon: Icon.Cup, name: 'Talk', text: 'Tap people to challenge, roast or treat them.' },
];

/** First visit: the name of the game acted out, then three things to know. */
export function Intro() {
  const { profile, setName, setSetting } = useGame();
  const { canvas, kit, calm } = useStage(profile.look, getBar('focus'), 180);
  const [scene, setScene] = useState(-1);

  useEffect(() => {
    if (!kit) return;
    if (calm) { setScene(2); return; }
    let on = true;
    const { stage } = kit;
    void (async () => {
      await wait(700);
      while (on) {
        stage.hold(null, 1.2);
        await wait(1200);
        if (!on) return;
        setScene((s) => Math.max(s, 0));
        await stage.lift(true);
        if (!on) return;
        await wait(700);
        stage.hold(null, 1.1);
        await wait(1100);
        if (!on) return;
        setScene((s) => Math.max(s, 1));
        await stage.crash(true);
        await wait(1000);
        if (!on) return;
        await stage.getUp();
        if (!on) return;
        setScene(2);
        await stage.sip();
        await wait(4000);
      }
    })();
    return () => { on = false; };
  }, [kit, calm]);

  const enter = () => { sfx.unlock(); setSetting({ introSeen: true, guide: 1 }); };
  return (
    <main className="flex min-h-dvh flex-col bg-night lg:grid lg:h-dvh lg:grid-cols-[1.3fr_1fr]">
      <div className="relative h-[46dvh] min-h-72 overflow-hidden lg:h-full">
        <canvas ref={canvas} aria-hidden className="absolute inset-0 size-full" />
        <h1 className="absolute inset-x-0 top-5 text-center text-6xl [text-shadow:0_2px_18px_#000] lg:top-12 lg:text-8xl">
          <span className={`inline-block transition duration-300 ${scene >= 0 ? 'text-amber' : ''}`}>PR</span>{' or '}
          <span className={`inline-block transition duration-300 ${scene >= 1 ? '-rotate-6 text-ember' : ''}`}>ER</span>
        </h1>
      </div>
      <form className="mx-auto w-full max-w-md px-5 pt-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] lg:self-center" onSubmit={(e) => { e.preventDefault(); enter(); }}>
        <p key={scene} className="pop min-h-8 text-center text-xl font-bold">{scene < 0 ? 'Deadlifts, coffee and trash talk.' : LINES[scene]}</p>
        <ul className="mt-4 space-y-3">
          {STEPS.map(({ icon: Glyph, name, text }) => (
            <li key={name} className="flex items-center gap-3"><span className="text-amber"><Glyph /></span><p><strong>{name}.</strong> <span className="text-foam">{text}</span></p></li>
          ))}
        </ul>
        <label className="mt-5 block">
          <span className="mb-1 block font-bold">Your name</span>
          <input className="field" defaultValue={profile.name} maxLength={14} autoComplete="nickname" placeholder="Mystery Lifter" onChange={(e) => setName(e.target.value)} />
        </label>
        <button type="submit" className="btn btn-main mt-3 min-h-14 w-full text-lg">Enter the gym</button>
      </form>
    </main>
  );
}

const GUIDE = ['', 'Walk to the Focus Corner', 'Lift something', 'Tap someone and talk to them'];
/** One line at the top of the panel until a new player has tried the basics. */
export function Guide({ walk }: { walk: () => void }) {
  const { settings, setSetting } = useGame();
  const step = settings.guide;
  if (!step) return null;
  return (
    <div className="mb-3 flex items-center justify-between gap-2 border-b border-hair pb-3">
      <p><span className="text-sm text-foam">First visit, {step} of 3</span><br /><strong>{GUIDE[step]}</strong></p>
      <span className="flex shrink-0 gap-2">
        {step === 1 && <button type="button" className="btn !px-3" onClick={walk}>Take me</button>}
        <button type="button" className="btn !px-3" onClick={() => setSetting({ guide: 0 })}>Skip</button>
      </span>
    </div>
  );
}

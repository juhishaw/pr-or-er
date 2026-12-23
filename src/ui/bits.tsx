import { TALK_MAX, cleanTalk } from '../../shared/codec.js';
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { TRACKS, nextTrack, useMusic } from '../audio/music';
import * as sfx from '../audio/sfx';
import type { Look } from '../data/cosmetics';
import { drawHead, type Face } from '../scene/lifter';
import { useGame } from '../store/game';
import { create } from 'zustand';

/** Screen reader announcements. One live region in App reads whatever is said last. */
export const useVoice = create<{ text: string; n: number }>(() => ({ text: '', n: 0 }));
export const say = (text: string) => useVoice.setState((s) => ({ text, n: s.n + 1 }));

/** The player's choice wins. Otherwise follow the system setting. */
export function useCalm(): boolean {
  const choice = useGame((s) => s.settings.calm);
  const [system, setSystem] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches);
  useEffect(() => {
    const query = matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setSystem(query.matches);
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);
  return choice ?? system;
}

export function Avatar({ look, face = 'calm', size = 48 }: { look: Look; face?: Face; size?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current!;
    const px = size * Math.min(2, devicePixelRatio || 1);
    canvas.width = canvas.height = px;
    const ctx = canvas.getContext('2d')!;
    ctx.scale(px / 78, px / 78);
    drawHead(ctx, 39, 46, look, face, 0, 1);
  }, [look, face, size]);
  return <canvas ref={ref} aria-hidden style={{ width: size, height: size }} className="shrink-0 rounded-full bg-hair" />;
}

export function Dialog({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => { if (!ref.current!.open) ref.current!.showModal(); }, []);
  return (
    <dialog
      ref={ref} aria-labelledby={id} onClose={onClose}
      onClick={(e) => { if (e.target === ref.current) ref.current.close(); }}
      className="sheet m-auto mb-0 max-h-[88dvh] w-full max-w-lg overflow-y-auto rounded-t-2xl bg-room p-0 sm:mb-auto sm:rounded-2xl"
    >
      <div className="p-5">
        <div className="mb-4 flex items-start justify-between gap-4">
          <h2 id={id} className="text-2xl" tabIndex={-1} autoFocus>{title}</h2>
          <button type="button" className="btn -mt-1 !px-3" onClick={() => ref.current!.close()}>Close</button>
        </div>
        {children}
      </div>
    </dialog>
  );
}

/** One choice from a row of swatches or labels. Real radio buttons underneath. */
export function Choices<T extends string | number>({ label, options, value, onChange }: {
  label: string; value: T; onChange: (v: T) => void;
  options: { value: T; name: string; swatch?: string; note?: string }[];
}) {
  const name = useId();
  return (
    <fieldset className="mb-5">
      <legend className="mb-2 font-bold">{label}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((o) => (
          <label key={o.value} className="cursor-pointer">
            <input type="radio" name={name} className="peer sr-only" checked={value === o.value} onChange={() => onChange(o.value)} />
            {o.swatch ? (
              <span title={o.name} className="block size-11 rounded-full border-2 border-line ring-milk ring-offset-4 ring-offset-night peer-checked:ring-3 peer-focus-visible:outline-3 peer-focus-visible:outline-offset-8 peer-focus-visible:outline-zone" style={{ background: o.swatch }}>
                <span className="sr-only">{o.name}</span>
              </span>
            ) : (
              <span className="flex min-h-11 items-center gap-2 rounded-lg border-[1.5px] border-line px-3.5 font-semibold peer-checked:border-amber peer-checked:bg-amber peer-checked:text-[#21140a] peer-focus-visible:outline-3 peer-focus-visible:outline-offset-3 peer-focus-visible:outline-zone">
                {o.name}{o.note && <span className="text-sm font-medium">{o.note}</span>}
              </span>
            )}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function Switch({ label, hint, on, onChange }: { label: string; hint?: string; on: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex min-h-11 cursor-pointer items-center justify-between gap-4 py-2">
      <span><span className="block font-bold">{label}</span>{hint && <span className="block text-sm text-foam">{hint}</span>}</span>
      <input type="checkbox" role="switch" className="peer sr-only" checked={on} onChange={(e) => onChange(e.target.checked)} />
      <span aria-hidden className="relative h-7 w-12 shrink-0 rounded-full border-2 border-line bg-night after:absolute after:left-0.5 after:top-0.5 after:size-5 after:rounded-full after:bg-milk after:transition-transform peer-checked:border-amber peer-checked:bg-amber peer-checked:after:translate-x-5 peer-checked:after:bg-[#21140a] peer-focus-visible:outline-3 peer-focus-visible:outline-offset-3 peer-focus-visible:outline-zone" />
    </label>
  );
}

const stroke = { fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;
export const Icon = {
  Cup: ({ full = true }: { full?: boolean }) => (
    <svg viewBox="0 0 24 24" className="size-6" aria-hidden {...stroke}>
      <path d="M4 9h12v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5z" fill={full ? 'currentColor' : 'none'} />
      <path d="M16 10h2a2.5 2.5 0 0 1 0 5h-2" />
      {full && <path d="M8 5.5q-1-1 0-2.5M12 5.5q-1-1 0-2.5" />}
    </svg>
  ),
  Bar: () => <svg viewBox="0 0 24 24" className="size-6" aria-hidden {...stroke}><path d="M2 12h20M6 6v12M18 6v12M3.5 9v6M20.5 9v6" /></svg>,
  Map: () => <svg viewBox="0 0 24 24" className="size-6" aria-hidden {...stroke}><path d="M12 21s-6-5.6-6-11a6 6 0 0 1 12 0c0 5.400-6 11-6 11z" /><circle cx="12" cy="10" r="2" /></svg>,
  Person: () => <svg viewBox="0 0 24 24" className="size-6" aria-hidden {...stroke}><circle cx="12" cy="8" r="4" /><path d="M4.500 20.500c1-4 4-6 7.500-6s6.500 2 7.500 6" /></svg>,
  Sound: ({ off }: { off: boolean }) => (
    <svg viewBox="0 0 24 24" className="size-6" aria-hidden {...stroke}>
      <path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500z" />
      {off ? <path d="M16 9.500l5 5M21 9.500l-5 5" /> : <path d="M15.500 9a4 4 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11" />}
    </svg>
  ),
  Music: ({ on }: { on: boolean }) => (
    <svg viewBox="0 0 24 24" className="size-6" aria-hidden {...stroke}>
      <path d="M9 18V6l10-2v12" /><ellipse cx="6.500" cy="18" rx="2.500" ry="2" fill={on ? 'currentColor' : 'none'} /><ellipse cx="16.500" cy="16" rx="2.500" ry="2" fill={on ? 'currentColor' : 'none'} />
    </svg>
  ),
  Bean: () => <svg viewBox="0 0 24 24" className="size-5" aria-hidden><ellipse cx="12" cy="12" rx="6.500" ry="9.500" transform="rotate(35 12 12)" fill="#c98a4b" /><path d="M16.500 5.500c-3 3-1 6-4.500 7s-2.500 4.500-4.500 6" stroke="#4a2a14" strokeWidth="2" fill="none" /></svg>,
};

export function Beans({ n }: { n: number }) {
  return <span className="inline-flex items-center gap-1 font-bold tabular-nums"><Icon.Bean />{n}<span className="sr-only"> espresso beans</span></span>;
}
export function MuteButton() {
  const muted = useGame((s) => s.settings.muted);
  const set = useGame((s) => s.setSetting);
  return (
    <button type="button" className="btn !px-2.5" aria-pressed={muted} aria-label="Mute sound" onClick={() => set({ muted: !muted })}>
      <Icon.Sound off={muted} />
    </button>
  );
}

/** Press for the next song. After the last one it goes quiet. */
export function MusicButton() {
  const track = useMusic((s) => s.track);
  const press = () => {
    if (useGame.getState().settings.muted) { useGame.getState().setSetting({ muted: false }); sfx.setMuted(false); }
    const t = nextTrack();
    announce(t ? `Now playing: ${t.name}` : 'Music off');
  };
  return (
    <button type="button" className={`btn !px-2.5 ${track === null ? '' : '!border-amber !text-amber'}`} onClick={press}
      aria-label={track === null ? 'Play music' : `Playing ${TRACKS[track].name}. ${track + 1 < TRACKS.length ? 'Next song' : 'Turn music off'}`}>
      <Icon.Music on={track !== null} />
    </button>
  );
}

/** One short line at the top of the gym that goes away by itself. */
export const useNotice = create<{ text: string }>(() => ({ text: '' }));
let clear = 0;
export function announce(text: string, ms = 4500) {
  say(text);
  useNotice.setState({ text });
  clearTimeout(clear);
  clear = window.setTimeout(() => useNotice.setState({ text: '' }), ms);
}

/** Type your own words and send them. */
export function TalkForm({ onSay, label = 'Write your own trash talk', className = '' }: { onSay: (text: string) => void; label?: string; className?: string }) {
  const [draft, setDraft] = useState('');
  return (
    <form className={`flex gap-2 ${className}`} onSubmit={(e) => { e.preventDefault(); const text = cleanTalk(draft); if (text) { onSay(text); setDraft(''); } }}>
      <input className="field min-w-0 flex-1" aria-label={label} placeholder={label} value={draft} maxLength={TALK_MAX} autoComplete="off" enterKeyHint="send" onChange={(e) => setDraft(e.target.value)} />
      <button type="submit" className="btn">Say it</button>
    </form>
  );
}

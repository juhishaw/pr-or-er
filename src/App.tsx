import { useEffect, useState } from 'react';
import * as sfx from './audio/sfx';
import { BRAND } from './brand';
import { readChallenge, type Challenge } from './share/links';
import { checkRival, cleanTeam, startSync, useGame } from './store/game';
import { Beans, Dialog, Icon, MusicButton, useVoice } from './ui/bits';
import { Cafe } from './ui/Cafe';
import { Gym } from './ui/Gym';
import { Intro } from './ui/Intro';
import { Landing } from './ui/Landing';
import { Locker } from './ui/Locker';
import { useRoute, useSession, type Route } from './ui/nav';
import { Play } from './ui/Play';

/** Read an incoming link once, then tidy the address bar so a refresh does not repeat it. */
const params = new URLSearchParams(location.search);
const incoming = {
  token: params.get('d'), challenge: readChallenge(params.get('d')), room: params.get('room'),
  team: params.get('team') ? cleanTeam(params.get('team')!) : null,
};
if (incoming.token || incoming.room || incoming.team) {
  history.replaceState(null, '', `/${incoming.room ? '#/cafe' : incoming.team ? '#/locker' : ''}`);
}

const TABS: { route: Route; name: string; icon: () => React.ReactNode }[] = [
  { route: 'lift', name: 'Gym', icon: Icon.Bar },
  { route: 'locker', name: 'Locker', icon: Icon.Person },
];

export function App() {
  const route = useRoute();
  const { mode, attempt } = useSession();
  const muted = useGame((s) => s.settings.muted);
  const introSeen = useGame((s) => s.settings.introSeen);
  const [challenge, setChallenge] = useState<Challenge | null>(incoming.challenge);
  const [broken, setBroken] = useState(Boolean(incoming.token && !incoming.challenge));

  useEffect(() => {
    startSync();
    checkRival();
    if (incoming.challenge) useGame.getState().meetFriend(incoming.challenge);
  }, []);
  useEffect(() => { sfx.setMuted(muted); }, [muted]);
  useEffect(() => { if (route !== 'lift') setChallenge(null); window.scrollTo(0, 0); }, [route]);

  const playing = route === 'play' && mode;
  return (
    <>
      <Voice />
      {playing ? <Play key={attempt} mode={mode} />
        : challenge ? <Landing challenge={challenge} onSkip={() => setChallenge(null)} />
        : !introSeen && !broken && route !== 'cafe' && route !== 'locker' ? <Intro />
        : (
          <>
            <Nav route={route} />
            <div className="pb-20 sm:pb-0">
              {broken && (
                <div className="mx-auto mt-3 flex max-w-xl items-center justify-between gap-3 rounded-xl bg-room p-4">
                  <p>That challenge link is damaged or was edited. Ask your friend to send it again.</p>
                  <button type="button" className="btn" onClick={() => setBroken(false)}>OK</button>
                </div>
              )}
              {route === 'cafe' ? <Cafe invite={incoming.room} /> : route === 'locker' ? <Locker teamInvite={incoming.team} /> : <Gym />}
            </div>
          </>
        )}
    </>
  );
}

function Voice() {
  const { text, n } = useVoice();
  // The changing key makes screen readers repeat a message that is the same as the last one.
  return <div aria-live="polite" className="sr-only"><span key={n}>{text}</span></div>;
}

function Nav({ route }: { route: Route }) {
  const { profile, readInbox } = useGame();
  const [open, setOpen] = useState(false);
  const unread = profile.inbox.filter((n) => !n.read).length;
  const here = route === 'locker' ? 'locker' : 'lift';
  return (
    <header className="sticky top-0 z-20 border-b border-hair bg-night">
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-2 lg:px-6">
        <p className="font-display text-xl">{BRAND.name}</p>
        <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-20 border-t border-hair bg-night pb-[env(safe-area-inset-bottom)] sm:static sm:border-0 sm:pb-0">
          <ul className="grid grid-cols-2 sm:flex sm:gap-1">
            {TABS.map(({ route: r, name, icon: Glyph }) => (
              <li key={r}>
                <a href={`#/${r}`} aria-current={here === r ? 'page' : undefined}
                  className="flex min-h-14 flex-col items-center justify-center rounded-lg text-sm font-semibold text-foam aria-[current=page]:text-amber sm:min-h-11 sm:flex-row sm:gap-2 sm:px-4 sm:text-base">
                  <Glyph />{name}
                </a>
              </li>
            ))}
          </ul>
        </nav>
        <div className="flex items-center gap-2 sm:gap-3">
          <Beans n={profile.beans} />
          <MusicButton />
          <button type="button" className="btn relative !px-2.5" onClick={() => setOpen(true)} aria-label={`Messages, ${unread} unread`}>
            <svg viewBox="0 0 24 24" className="size-6" aria-hidden fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M6 10a6 6 0 0 1 12 0c0 6 2 7 2 7H4s2-1 2-7M10 20.500h4" /></svg>
            {unread > 0 && <span className="absolute -top-1.5 -right-1.5 grid size-5 place-items-center rounded-full bg-ember text-xs font-bold text-night">{unread}</span>}
          </button>
        </div>
      </div>
      {open && (
        <Dialog title="Messages" onClose={() => { setOpen(false); readInbox(); }}>
          {profile.inbox.length === 0 && <p className="text-foam">Nothing yet. Challengers will show up here.</p>}
          <ul className="divide-y divide-hair">
            {profile.inbox.map((n) => <li key={n.id} className="py-3"><p className={n.read ? '' : 'font-bold'}>{n.text}</p><p className="text-sm text-foam">{new Date(n.at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</p></li>)}
          </ul>
        </Dialog>
      )}
    </header>
  );
}

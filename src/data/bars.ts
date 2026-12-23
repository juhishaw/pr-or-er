/**
 * The barbells you can lift in the gym. Each one is a platform with its own personality.
 * Where they stand on the floor is set in src/gym/layout.ts.
 */
export interface HouseLifter {
  name: string;
  weight: number;
}

export interface Bar {
  id: string;
  name: string;
  /** PR needed before you can lift here. */
  unlockAt: number;
  /** First weight of a run, in kg. */
  start: number;
  /** 1 is normal. Higher fills the meter faster. */
  speed: number;
  /** 1 is normal. Lower makes the sweet spot narrower. */
  room: number;
  /** 1 is normal. Higher makes the sweet spot wander more. */
  drift: number;
  flavour: string;
  accent: string;
  /** A quiet platform has no crowd and no mid-lift surprises. */
  quiet?: boolean;
  slippery?: boolean;
  /** Only open when this returns true. Month is 1-12. Seasons must not overlap: they share one spot. */
  season?: { label: string; open: (month: number, day: number) => boolean };
  /** Fictional regulars who fill the board until real people do. */
  house: HouseLifter[];
}

const house = (...pairs: [string, number][]): HouseLifter[] =>
  pairs.map(([name, weight]) => ({ name, weight }));

export const BARS: Bar[] = [
  {
    id: 'focus', name: 'Focus Corner', unlockAt: 0, start: 60, speed: 1, room: 1, drift: 1, accent: '#f5a524', quiet: true,
    flavour: 'Headphones on, world off. No crowd, no cat, no commentary.',
    house: house(['Filter Kiran', 120], ['Decaf Deepak', 100], ['Mute Mode Meera', 80]),
  },
  {
    id: 'speed', name: 'Speed Platform', unlockAt: 80, start: 70, speed: 1.2, room: 1, drift: 1.2, accent: '#8ecbff',
    flavour: 'The meter runs fast and the crowd runs its mouth.',
    house: house(['Deadline Divya', 150], ['Hotfix Harsh', 130], ['Cutting Chai Chirag', 100]),
  },
  {
    id: 'heavy', name: 'Heavy Corner', unlockAt: 120, start: 100, speed: 1.05, room: 0.9, drift: 1, accent: '#ff8a5c',
    flavour: 'Desi akhada energy. Starts at 100 kg, so warm up first.',
    house: house(['Pehelwan Pappu', 190], ['Doodh Dahi Dev', 160], ['Gajak Gauri', 130]),
  },
  {
    id: 'newyear', name: 'Resolution Platform', unlockAt: 0, start: 40, speed: 0.95, room: 1.05, drift: 1, accent: '#ffe9a8',
    flavour: 'Starts at 40 kg. "Kal se pakka gym."',
    season: { label: 'Here from 20 December to 31 January', open: (m, d) => (m === 12 && d >= 20) || m === 1 },
    house: house(['January Joiner Jay', 110], ['Diet Kal Se Dolly', 80], ['Membership Manav', 50]),
  },
  {
    id: 'monsoon', name: 'Monsoon Platform', unlockAt: 0, start: 60, speed: 1, room: 1, drift: 2, accent: '#8ecbff', slippery: true,
    flavour: 'The roof leaks. The sweet spot slides.',
    season: { label: 'Here from July to September', open: (m) => m >= 7 && m <= 9 },
    house: house(['Pakoda Pooja', 130], ['Chhata Chetan', 100], ['Puddle Puneet', 80]),
  },
  {
    id: 'baraat', name: 'Baraat Platform', unlockAt: 0, start: 60, speed: 1.1, room: 1, drift: 1.4, accent: '#ff7d9c',
    flavour: 'DJ wale babu, plate load kar do.',
    season: { label: 'Here in wedding season, November to February', open: (m, d) => m === 11 || (m === 12 && d < 20) || m === 2 },
    house: house(['Phoophaji Prem', 140], ['Naagin Neetu', 110], ['Buffet Bharat', 80]),
  },
];

/** The crowd stage: one lift per turn, shared by everyone in the gym. It has no leaderboard of its own. */
export const STAGE_BAR: Bar = {
  id: 'stage', name: 'Crowd Stage', unlockAt: 0, start: 60, speed: 1, room: 1, drift: 1, accent: '#ffd166',
  flavour: 'Join the line, wait your turn, lift in front of everyone.', house: [],
};

const byId = new Map(BARS.map((bar) => [bar.id, bar]));

export const findBar = (id: string): Bar | undefined => byId.get(id);
export const getBar = (id: string): Bar => byId.get(id) ?? BARS[0];

/** Month and day in IST decide which seasonal platform is out. */
export function isOpen(bar: Bar, istDay: string): boolean {
  if (!bar.season) return true;
  const [, month, day] = istDay.split('-').map(Number);
  return bar.season.open(month, day);
}
export const seasonalBar = (istDay: string): Bar | null => BARS.find((b) => b.season && isOpen(b, istDay)) ?? null;

/** Lift this much on a platform to plant your flag on it. */
export const championWeight = (bar: Bar): number => Math.max(...bar.house.map((h) => h.weight));

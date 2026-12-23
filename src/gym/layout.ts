import type { Bar } from '../data/bars';

/**
 * The floor plan of the one gym. Units match the lifter drawing at half size, so a person is about
 * 90 tall. x goes right, y goes down (towards the viewer). Furniture is placed by its footprint.
 */
export const WORLD = { w: 1500, h: 1200 };

export type ZoneId = 'floor' | 'bar' | 'locker' | 'spa' | 'desk';
export interface Point { x: number; y: number }
export interface Rect extends Point { w: number; h: number }

export interface Zone { id: ZoneId; name: string; short: string; rect: Rect; door: Point }
export const ZONES: Zone[] = [
  { id: 'floor', name: 'Lifting floor', short: 'Lift', rect: { x: 0, y: 120, w: 900, h: 660 }, door: { x: 460, y: 540 } },
  { id: 'bar', name: 'Coffee and juice bar', short: 'Cafe', rect: { x: 920, y: 120, w: 580, h: 520 }, door: { x: 1180, y: 330 } },
  { id: 'locker', name: 'Locker room', short: 'Lockers', rect: { x: 0, y: 800, w: 560, h: 400 }, door: { x: 240, y: 890 } },
  { id: 'spa', name: 'Spa', short: 'Spa', rect: { x: 920, y: 660, w: 580, h: 540 }, door: { x: 1190, y: 940 } },
  { id: 'desk', name: 'Front desk', short: 'Desk', rect: { x: 580, y: 780, w: 320, h: 420 }, door: { x: 740, y: 985 } },
];
export const zoneAt = (p: Point): Zone =>
  ZONES.find(({ rect: r }) => p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h) ?? ZONES[0];

/** Low walls with gaps for doors. */
export const WALLS: Rect[] = [
  { x: 0, y: 780, w: 640, h: 20 }, { x: 860, y: 780, w: 60, h: 20 },
  { x: 900, y: 120, w: 20, h: 170 }, { x: 900, y: 480, w: 20, h: 300 },
  { x: 920, y: 640, w: 580, h: 20 },
  { x: 560, y: 800, w: 20, h: 120 }, { x: 560, y: 1070, w: 20, h: 130 },
  { x: 900, y: 800, w: 20, h: 120 }, { x: 900, y: 1070, w: 20, h: 130 },
];

export type PropKind =
  | 'barbell' | 'dumbbells' | 'treadmill' | 'counter' | 'table' | 'lockers' | 'bench' | 'icebath' | 'sauna' | 'lounger' | 'desk' | 'plant' | 'machine';
export interface Prop extends Rect { kind: PropKind; id?: string }

/** Middle of each lifting platform. The lifter stands just behind the bar. */
export const PLATFORMS: Record<string, Point> = {
  focus: { x: 150, y: 330 }, stage: { x: 460, y: 340 }, speed: { x: 755, y: 270 }, heavy: { x: 150, y: 640 }, season: { x: 755, y: 620 },
};
export const liftSpot = (platform: string): Point => ({ x: PLATFORMS[platform].x, y: PLATFORMS[platform].y - 26 });

const TABLES: Point[] = [{ x: 1020, y: 390 }, { x: 1210, y: 430 }, { x: 1400, y: 385 }, { x: 1090, y: 560 }, { x: 1320, y: 560 }];

export const PROPS: Prop[] = [
  ...Object.entries(PLATFORMS).map(([id, p]): Prop => ({ kind: 'barbell', id, x: p.x - 74, y: p.y - 5, w: 148, h: 10 })),
  { kind: 'dumbbells', x: 330, y: 126, w: 250, h: 26 },
  { kind: 'treadmill', x: 370, y: 640, w: 56, h: 70 }, { kind: 'treadmill', x: 490, y: 640, w: 56, h: 70 },
  { kind: 'counter', x: 1010, y: 215, w: 390, h: 32 },
  { kind: 'machine', x: 940, y: 150, w: 26, h: 18 },
  ...TABLES.map((p): Prop => ({ kind: 'table', x: p.x - 28, y: p.y - 13, w: 56, h: 26 })),
  { kind: 'lockers', x: 40, y: 812, w: 400, h: 26 },
  { kind: 'bench', x: 130, y: 985, w: 220, h: 24 },
  { kind: 'icebath', x: 990, y: 760, w: 190, h: 100 },
  { kind: 'sauna', x: 1290, y: 735, w: 180, h: 34 },
  { kind: 'lounger', x: 1000, y: 1060, w: 110, h: 40 }, { kind: 'lounger', x: 1170, y: 1060, w: 110, h: 40 },
  { kind: 'desk', x: 660, y: 905, w: 160, h: 28 },
  { kind: 'plant', x: 866, y: 130, w: 22, h: 16 }, { kind: 'plant', x: 1460, y: 600, w: 22, h: 16 }, { kind: 'plant', x: 595, y: 1165, w: 22, h: 16 },
  { kind: 'plant', x: 865, y: 1165, w: 22, h: 16 }, { kind: 'plant', x: 1440, y: 1150, w: 22, h: 16 }, { kind: 'plant', x: 15, y: 1160, w: 22, h: 16 },
];

/** Places to sit or stand around. */
export interface Hangout extends Point { zone: ZoneId; sit: boolean }
export const HANGOUTS: Hangout[] = [
  ...TABLES.flatMap((p): Hangout[] => [-1, 1].map((s) => ({ x: p.x + s * 50, y: p.y + 4, zone: 'bar', sit: true }))),
  { x: 180, y: 998, zone: 'locker', sit: true }, { x: 300, y: 998, zone: 'locker', sit: true }, { x: 420, y: 900, zone: 'locker', sit: false },
  { x: 1055, y: 1078, zone: 'spa', sit: true }, { x: 1225, y: 1078, zone: 'spa', sit: true }, { x: 1335, y: 756, zone: 'spa', sit: true },
  { x: 430, y: 185, zone: 'floor', sit: false }, { x: 530, y: 185, zone: 'floor', sit: false }, { x: 840, y: 1010, zone: 'desk', sit: false },
];
/** Where the crowd stands to watch the stage. */
export const CROWD: Point[] = [{ x: 335, y: 455 }, { x: 405, y: 480 }, { x: 515, y: 480 }, { x: 590, y: 455 }, { x: 318, y: 390 }, { x: 604, y: 390 }];

export type StationId = 'focus' | 'stage' | 'speed' | 'heavy' | 'season' | 'treadmill' | 'counter' | 'machine' | 'locker' | 'ice' | 'sauna' | 'desk';
export interface Station extends Point { id: StationId; zone: ZoneId; name: string }
const platformStation = (id: 'focus' | 'stage' | 'speed' | 'heavy' | 'season', name: string): Station =>
  ({ id, zone: 'floor', name, x: PLATFORMS[id].x, y: PLATFORMS[id].y + 48 });

export const STATIONS: Station[] = [
  platformStation('focus', 'Focus Corner'), platformStation('stage', 'Crowd Stage'), platformStation('speed', 'Speed Platform'),
  platformStation('heavy', 'Heavy Corner'), platformStation('season', 'Season platform'),
  { id: 'treadmill', zone: 'floor', name: 'Treadmill', x: 458, y: 735 },
  { id: 'counter', zone: 'bar', name: 'Coffee and juice counter', x: 1205, y: 330 },
  { id: 'machine', zone: 'bar', name: 'Stage line machine', x: 955, y: 205 },
  { id: 'locker', zone: 'locker', name: 'Your locker', x: 240, y: 880 },
  { id: 'ice', zone: 'spa', name: 'Ice bath', x: 1085, y: 905 },
  { id: 'sauna', zone: 'spa', name: 'Sauna', x: 1380, y: 815 },
  { id: 'desk', zone: 'desk', name: 'Notice board', x: 740, y: 975 },
];
export const getStation = (id: StationId): Station => STATIONS.find((s) => s.id === id)!;
export const ENTRANCE: Point = { x: 740, y: 1130 };

/** The bar data behind a platform. Only the seasonal spot changes during the year. */
export const platformBar = (id: StationId, bars: Bar[], season: Bar | null): Bar | null =>
  id === 'season' ? season : bars.find((b) => b.id === id && !b.season) ?? null;

/** Everything a lifter can wear, plus what costs beans. Order matters: links store the index. */
export interface Look {
  skin: number;
  hair: number;
  hairColour: number;
  beard: number;
  outfit: number;
  colour: number;
  chalk: number;
  belt: string;
}

export const SKINS = ['#ffdcb8', '#efbd8d', '#d69a66', '#b57845', '#8b5630', '#5d3820'];
export const SKIN_NAMES = ['Porcelain', 'Wheat', 'Honey', 'Almond', 'Cocoa', 'Espresso'];
export const HAIRS = ['Short', 'Bun', 'Ponytail', 'Curly', 'Turban', 'Hijab', 'Bald'];
export const HAIR_COLOURS = ['#1d1614', '#4a2c1b', '#8d4a22', '#c9c2ba', '#b8324a'];
export const HAIR_COLOUR_NAMES = ['Black', 'Brown', 'Mehendi', 'Silver', 'Cherry'];
export const COLOURS = ['#d8432f', '#2f6fd8', '#f0a01e', '#2e9e6b', '#8d56c9', '#e8e0d4', '#e0568d', '#2c2a33'];
export const COLOUR_NAMES = ['Red', 'Blue', 'Amber', 'Green', 'Purple', 'Cream', 'Pink', 'Charcoal'];

export interface Priced {
  id: string;
  name: string;
  /** Beans. 0 is free for everyone. */
  cost: number;
}

export const OUTFITS: Priced[] = [
  { id: 'singlet', name: 'Singlet', cost: 0 },
  { id: 'tee', name: 'Gym tee', cost: 0 },
  { id: 'hoodie', name: 'Hoodie', cost: 60 },
  { id: 'sherwani', name: 'Sherwani', cost: 0 },
  { id: 'lehenga', name: 'Lehenga', cost: 0 },
  { id: 'barista', name: 'Barista apron', cost: 90 },
  { id: 'tiger', name: 'Tiger singlet', cost: 140 },
];
/** Wedding outfits are free, but only go on the rack in wedding season. */
export const WEDDING_OUTFITS = ['sherwani', 'lehenga'];
export const isWeddingSeason = (istDay: string) => [11, 12, 1, 2].includes(Number(istDay.slice(5, 7)));

export const CHALKS: (Priced & { hex: string })[] = [
  { id: 'chalk-white', name: 'White', cost: 0, hex: '#f4efe6' },
  { id: 'chalk-amber', name: 'Haldi', cost: 40, hex: '#ffc145' },
  { id: 'chalk-pink', name: 'Gulaal', cost: 40, hex: '#ff7fb0' },
  { id: 'chalk-blue', name: 'Neel', cost: 40, hex: '#7fbcff' },
];
export const DECORS: (Priced & { emoji: string })[] = [
  { id: 'none', name: 'Clean table', cost: 0, emoji: '' },
  { id: 'cactus', name: 'Cactus', cost: 30, emoji: '🌵' },
  { id: 'diya', name: 'Diya', cost: 40, emoji: '🪔' },
  { id: 'samosa', name: 'Samosa plate', cost: 50, emoji: '🥟' },
  { id: 'trophy', name: 'Mini trophy', cost: 120, emoji: '🏆' },
];

export type PowerUpId = 'espresso' | 'chalk' | 'socks';
export const POWER_UPS: { id: PowerUpId; name: string; emoji: string; cost: number; what: string }[] = [
  { id: 'espresso', name: 'Double espresso', emoji: '☕', cost: 30, what: 'Bigger sweet spot for one lift' },
  { id: 'chalk', name: 'Chalk bomb', emoji: '💨', cost: 30, what: 'Slower meter for one lift' },
  { id: 'socks', name: 'Lucky socks', emoji: '🧦', cost: 50, what: 'Saves you from one crash' },
];

export const DEFAULT_LOOK: Look = {
  skin: 2, hair: 0, hairColour: 0, beard: 0, outfit: 0, colour: 0, chalk: 0, belt: 'PR',
};

const clampIndex = (value: unknown, length: number) =>
  Number.isInteger(value) && (value as number) >= 0 && (value as number) < length ? (value as number) : 0;

/** Looks arrive from links and other players, so never trust them. */
export function cleanLook(raw: unknown): Look {
  const r = (raw ?? {}) as Partial<Look>;
  return {
    skin: clampIndex(r.skin, SKINS.length),
    hair: clampIndex(r.hair, HAIRS.length),
    hairColour: clampIndex(r.hairColour, HAIR_COLOURS.length),
    beard: clampIndex(r.beard, 2),
    outfit: clampIndex(r.outfit, OUTFITS.length),
    colour: clampIndex(r.colour, COLOURS.length),
    chalk: clampIndex(r.chalk, CHALKS.length),
    belt: typeof r.belt === 'string' ? r.belt.replace(/[^\p{L}\p{M}\p{N} .!-]/gu, '').slice(0, 8) : '',
  };
}
export const packLook = (l: Look): (number | string)[] =>
  [l.skin, l.hair, l.hairColour, l.beard, l.outfit, l.colour, l.chalk, l.belt];
export function unpackLook(raw: unknown): Look {
  const a = Array.isArray(raw) ? raw : [];
  return cleanLook({ skin: a[0], hair: a[1], hairColour: a[2], beard: a[3], outfit: a[4], colour: a[5], chalk: a[6], belt: a[7] });
}

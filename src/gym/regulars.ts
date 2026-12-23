import { DEFAULT_LOOK, type Look } from '../data/cosmetics';

/** Made-up people who keep the gym busy when you are alone. */
export interface Regular { id: string; name: string; look: Look }
const person = (id: string, name: string, look: Partial<Look>): Regular => ({ id, name, look: { ...DEFAULT_LOOK, belt: '', ...look } });

/** They stand in line and take turns on the crowd stage. */
export const STAGE_REGULARS: Regular[] = [
  person('botbunty', 'Bunty', { skin: 1, hair: 4, beard: 1, colour: 2 }),
  person('botpinky', 'Pinky', { skin: 3, hair: 2, outfit: 1, colour: 6 }),
  person('botdeepak', 'Decaf Deepak', { skin: 2, hair: 6, beard: 1, outfit: 1, colour: 3 }),
];
/** They only wander, sit and chat. */
export const WANDERERS: Regular[] = [
  person('botmeera', 'Meera', { skin: 4, hair: 1, outfit: 2, colour: 4 }),
  person('botsana', 'Sana', { skin: 1, hair: 5, outfit: 1, colour: 1 }),
];
export const BARISTA = person('botkiran', 'Filter Kiran', { skin: 3, hair: 3, outfit: 5, colour: 3 });
export const RECEPTION = person('botshalu', 'Shalu ji', { skin: 2, hair: 0, hairColour: 3, outfit: 1, colour: 7 });
export const RUNNER = person('botrik', 'Cardio Rik', { skin: 5, hair: 0, colour: 0 });
/** They live on a platform and step aside when you want it. */
export const PLATFORM_REGULARS = [
  { ...person('botpappu', 'Pehelwan Pappu', { skin: 2, hair: 0, beard: 1, colour: 0 }), platform: 'heavy', weight: 190 },
  { ...person('botdivya', 'Deadline Divya', { skin: 3, hair: 2, outfit: 0, colour: 4 }), platform: 'speed', weight: 120 },
];
export const CROWD_LOOKS = [...STAGE_REGULARS, ...WANDERERS, RUNNER].map((r) => r.look);

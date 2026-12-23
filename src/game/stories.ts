import { STORIES, type Chapter, type Deed } from '../data/stories';

/** How many parts you have seen, and the day you saw the last one. */
export interface Progress { seen: number; day: string }
export const STORY_BEANS = 15;

/** What a talk, a coffee or a duel does to someone's story today. */
export function nextPart(id: string, at: Progress | undefined, deed: Deed, today: string): { part: Chapter; progress: Progress; last: boolean } | null {
  const parts = STORIES[id]?.parts;
  const seen = at?.seen ?? 0;
  if (!parts || at?.day === today || parts[seen]?.need !== deed) return null;
  return { part: parts[seen], progress: { seen: seen + 1, day: today }, last: seen + 1 === parts.length };
}

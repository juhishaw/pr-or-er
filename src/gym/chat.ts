import { STRANGER_PERSONA, PERSONAS, TOPICS, type Tone } from '../data/people';
import { COMEBACKS, pick } from '../data/captions';

/**
 * Conversations with people in the gym.
 *
 * Common topics get an instant built-in reply. Anything else goes to a local Ollama model when the
 * game runs on your own computer. Nothing typed ever leaves the machine, and a deployed copy never
 * looks for Ollama at all.
 */
export interface Speaker { id: string; name: string; friend: boolean }
export interface Line { me: boolean; text: string }

const personaOf = (id: string) => PERSONAS[id] ?? STRANGER_PERSONA;
const topicOf = (words: string) => TOPICS.find((t) => t.when.test(words));
export const toneOf = (words: string): Tone => topicOf(words)?.tone ?? null;

/** A reply that fits the topic, or null when nothing fits. */
export function builtIn(who: Speaker, words: string): string | null {
  const topic = topicOf(words);
  return topic ? pick(topic.lines(personaOf(who.id), who.name)) : null;
}
/** Nothing fits, so at least pick up on what was said. */
export function shrug(words: string): string {
  if (words.includes('?')) return pick(['Good question. Next set ke baad batata hoon', 'Google se poochh, main lift kar raha hoon', 'Shalu ji ko sab pata hai']);
  const word = words.match(/[\p{L}\p{M}]{4,}/gu)?.sort((a, b) => b.length - a.length)[0];
  return word ? pick([`"${word}"? Aur batao`, `"${word}" pe toh poora podcast banega`, `Achha, "${word}". Phir kya hua?`]) : pick(['Haan haan, sahi hai', 'Phir se bolo?', 'Hmm. Deep.']);
}

/** Models ramble. Keep whole sentences while they fit in a speech bubble. */
export function trimReply(raw: string, max = 110): string {
  const line = raw.trim().split('\n')[0].replace(/^["']|["']$/g, '').replace(/[\p{C}<>*]/gu, '').trim();
  const sentences = line.match(/[^.!?]+[.!?]*/g) ?? [];
  let out = '';
  for (const s of sentences) { if ((out + s).length > max) break; out += s; }
  return (out || `${line.slice(0, max).replace(/\s+\S*$/, '')}...`).trim();
}

const PREFERRED = ['qwen2.5:3b', 'llama3.2'];
const isLocal = () => typeof location !== 'undefined' && /^(localhost|127\.0\.0\.1|.+\.localhost)$/.test(location.hostname);

let model: string | null = null;
let loading: Promise<void> | null = null;
/** Load the model when a chat opens. The first load can take half a minute, so replies never wait for it. */
export function warmUp() {
  if (!isLocal() || loading) return;
  loading = (async () => {
    const list = await fetch('/ollama/api/tags', { signal: AbortSignal.timeout(3000) }).then((r) => r.json());
    const names: string[] = list.models.map((m: { name: string }) => m.name);
    const wanted = import.meta.env.VITE_OLLAMA_MODEL ? [import.meta.env.VITE_OLLAMA_MODEL] : PREFERRED;
    const found = wanted.map((w) => names.find((n) => n.startsWith(w))).find(Boolean);
    if (!found) return;
    const r = await post(found, [], AbortSignal.timeout(120_000));
    if (r.ok) model = found;
  })().catch(() => { /* No Ollama here. The built-in replies are enough. */ });
}
const post = (name: string, messages: { role: string; content: string }[], signal: AbortSignal) =>
  fetch('/ollama/api/chat', {
    method: 'POST', signal, headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ model: name, stream: false, keep_alive: '5m', options: { num_predict: 36, temperature: 0.7, num_ctx: 1024 }, messages }),
  });

const brief = (who: Speaker, mood: number) => `You are ${who.name}, at a gym with a coffee bar in India. ${personaOf(who.id).about} Your best deadlift is ${personaOf(who.id).max} kg.
${mood < 0 ? 'You are a bit annoyed with the person talking to you.' : mood > 0 ? 'You like the person talking to you.' : ''}
Answer what they just said, in character. One short sentence in simple, natural English, at most 14 words, even if they write Hindi. You may use one of these words: yaar, bhai, arre. Be friendly, funny and a little teasing. If asked a real question, give a sensible answer. No emoji, no quotes. Never insult religion, caste, gender, looks or family.`;
const EXAMPLES: Line[] = [
  { me: true, text: 'do you like mornings?' }, { me: false, text: 'Arre, my alarm lifts more than I do before 9.' },
  { me: true, text: 'I think it will rain today' }, { me: false, text: 'Good, now I have an excuse to skip cardio, yaar.' },
];

/** `before` is the conversation so far. Friends are real people, so no AI speaks for them. */
export async function reply(who: Speaker, words: string, mood: number, before: Line[], tone: Tone = toneOf(words)): Promise<string> {
  // A roast deserves a roast back.
  const quick = tone === 'rude' ? pick(COMEBACKS) : builtIn(who, words);
  const short = words.split(/\s+/).length <= 5;
  if (who.friend || !model || tone === 'rude' || (quick && short)) return quick ?? shrug(words);
  try {
    const messages = [{ role: 'system', content: brief(who, mood) },
      ...[...EXAMPLES, ...before.slice(-6), { me: true, text: words }].map((l) => ({ role: l.me ? 'user' : 'assistant', content: l.text }))];
    const data = await post(model, messages, AbortSignal.timeout(12_000)).then((r) => r.json());
    const text = trimReply(data.message.content);
    // Small models sometimes drift into another script, and then stop making sense.
    return text && !/[^\p{Script=Latin}\p{Script=Common}\p{Script=Inherited}]/u.test(text) ? text : quick ?? shrug(words);
  } catch { return quick ?? shrug(words); }
}

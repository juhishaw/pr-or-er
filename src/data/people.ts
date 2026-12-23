import { COMEBACKS } from './captions';

/** Who everyone is. `about` briefs the local AI model, the other fields feed the built-in replies. */
export interface Persona { max: number; about: string; loves: string; drink: string }
export const PERSONAS: Record<string, Persona> = {
  botbunty: { max: 110, about: 'You are loud and overconfident and always skip leg day.', loves: 'chest day', drink: 'cold coffee' },
  botpinky: { max: 130, about: 'You are strong, dry and competitive, and count everybody\'s reps.', loves: 'counting your reps', drink: 'espresso' },
  botdeepak: { max: 90, about: 'You only drink decaf, worry a lot and are very sweet.', loves: 'eight hours of sleep', drink: 'decaf, please' },
  botmeera: { max: 120, about: 'You are calm and wise and know everything about form.', loves: 'perfect form', drink: 'filter coffee' },
  botsana: { max: 140, about: 'You are cheerful, love gossip and are secretly the strongest of your friends.', loves: 'gym gossip', drink: 'mango shake' },
  botrik: { max: 80, about: 'You only do cardio, are always slightly out of breath and distrust barbells.', loves: 'the treadmill', drink: 'watermelon juice' },
  botdivya: { max: 150, about: 'You are always late for a work deadline and lift between two meetings.', loves: 'cancelled meetings', drink: 'double espresso' },
  botpappu: { max: 190, about: 'You are a gentle giant and old-school wrestler who talks about milk and ghee.', loves: 'ghee', drink: 'badam milk' },
  botkiran: { max: 60, about: 'You are the barista. You are proud of your filter coffee and tease people about their orders.', loves: 'a good crema', drink: 'my own filter coffee' },
  botshalu: { max: 70, about: 'You run the front desk. You are kind, strict about fees and know everyone\'s secrets.', loves: 'people who pay on time', drink: 'ginger tea' },
};
export const STRANGER_PERSONA: Persona = { max: 100, about: '', loves: 'lifting', drink: 'coffee' };

export type Tone = 'nice' | 'rude' | null;
interface Topic { when: RegExp; tone?: Tone; lines(p: Persona, name: string): string[] }

/** Built-in replies. The first match wins, so greetings come last: "hi, coffee?" is about coffee. */
export const TOPICS: Topic[] = [
  { when: /\b(sorry|maaf|my bad)\b/i, tone: 'nice', lines: () => ['Chalo maaf kiya', 'Theek hai, but coffee banti hai', 'Koi na, dil pe nahi liya'] },
  { when: /\b(thanks?|thank you|shukriya|dhanyavaad|thx)\b/i, tone: 'nice', lines: () => ['Arre, dosti mein no thank you', 'Bas, ek coffee pila dena', 'Anytime!'] },
  { when: /\b(loser|weak|kamzor|noob|pathetic|useless|bekaar|bakwaas|ghatiya|stupid|idiot|pagal|gadha|ullu|joker|fake|natthu|darpok|shut up|chup|ego lift\w*|(bad|terrible|worst|kharab|gandi) form|you suck|tujhse na ho|can'?t lift|nahi uthega)\b/i, tone: 'rude', lines: () => COMEBACKS },
  { when: /\b(strong|awesome|great|amazing|best|mast|badhiya|zabardast|legend|respect|proud|nice (lift|form)|good (job|lift)|well done|shabash|love you|beast)\b/i, tone: 'nice', lines: () => ['Bas bhai, rulaoge kya?', 'Itni tareef? Kya chahiye?', 'Tum bhi kam nahi ho'] },
  { when: /\b(name|naam|who are you|kaun ho)\b/i, lines: (p, n) => [`${n}. Naam toh suna hoga`, `Main ${n}. Fan of ${p.loves}`] },
  { when: /\b(how much|max|pr|kitna|personal best|1rm)\b/i, lines: (p) => [`${p.max} kg. Haan, sach mein`, `PR hai ${p.max} kg. Tumhara?`] },
  { when: /\b(coffee|chai|tea|juice|shake|drink|espresso|peena|pilao\w*)\b/i, lines: (p) => [`Mera order: ${p.drink}`, 'Tu pila raha hai toh haan', 'Pehle set, phir coffee'] },
  { when: /\b(tired|thak|thaka|thaki|sleepy|neend|sore|dard|pain|hurt|chot)\b/i, lines: () => ['Dard hai toh rest kar, seriously', 'Ice bath hai na, spa mein', 'Neend bhi gains hai, dost'] },
  { when: /\b(sad|udaas|bad day|stress\w*|boss|office|work|job|meeting|kaam)\b/i, lines: () => ['Bar pe gussa nikaal, insaan pe nahi', 'Office baad mein. Pehle ek set', 'Yahan boss sirf gravity hai'] },
  { when: /\b(form|tips?|technique|how (do|to)|kaise (karu|uthau|uthaun)|teach|sikha\w*|deadlift)\b/i, lines: () => ['Back seedhi, bar paas, stripes mein chhod', 'Pehle halka, phir heavy. Ego baad mein', 'Saans lo, core tight, phir uthao'] },
  { when: /\b(leg|legs|squat|chest|bench|back|biceps?|exercise|workout)\b/i, lines: (p) => [`Main toh ${p.loves} ka fan hoon`, 'Back ke liye rows aur deadlift', 'Leg day skip mat karna'] },
  { when: /\b(diet|protein|khana|eat|food|paneer|egg|eggs|anda|biryani)\b/i, lines: () => ['Biryani bhi protein hai, trust me', 'Paneer, anda, dal. Simple', 'Cheat day roz nahi hota, bhai'] },
  { when: /\b(joke|funny|hasao)\b/i, lines: () => ['Meri diet kal se hai. Yehi joke hai', 'Joke? Mera cardio dekh lo'] },
  { when: /\b(bye|alvida|chalta|chalti|see you|good ?night)\b/i, lines: () => ['Chal, kal same time', 'Bye! Protein yaad se'] },
  { when: /\b(how are you|kaise ho|kaisa|kaisi|kya haal|what'?s up|sup|wassup)\b/i, lines: (p) => ['Mast! Bas legs jawab de gaye', `Badhiya. ${p.drink} mil jaye toh aur badhiya`] },
  { when: /\b(hi|hii+|hello|hey|namaste|yo|oye|good (morning|evening))\b/i, lines: (_, n) => ['Aur bhai, kya scene?', `Hey! ${n} reporting`, 'Namaste! Warm up kiya?'] },
];

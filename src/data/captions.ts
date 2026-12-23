/** All the jokes live here. Edit freely. */
export const CAPTIONS = [
  'Therapy is expensive, deadlift is free',
  'One more set, bas',
  'Mummy ne protein bheja hai',
  'Rona baad mein, pehle lockout',
  'Coffee andar, plates upar',
  'Log kya kahenge? "Form dekho"',
  'Chai wale bhi respect karenge',
  'Kamar seedhi, irada pakka',
  'Leg day ka bahana nahi chalega',
  'EMI bhaari hai, ye toh sirf plates hain',
];
export const PERFECT_LINES = ['Makkhan!', 'Ekdum clean!', 'Bhai, poster banwa lo!', 'Butter smooth!'];
export const GOOD_LINES = ['Ho gaya!', 'Uth gaya!', 'Solid!', 'Shabash!'];
export const CRASH_LINES = [
  'Ambulance ya americano?',
  'Zameen se pyaar ho gaya',
  'Ego lift detected',
  'Plates ne resign kar diya',
  'Doctor saab, ek aur attempt?',
  'Gravity 1, aap 0',
];
export const CHAT_LINES = [
  'Bhai form!',
  'Chalo chalo chalo!',
  'Ek coffee mere tab pe',
  'Light weight baby!',
  'Aaram se, insurance nahi hai',
  'Mera number kab aayega?',
];
export const STICKERS = [
  { emoji: '😏', text: 'Bas itna hi?' },
  { emoji: '🥛', text: 'Mummy ka protein kha ke aana' },
  { emoji: '🚑', text: 'Ambulance bula dun?' },
  { emoji: '🛵', text: 'Tujhse zyada toh Swiggy wala uthata hai' },
  { emoji: '🪶', text: 'Ye toh warm-up tha' },
  { emoji: '☕', text: 'Haarega toh coffee tera' },
];
export const pick = <T>(list: readonly T[], roll = Math.random()): T =>
  list[Math.floor(roll * list.length) % list.length];

/** What the crowd shouts between and after lifts. */
export const PRAISE = ['Sher hai apna!', 'Kya uthaya hai!', 'Light weight, baby!', 'Iska poster lagao!', 'Coffee meri taraf se!', 'Form dekho form!'];
export const TRASH = ['Bas itna hi?', 'Warm-up tha kya?', 'Nani isse zyada uthati hai', 'Bhai, bar khaali hai kya?', 'Reel ke liye aaya hai', 'Plates sharma gayi'];

/** What people say while hanging around, by room. */
export const GOSSIP = {
  floor: ['Spot dega?', 'Aaj chest hai', 'Mirror mera hai', 'Kitne set bache?'],
  bar: ['Ek double shot', 'Mera number kab aayega?', 'Juice mein protein daal do', 'Bas do minute'],
  locker: ['Mera towel kahan hai?', 'Leg day kal pakka', 'Locker 7 mera hai', 'Selfie light achhi hai'],
  spa: ['Aaaah', 'Thanda paani, garam dimaag', 'Recovery bhi workout hai', 'Bas yahin rehna hai'],
  desk: ['Fees kal de dunga', 'New Year offer hai?', 'Sir, AC chala do'],
} as const;

/** Things people only say at this time of day. */
export const HOURS = {
  morning: ['Chai pehle, warm up baad mein', 'Alarm ne jeet liya aaj', 'Itni subah? Respect', 'Aankh khuli nahi, bar uth gaya'],
  day: ['Lunch break mein ek set', 'Office mein bola dentist hai'],
  evening: ['Platform ke liye line lagi hai', 'Aaj toh mela laga hai', 'Koi bench khaali karo yaar', 'Traffic se aaya, warm up done'],
  night: ['Sab so rahe hain, hum utha rahe hain', 'Raat ka pump alag hai', 'Bas last set. Promise', 'Shanti. Sirf iron ki awaaz'],
} as const;

/** Answers when you trash talk somebody. */
export const COMEBACKS = ['Pehle bar toh uthao', 'Bol le, bol le', 'Itna confidence? Wah', 'Yeh baat platform pe bolna', 'Savage! Note kar liya', 'Haan haan, dekh lenge', 'Teri form ne kuch aur bola'];

/** What people say when you walk up, by how they feel about you. */
export const HELLO = {
  good: ['Mera favourite aa gaya!', 'Bolo bhai, kya chahiye?', 'Aao aao!'],
  neutral: ['Haan, bolo?', 'Kya scene hai?', 'Set ke beech mein mat aana'],
  bad: ['Phir se tum?', 'Kya hai ab?', 'Mood mat kharab kar'],
};
export const CALLOUT = ['Bahut bol liya. Platform pe aa!', 'Zubaan nahi, bar utha!', 'Aaj hisaab hoga. Abhi!'];

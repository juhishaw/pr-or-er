export interface Achievement {
  id: string;
  name: string;
  emoji: string;
  how: string;
  /** Some badges come with a free power-up. */
  gift?: 'espresso' | 'chalk' | 'socks';
}

export const ACHIEVEMENTS: Achievement[] = [
  { id: 'first100', name: 'First 100', emoji: '💯', how: 'Lock out 100 kg', gift: 'espresso' },
  { id: 'club150', name: '150 Club', emoji: '🏋️', how: 'Lock out 150 kg', gift: 'socks' },
  { id: 'club200', name: 'Double Century', emoji: '🐘', how: 'Lock out 200 kg', gift: 'socks' },
  { id: 'perfect5', name: 'Makkhan Lifter', emoji: '🧈', how: '5 perfect lockouts in one run', gift: 'chalk' },
  { id: 'shame60', name: 'Crashed at 60', emoji: '🫣', how: 'Crash at 60 kg. It happens. Mostly to you.' },
  { id: 'nightowl', name: 'Night Owl Lifter', emoji: '🦉', how: 'Finish a run between midnight and 4 am' },
  { id: 'comeback', name: 'Comeback Kid', emoji: '🔥', how: 'Set a new PR right after crashing at your first weight', gift: 'chalk' },
  { id: 'flag1', name: 'Zameen Apni', emoji: '🚩', how: 'Plant your first flag' },
  { id: 'flag3', name: 'Gym Owner Vibes', emoji: '🗝️', how: 'Plant flags on the Focus, Speed and Heavy platforms', gift: 'socks' },
  { id: 'streak3', name: 'Regular Customer', emoji: '📅', how: '3 day daily streak', gift: 'espresso' },
  { id: 'streak7', name: 'Subah Ki Coffee', emoji: '☕', how: '7 day daily streak', gift: 'socks' },
  { id: 'rival1', name: 'Coffee Tera', emoji: '🤝', how: 'Win a friend challenge' },
  { id: 'dry', name: 'Black, No Sugar', emoji: '🖤', how: 'Reach 120 kg without a sip', gift: 'chalk' },
];
export const getAchievement = (id: string) => ACHIEVEMENTS.find((a) => a.id === id);

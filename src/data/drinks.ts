/** The menu at the coffee and juice bar. */
export interface Drink { id: string; name: string; from: 'coffee' | 'juice'; colour: string; glass?: boolean }
export const DRINKS: Drink[] = [
  { id: 'filter', name: 'Filter coffee', from: 'coffee', colour: '#7a4a28' },
  { id: 'espresso', name: 'Espresso', from: 'coffee', colour: '#3b2114' },
  { id: 'cappuccino', name: 'Cappuccino', from: 'coffee', colour: '#d9b48a' },
  { id: 'cold', name: 'Cold coffee', from: 'coffee', colour: '#a8764a', glass: true },
  { id: 'mosambi', name: 'Mosambi juice', from: 'juice', colour: '#f2c230', glass: true },
  { id: 'watermelon', name: 'Watermelon juice', from: 'juice', colour: '#ef4f5f', glass: true },
  { id: 'mango', name: 'Mango shake', from: 'juice', colour: '#f79a2e', glass: true },
  { id: 'lassi', name: 'Protein lassi', from: 'juice', colour: '#f4ead8', glass: true },
];

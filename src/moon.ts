/** Days from one new moon to the next. */
const MONTH = 29.530588853;
const A_NEW_MOON = Date.UTC(2000, 0, 6, 18, 14);

/** How far the moon is through its month: 0 is new, 0.5 is full. */
export function phaseAt(date = new Date()): number {
  const days = (date.getTime() - A_NEW_MOON) / 86_400_000;
  return (((days / MONTH) % 1) + 1) % 1;
}

const NAMES = ['New moon', 'Waxing crescent', 'First quarter', 'Waxing moon', 'Full moon', 'Waning moon', 'Last quarter', 'Waning crescent'];
export const nameOf = (phase: number) => NAMES[Math.round(phase * 8) % 8];

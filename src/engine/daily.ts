import { HEALTH } from './brawl'
import { dayNumber } from './purse'
import { rng } from './rng'
import type { BillId } from './types'

/** How a day's monsters differ from the usual ones. Every number multiplies the normal value. */
export interface Mods { secs: number; health: number; size: number; hop: number; worth: number; fade?: boolean; powers: number }
export const PLAIN: Mods = { secs: 1, health: 1, size: 1, hop: 1, worth: 1, powers: 1 }
export const TWISTS: { name: string; what: string; mods: Mods }[] = [
  { name: 'Rush hour', what: 'Everyone is late. They run fast, but give up sooner.', mods: { ...PLAIN, secs: 0.7, health: 0.7, worth: 1.5 } },
  { name: 'Double portions', what: 'Huge monsters that take a lot of convincing.', mods: { ...PLAIN, size: 1.45, health: 1.5, secs: 1.15 } },
  { name: 'Small change', what: 'Tiny and tricky to hit. Every hit is worth double.', mods: { ...PLAIN, size: 0.65, health: 0.7, worth: 2 } },
  { name: 'Festival of powers', what: 'Three of every power. Go wild.', mods: { ...PLAIN, health: 1.8, powers: 3 } },
  { name: 'Power cut', what: 'They fade in and out of the dark. Watch the health bar.', mods: { ...PLAIN, fade: true, health: 0.9, worth: 1.5 } },
  { name: 'Spring in the step', what: 'Everybody bounces. Good luck aiming.', mods: { ...PLAIN, hop: 4, worth: 1.5 } },
]
export const ROUNDS = 5

/** The same fight for everyone on the same day. The twist never repeats two days running. */
export function dailyFight(day: string) {
  const n = dayNumber(day)
  const dice = rng(n * 7919)
  const everyone = Object.keys(HEALTH) as BillId[]
  // two take the night off, a different pair each day, so no two days in a row look alike
  const off = [n % everyone.length, (n + 3) % everyone.length]
  const all = dice.shuffle(everyone.filter((_, i) => !off.includes(i)))
  // the big one always comes last
  return { twist: TWISTS[((n % TWISTS.length) + TWISTS.length) % TWISTS.length], monsters: [...all.filter((m) => m !== 'emi'), ...all.filter((m) => m === 'emi')] }
}

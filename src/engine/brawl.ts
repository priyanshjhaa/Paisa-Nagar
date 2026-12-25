import type { Allocation, BillId, Town } from './types'

/**
 * The night fight. It is scored in laddoos and stars, never in rupees:
 * a beaten monster still takes exactly the bill, so nothing here may touch a balance.
 */
export const HEALTH: Record<BillId, number> = { rent: 10, delivery: 8, groceries: 10, power: 9, other: 10, wedding: 12, emi: 20 }

export type Power = 'wall' | 'sip' | 'stocks'
/** Buildings lend a hand: once if there is money in them, twice if you sent more this month. */
export const charges = (town: Town, sent: Allocation): Record<Power, number> => {
  const n = (p: Power) => (sent[p] > 0 ? 2 : town[p] > 0 ? 1 : 0)
  return { wall: n('wall'), sip: n('sip'), stocks: n('stocks') }
}

export interface Tally { laddoos: number; streak: number; best: number; beaten: number; met: number }
export const newTally = (): Tally => ({ laddoos: 0, streak: 0, best: 0, beaten: 0, met: 0 })
/** Every fourth hit in a row makes the next ones worth more, up to five times. */
export const times = (streak: number) => Math.min(5, 1 + Math.floor(streak / 4))
export function landed(t: Tally, damage: number, worth = 1) {
  t.streak++
  t.best = Math.max(t.best, t.streak)
  t.laddoos += Math.ceil(damage * times(t.streak) * worth)
}
export const missed = (t: Tally) => { t.streak = 0 }
export const knockout = (t: Tally) => { t.beaten++; t.laddoos += 25 }
/** Three stars for all of them, two for most, one for any. */
export const stars = (t: Tally) => (!t.beaten ? 0 : t.beaten >= t.met ? 3 : t.beaten * 2 >= t.met ? 2 : 1)

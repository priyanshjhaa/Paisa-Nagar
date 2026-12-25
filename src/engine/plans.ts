import { expectedBills } from './month'
import type { Allocation, Month, Town } from './types'

export type PlanId = 'safe' | 'steady' | 'bold'
/** Ready-made ways to play the practice month. Shares of the money left after bills; made up for the game, not advice. */
export const PLANS: { id: PlanId; name: string; what: string; split: Allocation }[] = [
  { id: 'safe', name: 'Safe', what: 'Thick Wall first', split: { wall: 0.7, sip: 0.2, stocks: 0, prepay: 0.1 } },
  { id: 'steady', name: 'Steady', what: 'A bit of everything', split: { wall: 0.35, sip: 0.3, stocks: 0.1, prepay: 0.25 } },
  { id: 'bold', name: 'Bold', what: 'Invest most of it', split: { wall: 0.1, sip: 0.5, stocks: 0.4, prepay: 0 } },
]

/** Turns a plan into amounts, in whole citizens, keeping the known bills and a little extra at the Chowk. */
export function planAmounts(id: PlanId, cash: number, town: Town, month: Month, unit: number): Allocation {
  const { split } = PLANS.find((p) => p.id === id)!
  const spare = Math.max(0, cash - expectedBills(month) * 1.15)
  const part = (n: number) => Math.floor((spare * n) / unit) * unit
  return { wall: part(split.wall), sip: part(split.sip), stocks: part(split.stocks), prepay: Math.min(part(split.prepay), town.loan) }
}

import type { Closed } from './books'

/**
 * Badges reward what you control. Nothing here looks at returns, so a lucky month never earns one.
 * They are worked out from the played months. A bad month never takes one away; undoing a month can.
 */
export type BadgeId = 'mayor' | 'sip' | 'wall' | 'card' | 'saver' | 'loan' | 'books'
export interface Badge {
  id: BadgeId
  name: string
  /** 0 = not yet, then 1, 2, 3 */
  level: number
  /** What the current or next level asks for. */
  goal: string
  progress: string
}

/** Longest run of months in a row that pass. */
const streak = (h: Closed[], ok: (c: Closed) => boolean) => {
  let best = 0
  let run = 0
  for (const c of h) { run = ok(c) ? run + 1 : 0; best = Math.max(best, run) }
  return best
}
const months = (n: number) => `${n} month${n === 1 ? '' : 's'}`
export const cover = (c: Closed) => {
  const bills = c.bills.filter((b) => b.expected).reduce((n, b) => n + b.amount, 0)
  return bills > 0 ? c.closing.wall / bills : 0
}
export const kept = (c: Closed) => (c.salary > 0 ? (c.salary - c.spending - c.loanInterest) / c.salary : 0)

export function badges(h: Closed[]): Badge[] {
  const make = (id: BadgeId, name: string, have: number, steps: [number, number, number], goal: (n: number) => string): Badge => {
    const level = steps.filter((s) => have >= s).length
    const next = steps[Math.min(level, 2)]
    return { id, name, level, goal: goal(next), progress: level === 3 ? 'Highest level' : `${have} of ${months(next)}` }
  }
  const covered = Math.floor(Math.max(0, ...h.map(cover)) * 10) / 10
  return [
    make('mayor', 'Regular Mayor', h.length, [1, 6, 12], (n) => `Play ${months(n)}`),
    make('sip', "SIP Aunty's Favourite", streak(h, (c) => c.allocation.sip > 0), [3, 6, 12], (n) => `Send money to SIP Niwas ${n} months in a row`),
    make('wall', 'The Inspector Smiled', covered, [1, 3, 6], (n) => `Hold ${months(n)} of bills in the Wall`),
    make('card', 'Card Vampire Starved', streak(h, (c) => c.closing.card === 0), [3, 6, 12], (n) => `End ${n} months in a row with nothing on the card`),
    make('saver', 'Tight Purse Strings', streak(h, (c) => kept(c) >= 0.2), [3, 6, 12], (n) => `Keep a fifth of your income ${n} months in a row`),
    make('loan', 'EMI-zilla Botherer', h.filter((c) => c.allocation.prepay > 0).length, [1, 3, 6], (n) => n === 1 ? 'Fire the Cannon at your loan' : `Fire the Cannon in ${n} different months`),
    make('books', 'Nothing Escapes the Clerk', streak(h, (c) => Math.abs(c.unexplained) <= c.salary * 0.01), [1, 3, 6], (n) => `Explain all but 1% of your income ${n === 1 ? 'for a month' : `${n} months in a row`}`),
  ]
}

/** Badges that reached a new level between two histories. */
export function newBadges(before: Closed[], after: Closed[]) {
  const old = badges(before)
  return badges(after).filter((b, i) => b.level > old[i].level)
}
export const LEVELS = ['Not yet', 'Bronze', 'Silver', 'Gold']

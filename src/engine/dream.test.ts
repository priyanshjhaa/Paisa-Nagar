import { describe, expect, it } from 'vitest'
import { CARD_LIMIT, drawYear, DreamRun, judge, simulate, type Choices, type PlanId, type Setup } from './dream'
import { rng } from './rng'
import { sampleMonth as m, sampleTown as t } from './sample'

const SEEDS = Array.from({ length: 400 }, (_, i) => i * 7919 + 1)
const plans: PlanId[] = ['wall', 'sip', 'stocks', 'prepay']
const setups: Setup[] = plans.flatMap((plan) => [true, false].map((insured) => ({ plan, insured })))
/** Picks options at random, but repeatably. */
function randomPlay(seed: number, setup: Setup) {
  const r = rng(seed + 99)
  const run = new DreamRun(t, m, setup, drawYear(seed))
  while (!run.over) {
    const { event } = run.nextMonth()
    if (event) run.choose(event.options[Math.floor(r.next() * event.options.length)].id)
  }
  return run
}

describe('the year', () => {
  it('is identical for the same seed', () => expect(drawYear(42)).toEqual(drawYear(42)))
  it('always has 6 different events, at least one of them an emergency', () => {
    for (const s of SEEDS) {
      const e = Object.values(drawYear(s).events)
      expect(new Set(e).size).toBe(6)
      expect(e.includes('layoff') || e.includes('hospital')).toBe(true)
    }
  })
})

describe('playing it', () => {
  it('accounts for every rupee, never goes negative, and ends properly', () => {
    for (const s of SEEDS) for (const setup of setups) {
      const run = randomPlay(s, setup)
      const v = judge(run)
      expect(v.opening + v.ledger.reduce((a, l) => a + l.amount, 0)).toBe(v.closing)
      for (const n of Object.values(run.town)) { expect(n).toBeGreaterThanOrEqual(0); expect(Number.isInteger(n)).toBe(true) }
      if (run.fellAt === null) { expect(run.index).toBe(11); expect(run.town.card).toBeLessThanOrEqual(CARD_LIMIT) }
      else expect(run.town.card).toBeGreaterThan(CARD_LIMIT)
    }
  })
  it('replays to exactly the same result', () => {
    for (const s of SEEDS.slice(0, 80)) {
      const run = randomPlay(s, setups[s % 8])
      expect(simulate(t, m, run.setup, run.year, run.choices).town).toEqual(run.town)
    }
  })
  it('makes you answer events before moving on', () => {
    const run = new DreamRun(t, m, setups[0], drawYear(5))
    while (!run.nextMonth().event);
    expect(() => run.nextMonth()).toThrow()
    expect(() => run.choose('nonsense')).toThrow()
  })
  it('never touches the real town', () => {
    const before = { ...t }
    randomPlay(3, setups[2])
    expect(t).toEqual(before)
  })
})

describe('single events', () => {
  /** A year with one event in March and flat markets. */
  const only = (event: keyof Choices, choice: string, setup: Setup = { plan: 'wall', insured: false }) =>
    simulate(t, m, setup, { seed: 0, sip: Array(12).fill(0), stocks: Array(12).fill(0), events: { 2: event }, cousinWins: false }, { [event]: choice })
  it('health cover turns ₹2,40,000 into ₹12,000', () => {
    expect(only('hospital', 'private').flows.events).toBe(240000)
    expect(only('hospital', 'cover', { plan: 'wall', insured: true }).flows).toMatchObject({ events: 12000, premiums: 14400 })
  })
  it('layoff costs the months it says', () => {
    expect(only('layoff', 'hold').flows.salary).toBe(84000 * 8)
    expect(only('layoff', 'quick').flows.salary).toBe(84000 * 3 + 71400 * 8)
  })
  it('a losing tip loses exactly the stake', () => expect(only('cousin', 'big').flows.cousin).toBe(-50000))
  it('higher rent costs what the card says', () =>
    expect(only('rent', 'stay').flows.bills - only('rent', 'move').flows.bills).toBe(4000 * 9))
  it('blames missing health cover when that was the biggest cost', () =>
    expect(judge(only('hospital', 'private')).lessons[0].title).toBe('No health cover'))
})

it('is winnable but not free', () => {
  const rate = (setup: Setup) => SEEDS.filter((s) => randomPlay(s, setup).fellAt !== null).length / SEEDS.length
  const careful = rate({ plan: 'wall', insured: true })
  const reckless = rate({ plan: 'stocks', insured: false })
  console.log('fall rate, random choices:', setups.map((s) => `${s.plan}/${s.insured ? 'cover' : 'none'} ${(rate(s) * 100).toFixed(0)}%`).join(', '))
  expect(careful).toBeLessThan(reckless)
  expect(reckless).toBeGreaterThan(0.05)
})

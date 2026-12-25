import { describe, expect, it } from 'vitest'
import { fromBackup, toBackup } from './store'
import { spoken } from './format'
import { addMonths, GUESSES, monthly, NOTHING, range, startFromSample, todayMoney, travel, usualHabits, type Guesses, type Start, type WhatIf } from './future'
import { loanSchedule, netWorth } from './month'
import { rng } from './rng'
import { sampleMonth, sampleTown } from './sample'

const zero: Guesses = { raise: 0, inflation: 0, sip: 0, stocks: 0, epf: 0, vault: 0, cash: 0 }
const empty = { chowk: 0, wall: 0, sip: 0, stocks: 0, epf: 0, vault: 0, loan: 0, card: 0 }
const plain: Start = { town: empty, loans: [], salary: 50000, epfContribution: 0, bills: 20000, eatingOut: 4000, habits: { sip: 10000, stocks: 0, wall: 0, prepay: 0 }, month: '2026-12' }
const sample = startFromSample(sampleTown, sampleMonth)

describe('against known formulas', () => {
  it('SIP matches the future value of an annuity', () => {
    const i = monthly(0.12)
    const expected = 10000 * (((1 + i) ** 240 - 1) / i) // paid at the end of each month
    const got = travel(plain, { ...zero, sip: 0.12 }).points[240].sip
    expect(Math.abs(got - expected)).toBeLessThan(150) // whole-rupee rounding over 240 months
  })
  it('a lump sum at 10% grows by exactly 10% a year', () =>
    expect(travel({ ...plain, town: { ...empty, vault: 100000 } }, { ...zero, vault: 0.1 }).points[12].vault).toBeCloseTo(110000, -1))
  it('loan ends when the loan schedule says so', () => {
    const p = travel(sample, GUESSES)
    expect(p.loanFree).toBe(loanSchedule(sampleTown.loan, sampleMonth.loanAnnualRate, 12000).months)
    expect(p.points[p.loanFree!].loan).toBe(0)
    expect(p.points[p.loanFree! - 1].loan).toBeGreaterThan(0)
  })
  it('a yearly raise in the SIP compounds', () => {
    const p = travel({ ...plain, salary: 500000 }, zero, { ...NOTHING, stepUp: 0.1 })
    expect(p.points[36].sip).toBe(12 * (10000 + 11000 + 12100))
  })
  it('today money undoes inflation', () => expect(todayMoney(Math.round(1000000 * 1.05 ** 10), 120, GUESSES)).toBeCloseTo(1000000, -1))
})

it('accounts for every rupee on random lives', () => {
  const r = rng(11)
  for (let n = 0; n < 400; n++) {
    const pick = (max: number) => Math.floor(r.next() * max)
    const town = { chowk: pick(2e5), wall: pick(5e5), sip: pick(1e6), stocks: pick(5e5), epf: pick(1e6), vault: pick(3e5), loan: 0, card: pick(8e4) }
    const loans = [0, 1].map((i) => ({ id: `${i}`, name: 'x', balance: pick(2e6), rate: r.next() * 0.2, emi: pick(30000) }))
    town.loan = loans[0].balance + loans[1].balance
    const s: Start = { town, loans, salary: pick(2e5), epfContribution: pick(2e4), bills: pick(1.2e5), eatingOut: 0, month: '2026-12', habits: { sip: pick(30000), stocks: pick(10000), wall: pick(10000), prepay: pick(10000) } }
    s.eatingOut = pick(s.bills)
    const w: WhatIf = { extraSip: pick(10000), stepUp: r.next() * 0.2, extraLoan: pick(10000), joblessMonths: pick(13), joblessYear: 1 + pick(10), eatLess: r.next() > 0.5, rollEmi: r.next() > 0.5 }
    const p = travel(s, GUESSES, w)
    const { income, epf, bills, interest, growth } = p.totals
    expect(netWorth(town) + income + epf - bills - interest + growth).toBe(netWorth(p.points[360]))
    for (const x of p.points) for (const v of Object.values(x)) if (!(v >= 0 && Number.isInteger(v))) throw new Error(`bad balance ${v}`)
  }
})

describe('what-ifs', () => {
  const end = (w: Partial<WhatIf>, s = sample) => netWorth(travel(s, GUESSES, { ...NOTHING, ...w }).points[240])
  const base = end({})
  it('changing nothing changes nothing', () => expect(travel(sample, GUESSES, { ...NOTHING })).toEqual(travel(sample, GUESSES)))
  it('good habits help and losing a job hurts', () => {
    expect(end({ extraSip: 5000 })).toBeGreaterThan(base)
    expect(end({ eatLess: true })).toBeGreaterThan(base)
    expect(end({ rollEmi: true })).toBeGreaterThan(base)
    expect(end({ extraLoan: 3000 })).toBeGreaterThan(base)
    expect(end({ joblessMonths: 6 })).toBeLessThan(base)
  })
  it('job loss stops exactly the months it says, and pauses the plan', () => {
    const p = travel({ ...plain, town: { ...empty, wall: 500000 } }, zero, { ...NOTHING, joblessMonths: 6, joblessYear: 2 })
    expect(p.totals.income).toBe(50000 * 354)
    expect(p.points[18].sip).toBe(p.points[12].sip)
    expect(p.onCard).toBeNull()
    expect(p.soldAt).toBeNull()
    expect(travel({ ...plain, town: { ...empty, sip: 90000 } }, zero, { ...NOTHING, joblessMonths: 6, joblessYear: 1 }).soldAt).toBe(1)
  })
  it('admits when the plan is unaffordable or the card is needed', () => {
    expect(travel(plain, zero, { ...NOTHING, extraSip: 90000 }).shortMonths).toBe(360)
    expect(travel({ ...plain, salary: 10000 }, zero).onCard).toBe(1)
  })
  it('says a loan never ends when the EMI is too small', () =>
    expect(travel({ ...plain, town: { ...empty, loan: 1e6 }, loans: [{ id: 'a', name: 'a', balance: 1e6, rate: 0.12, emi: 9000 }] }, zero).loanFree).toBeNull())
  it('worse markets sit below better ones', () => {
    const r = range(sample, GUESSES, NOTHING, 240)
    expect(r.low).toBeLessThan(base)
    expect(r.high).toBeGreaterThan(base)
  })
})

it('guesses habits from played months and keeps them in backups', () => {
  const save = { version: 1 as const, nextMonth: '2027-01', salary: 100000, epfContribution: 0, accounts: [], loans: [], card: 0, bills: [{ id: 'r', name: 'Rent', type: 'rent' as const, amount: 40000 }], history: [] }
  expect(usualHabits(save)).toEqual({ sip: 24000, stocks: 0, wall: 12000, prepay: 0 })
  const mine = { ...save, habits: { sip: 1, stocks: 2, wall: 3, prepay: 4 }, guesses: GUESSES }
  expect(fromBackup(toBackup(mine))).toEqual(mine)
  expect(fromBackup(toBackup(save))).toEqual(save)
  expect(() => fromBackup(JSON.stringify({ ...save, guesses: { ...GUESSES, sip: 5 } }))).toThrow(/guess/)
})
it('speaks numbers and walks months', () => {
  expect([85000, 3240000, 18400000, -250000, 9999000].map(spoken)).toEqual(['₹85,000', '₹32.4 lakh', '₹1.84 crore', '−₹2.5 lakh', '₹1 crore'])
  expect(addMonths('2026-12', 239)).toBe('2046-11')
})

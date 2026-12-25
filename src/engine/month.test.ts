import { describe, expect, it } from 'vitest'
import { rupees } from './format'
import { citizenValue, loanSchedule, netWorth, resolveMonth } from './month'
import { writePaper } from './paper'
import { sampleMonth as m, sampleTown as t } from './sample'

const none = { wall: 0, sip: 0, stocks: 0, prepay: 0 }
const choices = [
  none,
  { wall: 10000, sip: 12000, stocks: 0, prepay: 6000 },
  { wall: 20000, sip: 40000, stocks: 0, prepay: 0 },
  { wall: 0, sip: 0, stocks: 90000, prepay: 0 },
  { wall: 0, sip: 0, stocks: 0, prepay: 90000 },
]

describe('resolveMonth', () => {
  it('matches a hand-worked month', () => {
    const r = resolveMonth(t, m, none)
    expect(r.closing.chowk).toBe(6000 + 84000 - 59000)
    expect(r.loanInterest).toBe(2100)
    expect(r.closing.loan).toBe(240000 - 9900)
    expect(r.closing.epf).toBe(140000 + 9600 + 963)
    expect(r.closing.stocks).toBe(44000 - 1760)
    expect(r.closing.sip).toBe(96000 + 1056)
  })

  it.each(choices)('ledger explains the whole net worth change: %o', (a) => {
    const p = writePaper(resolveMonth(t, m, a))
    expect(p.opening + p.ledger.reduce((s, l) => s + l.amount, 0)).toBe(p.closing)
  })

  it('takes from the chowk, then the wall, then the card', () => {
    const r = resolveMonth(t, m, choices[3])
    expect(r.closing).toMatchObject({ chowk: 0, wall: 0, card: 19000 })
    const s = resolveMonth(t, m, { ...none, sip: 40000 })
    expect(s.closing).toMatchObject({ chowk: 0, wall: 31000, card: 0 })
  })

  it('only prints new card debt as news', () => {
    const owing = { ...t, card: 4000 }
    const calm = writePaper(resolveMonth(owing, m, none))
    expect(calm.headline).not.toMatch(/Swipes Card/)
    expect(calm.stories.map((s) => s.body).join()).toContain('₹4,000 from earlier is still unpaid')
    const broke = writePaper(resolveMonth(owing, m, choices[3]))
    expect(broke.headline).toMatch(/Swipes Card/)
    expect(broke.deck).toBe('The Chowk and the Wall both ran dry. ₹19,000 went on credit.')
    // the player types a higher card balance although the bank never ran dry
    const r = resolveMonth(t, m, none)
    expect(writePaper({ ...r, closing: { ...r.closing, card: 2500 } }).deck).toBe('The card is owed ₹2,500 more than last month.')
    // part of the old balance was paid off
    const less = resolveMonth(owing, m, none)
    expect(writePaper({ ...less, closing: { ...less.closing, card: 1000 } }).stories.map((s) => s.body).join()).toContain('down ₹3,000 this month')
  })

  it('never counts idle erosion as lost rupees', () => {
    const r = resolveMonth(t, m, none)
    expect(r.idleErosion).toBeGreaterThan(0)
    expect(r.closing.chowk).toBe(31000)
  })

  it('only collects what is left on a nearly finished loan', () => {
    const r = resolveMonth({ ...t, loan: 5000 }, m, none)
    expect(r.closing.loan).toBe(0)
    expect(r.attacks.at(-1)!.paid).toBe(5044)
  })

  it('rejects impossible allocations', () => {
    expect(() => resolveMonth(t, m, { ...none, sip: 90001 })).toThrow()
    expect(() => resolveMonth(t, m, { ...none, sip: -1 })).toThrow()
    expect(() => resolveMonth({ ...t, loan: 1000 }, m, { ...none, prepay: 2000 })).toThrow()
  })

  it('does not change the opening town', () => {
    const before = netWorth(t)
    resolveMonth(t, m, choices[1])
    expect(netWorth(t)).toBe(before)
  })
})

describe('loans', () => {
  it('prepaying saves interest', () => {
    const r = resolveMonth(t, m, { ...none, prepay: 20000 })
    expect(r.prepay.interestSaved).toBeGreaterThan(0)
    expect(r.prepay.monthsSaved).toBeGreaterThanOrEqual(1)
  })
  it('spots an EMI that never clears the loan', () => {
    expect(loanSchedule(1000000, 0.12, 9000).months).toBe(Infinity)
  })
})

it('scales citizens with wealth', () => {
  expect(citizenValue(t)).toBe(2000)
  expect(citizenValue({ ...t, epf: 5000000 })).toBeGreaterThanOrEqual(20000)
})
it('formats in lakhs', () => expect(rupees(-1234567)).toBe('−₹12,34,567'))

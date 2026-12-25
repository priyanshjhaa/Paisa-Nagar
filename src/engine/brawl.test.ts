import { expect, test } from 'vitest'
import { charges, knockout, landed, missed, newTally, stars, times } from './brawl'
import { resolveMonth } from './month'
import { PLANS, planAmounts } from './plans'
import { sampleMonth, sampleTown } from './sample'

test('hits in a row are worth more, and a miss starts again', () => {
  const t = newTally()
  for (let i = 0; i < 4; i++) landed(t, 1)
  expect(t.laddoos).toBe(5) // 1 + 1 + 1 + 2
  missed(t)
  landed(t, 2)
  expect(t).toMatchObject({ laddoos: 7, streak: 1, best: 4 })
  expect(times(500)).toBe(5)
})
test('stars follow how many were beaten', () => {
  const t = { ...newTally(), met: 6 }
  expect(stars(t)).toBe(0)
  knockout(t); expect(stars(t)).toBe(1)
  knockout(t); knockout(t); expect(stars(t)).toBe(2)
  t.beaten = 6; expect(stars(t)).toBe(3)
})
test('buildings help once, or twice when fed this month', () => {
  expect(charges({ ...sampleTown, stocks: 0 }, { wall: 2000, sip: 0, stocks: 0, prepay: 0 })).toEqual({ wall: 2, sip: 1, stocks: 0 })
})
test('every plan is whole citizens, affordable and pays the known bills', () => {
  const cash = sampleTown.chowk + sampleMonth.salary
  for (const { id, split } of PLANS) {
    expect(Object.values(split).reduce((a, b) => a + b)).toBeCloseTo(1)
    const a = planAmounts(id, cash, sampleTown, sampleMonth, 2000)
    expect(Object.values(a).every((n) => n % 2000 === 0)).toBe(true)
    expect(Object.values(a).some((n) => n > 0)).toBe(true)
    expect(resolveMonth(sampleTown, sampleMonth, a).closing.card).toBe(0)
  }
  expect(planAmounts('safe', cash, { ...sampleTown, loan: 0 }, sampleMonth, 2000).prepay).toBe(0)
  expect(planAmounts('bold', 1000, sampleTown, sampleMonth, 2000)).toEqual({ wall: 0, sip: 0, stocks: 0, prepay: 0 })
})

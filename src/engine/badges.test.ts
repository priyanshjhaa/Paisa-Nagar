import { expect, it } from 'vitest'
import { badges, newBadges, type BadgeId } from './badges'
import type { Closed } from './books'

const town = { chowk: 0, wall: 0, sip: 0, stocks: 0, epf: 0, vault: 0, loan: 0, card: 0 }
const month = (over: Partial<Closed> = {}): Closed => ({
  month: '2026-01', opening: town, closing: town, allocation: { wall: 0, sip: 0, stocks: 0, prepay: 0 }, salary: 100000, epfContribution: 0,
  bills: [{ name: 'Rent', amount: 40000, expected: true }, { name: 'Dentist', amount: 50000, expected: false }],
  spending: 90000, loanInterest: 0, growth: 0, unexplained: -5000, headline: '', before: { accounts: [], loans: [], card: 0 }, ...over,
})
const sip = month({ allocation: { wall: 0, sip: 500, stocks: 0, prepay: 0 } })
const level = (h: Closed[], id: BadgeId) => badges(h).find((b) => b.id === id)!.level

it('starts with nothing', () => expect(badges([]).every((b) => b.level === 0)).toBe(true))
it('needs months in a row, and keeps what was earned', () => {
  expect(level([sip, sip, month(), sip, sip], 'sip')).toBe(0)
  expect(level([sip, sip, sip], 'sip')).toBe(1)
  expect(level([sip, sip, sip, month(), month()], 'sip')).toBe(1)
  expect(level(Array(12).fill(sip), 'sip')).toBe(3)
})
it('measures the wall in usual bills, not surprises', () => {
  expect(level([month({ closing: { ...town, wall: 119999 } })], 'wall')).toBe(1)
  expect(level([month({ closing: { ...town, wall: 120000 } })], 'wall')).toBe(2)
})
it('never rewards luck', () => {
  const lucky = Array(12).fill(month({ growth: 5000000, closing: { ...town, card: 1 } }))
  expect(badges(lucky).filter((b) => b.level > 0).map((b) => b.id)).toEqual(['mayor'])
})
it('checks income kept, card, cannon and tidy books', () => {
  const good = month({ spending: 80000, unexplained: 1000, allocation: { wall: 0, sip: 0, stocks: 0, prepay: 1 } })
  const h = [good, good, good]
  expect(['saver', 'card', 'loan', 'books'].map((id) => level(h, id as BadgeId))).toEqual([1, 1, 2, 2])
  expect(level([month({ spending: 80001 }), good, good], 'saver')).toBe(0)
})
it('announces only new levels', () => {
  expect(newBadges([], [month()]).map((b) => b.id)).toEqual(['mayor'])
  expect(newBadges([sip, sip], [sip, sip, sip]).map((b) => b.id)).toEqual(['sip', 'card'])
  expect(newBadges([month()], [month(), month()])).toEqual([])
})

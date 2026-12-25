import { expect, test } from 'vitest'
import type { Save } from './books'
import { fromBackup, purseIn, toBackup } from './store'
import { dailyFight, ROUNDS } from './daily'
import { buy, earn, finishDaily, mergePurses, newPurse, parsePurse, SHOP, streakOn, use } from './purse'

test('buying takes the price once and puts the thing to use', () => {
  const p = buy(earn(newPurse(), 460), 'belan')
  expect(p).toMatchObject({ laddoos: 10, weapon: 'belan' })
  expect(buy(p, 'belan')).toBe(p)
  expect(buy(p, 'gold')).toBe(p) // cannot afford it
  expect(use(p, 'gold')).toBe(p) // does not own it
  expect(use(p, 'blue').weapon).toBe('blue')
  const lit = buy(earn(p, 300), 'lights')
  expect(lit.decor).toEqual(['lights'])
  expect(use(lit, 'lights').decor).toEqual([])
})
test('a streak grows daily, pays up to a week, and ends after a missed day', () => {
  let r = finishDaily(newPurse(), '2026-12-30', 100)
  expect(r).toMatchObject({ gain: 100, bonus: 20, streak: 1 })
  r = finishDaily(r.purse, '2026-12-31', 50)
  r = finishDaily(r.purse, '2027-01-01', 50) // across the new year
  expect(r).toMatchObject({ bonus: 60, streak: 3 })
  expect(r.purse.laddoos).toBe(120 + 90 + 110)
  expect(streakOn(r.purse, '2027-01-02')).toBe(3)
  expect(streakOn(r.purse, '2027-01-03')).toBe(0)
  expect(finishDaily(r.purse, '2027-01-05', 0).streak).toBe(1)
  expect(finishDaily({ ...r.purse, daily: { day: '2027-01-01', streak: 40, paid: 0 } }, '2027-01-02', 0).bonus).toBe(140)
})
test('playing again the same day pays only for a better score, and old dates pay nothing', () => {
  const a = finishDaily(newPurse(), '2026-12-25', 100).purse
  expect(finishDaily(a, '2026-12-25', 80)).toMatchObject({ gain: 0, bonus: 0, streak: 1 })
  const b = finishDaily(a, '2026-12-25', 130)
  expect(b.gain).toBe(30)
  expect(finishDaily(b.purse, '2026-12-25', 130).gain).toBe(0)
  expect(finishDaily(b.purse, '2026-12-20', 999).purse).toBe(b.purse)
})
test('damaged or invented purses fall back safely', () => {
  for (const x of [null, 7, 'x', [], { laddoos: -5, owned: 'gold', weapon: 'gold', decor: ['statue', 'zzz'], daily: { day: 'soon' } }]) expect(parsePurse(x)).toEqual(newPurse())
  const p = finishDaily(buy(earn(newPurse(), 999), 'cart'), '2026-12-25', 9).purse
  expect(parsePurse(JSON.parse(JSON.stringify(p)))).toEqual(p)
})
test('restoring never loses anything won', () => {
  const old = buy(earn(newPurse(), 250), 'peacock'), now = earn(newPurse(), 70)
  expect(mergePurses(now, old)).toMatchObject({ laddoos: 70, sari: 'peacock' })
  expect(mergePurses(old, now).owned).toContain('peacock')
})
test('a backup carries the purse, and older backups still work', () => {
  const books: Save = { version: 1, nextMonth: '2026-12', salary: 1, epfContribution: 0, card: 0, accounts: [], loans: [], bills: [], history: [] }
  const p = buy(earn(newPurse(), 900), 'cart')
  const text = toBackup(books, p)
  expect(fromBackup(text)).toEqual(books)
  expect(purseIn(text)).toEqual(p)
  expect(purseIn(toBackup(books))).toBeNull()
})
test('each day has its own fight, the same every time', () => {
  const days = Array.from({ length: 60 }, (_, i) => new Date(Date.UTC(2026, 11, 1 + i)).toISOString().slice(0, 10))
  const all = days.map(dailyFight)
  expect(dailyFight(days[3])).toEqual(all[3])
  all.forEach((f, i) => {
    expect(new Set(f.monsters).size).toBe(ROUNDS)
    if (f.monsters.includes('emi')) expect(f.monsters.at(-1)).toBe('emi')
    if (i) expect([...f.monsters].sort()).not.toEqual([...all[i - 1].monsters].sort())
    if (i) expect(f.twist).not.toBe(all[i - 1].twist)
  })
  expect(new Set(all.map((f) => f.monsters.join())).size).toBeGreaterThan(40)
  expect(new Set(SHOP.map((i) => i.id)).size).toBe(SHOP.length)
})

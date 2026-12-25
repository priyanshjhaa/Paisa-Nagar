import { describe, expect, it } from 'vitest'
import { checkBalances, closeMonth, dreamMonth, expectAccounts, monthFrom, townFrom, undoMonth, usual, type Actuals, type Save } from './books'
import { drawYear, judge, simulate } from './dream'
import { monthLabel, nextKey, parseRupees } from './format'
import { netWorth, resolveMonth, settleLoans } from './month'
import { writePaper } from './paper'
import { fromBackup, load, store, toBackup } from './store'

const save: Save = {
  version: 1, nextMonth: '2026-12', salary: 73250, epfContribution: 7211, card: 4300,
  accounts: [
    { id: 'a', name: 'Bank A', kind: 'savings', balance: 21475 }, { id: 'b', name: 'Bank B', kind: 'savings', balance: 3001 },
    { id: 'c', name: 'Fund', kind: 'mutual', balance: 88123 }, { id: 'd', name: 'PPF', kind: 'ppf', balance: 50000 },
    { id: 'e', name: 'EPF', kind: 'epf', balance: 120000 }, { id: 'f', name: 'Bangles', kind: 'gold', balance: 99999 },
  ],
  loans: [
    { id: 'x', name: 'Home', balance: 1500000, rate: 0.085, emi: 15000 },
    { id: 'y', name: 'Phone', balance: 4000, rate: 0.16, emi: 5000 },
  ],
  bills: [{ id: 'r', name: 'Rent', type: 'rent', amount: 18000 }, { id: 'g', name: 'Kirana', type: 'groceries', amount: 6400 }],
  history: [],
}
const actual: Actuals = { ...usual(save), surprises: [{ name: 'Dentist', amount: 3500 }] }
const none = { wall: 0, sip: 0, stocks: 0, prepay: 0 }
function close(s: Save, alloc = none, edit = (n: number) => n) {
  const r = resolveMonth(townFrom(s), monthFrom(s, actual), alloc)
  const accounts = expectAccounts(s.accounts, r.closing).map((a) => ({ ...a, balance: edit(a.balance) }))
  const checked = checkBalances(r, accounts, r.closing.card)
  return { r, checked, next: closeMonth(s, checked, accounts, writePaper(checked).headline) }
}
const fakeBox = (): Storage => {
  const m = new Map<string, string>()
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) } as Storage
}

describe('loans', () => {
  it('settles each loan by hand-checked numbers', () => {
    const r = settleLoans(save.loans, 0)
    expect(r.loans.map((l) => l.balance)).toEqual([1500000 + 10625 - 15000, 0])
    expect(r).toMatchObject({ interest: 10625 + 53, paid: 15000 + 4053 })
  })
  it('sends extra payments to the costliest loan first', () =>
    expect(settleLoans(save.loans, 10000).loans.map((l) => l.balance)).toEqual([1500000 - 6000 + 10625 - 15000, 0]))
})

describe('closing a month', () => {
  it('needs no correction when the books are right', () => {
    const { checked } = close(save, { wall: 2000, sip: 5000, stocks: 1234, prepay: 500 })
    expect(checked.unexplained).toBe(0)
    expect(checked.growth).toEqual({ sip: 0, stocks: 0, epf: 0, vault: 0 })
  })
  it('explains every rupee whatever balances are typed in', () => {
    for (const f of [1, 0.9, 1.13, 0]) {
      const { checked, next } = close(save, { ...none, sip: 5000, wall: 2000 }, (n) => Math.round(n * f))
      const p = writePaper(checked)
      expect(p.opening + p.ledger.reduce((s, l) => s + l.amount, 0)).toBe(p.closing)
      expect(townFrom(next)).toEqual(checked.closing)
      expect(p.closing).toBe(netWorth(townFrom(next)))
    }
  })
  it('puts EPF money in EPF, not PPF, and opens missing accounts', () => {
    const { next } = close(save, { ...none, wall: 2000 })
    expect(next.accounts.find((a) => a.id === 'e')!.balance).toBe(127211)
    expect(next.accounts.find((a) => a.id === 'd')!.balance).toBe(50000)
    expect(next.accounts.find((a) => a.kind === 'emergency')!.balance).toBe(2000)
  })
  it('moves to the next month and can be undone exactly', () => {
    const { next } = close(save, { ...none, sip: 5000 })
    expect(next.nextMonth).toBe('2027-01')
    expect(undoMonth(next)).toEqual(save)
    expect(undoMonth(save)).toBe(save)
  })
  it('copes with an empty town', () => {
    const empty: Save = { version: 1, nextMonth: '2026-12', salary: 0, epfContribution: 0, accounts: [], loans: [], card: 0, bills: [], history: [] }
    const r = resolveMonth(townFrom(empty), monthFrom(empty, usual(empty)), none)
    expect(netWorth(r.closing)).toBe(0)
    expect(JSON.stringify(writePaper(r))).not.toMatch(/NaN|Infinity|undefined/)
    const v = judge(simulate(townFrom(empty), dreamMonth(empty), { plan: 'wall', insured: true }, drawYear(4), {}))
    expect(JSON.stringify(v)).not.toMatch(/NaN|null/)
  })
  it('can dream on real numbers without losing a rupee', () => {
    for (let s = 1; s < 60; s++) {
      const v = judge(simulate(townFrom(save), dreamMonth(save), { plan: 'sip', insured: false }, drawYear(s), {}))
      expect(v.opening + v.ledger.reduce((a, l) => a + l.amount, 0)).toBe(v.closing)
    }
  })
})

describe('saving', () => {
  const two = close(close(save, { ...none, sip: 5000 }).next).next
  it('backup and restore gives back exactly the same town', () => expect(fromBackup(toBackup(two))).toEqual(two))
  it('stores and loads', () => {
    const box = fakeBox()
    expect(load(box).save).toBeNull()
    store(two, box)
    expect(load(box).save).toEqual(two)
  })
  it('keeps a copy of anything it cannot read', () => {
    const box = fakeBox()
    box.setItem('paisa-nagar', '{"version":1,')
    expect(load(box).problem).toBeTruthy()
    expect(box.getItem('paisa-nagar-unreadable')).toBe('{"version":1,')
  })
  it.each([
    ['not json', 'hello'], ['other json', '{"a":1}'], ['future version', JSON.stringify({ ...two, version: 2 })],
    ['negative balance', JSON.stringify({ ...two, card: -5 })], ['fractional', JSON.stringify({ ...two, salary: 1.5 })],
    ['unknown type', JSON.stringify({ ...two, accounts: [{ id: '1', name: 'x', kind: 'constructor', balance: 1 }] })],
    ['bad month', JSON.stringify({ ...two, nextMonth: '2026-13' })],
  ])('refuses a bad backup: %s', (_, text) => expect(() => fromBackup(text)).toThrow(/backup/))
})

it('reads money the way people type it', () => {
  expect(['1,20,000', '₹85k', '1.2 lakh', '2cr', '', ' 500 '].map(parseRupees)).toEqual([120000, 85000, 120000, 20000000, 0, 500])
  expect(['-5', 'abc', '1.2.3', '5x'].map(parseRupees)).toEqual([null, null, null, null])
})
it('walks months', () => {
  expect(nextKey('2026-12')).toBe('2027-01')
  expect(monthLabel('2027-01')).toBe('January 2027')
})

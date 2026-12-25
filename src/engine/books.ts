import { monthLabel, nextKey } from './format'
import type { Guesses, Habits } from './future'
import type { Allocation, Bill, BillId, Loan, Month, MonthResult, Town } from './types'

/** The player's own numbers. Everything here is plain data, so a backup is just this as JSON. */
export type Kind = 'savings' | 'emergency' | 'mutual' | 'stocks' | 'epf' | 'ppf' | 'nps' | 'fd' | 'gold' | 'other'
type Home = 'chowk' | 'wall' | 'sip' | 'stocks' | 'epf' | 'vault'

export const KINDS: Record<Kind, { label: string; home: Home }> = {
  savings: { label: 'Bank or cash', home: 'chowk' },
  emergency: { label: 'Emergency fund', home: 'wall' },
  mutual: { label: 'Mutual funds', home: 'sip' },
  stocks: { label: 'Stocks', home: 'stocks' },
  epf: { label: 'EPF', home: 'epf' },
  ppf: { label: 'PPF', home: 'epf' },
  nps: { label: 'NPS', home: 'epf' },
  fd: { label: 'Fixed deposit', home: 'vault' },
  gold: { label: 'Gold', home: 'vault' },
  other: { label: 'Something else', home: 'vault' },
}
export const HOMES: Record<Home, { name: string; first: Kind }> = {
  chowk: { name: 'Chowk', first: 'savings' },
  wall: { name: 'The Wall', first: 'emergency' },
  sip: { name: 'SIP Niwas', first: 'mutual' },
  stocks: { name: 'Bull Towers', first: 'stocks' },
  epf: { name: 'EPF Bhavan', first: 'epf' },
  vault: { name: "Dadi's Tijori", first: 'gold' },
}
export const BILL_TYPES: Partial<Record<BillId, string>> = {
  rent: 'Home', groceries: 'Groceries', delivery: 'Eating out', power: 'Power, phone, internet', other: 'Everything else',
}

export interface Account { id: string; name: string; kind: Kind; balance: number }
export interface UsualBill { id: string; name: string; type: BillId; amount: number }
export interface Closed {
  month: string
  opening: Town
  closing: Town
  allocation: Allocation
  salary: number
  epfContribution: number
  bills: { name: string; amount: number; expected: boolean }[]
  spending: number
  loanInterest: number
  growth: number
  unexplained: number
  headline: string
  /** Balances before the month, so it can be undone. */
  before: { accounts: Account[]; loans: Loan[]; card: number }
}
export interface Save {
  version: 1
  nextMonth: string
  salary: number
  epfContribution: number
  accounts: Account[]
  loans: Loan[]
  card: number
  bills: UsualBill[]
  history: Closed[]
  /** Set only if the player changed them for time travel. */
  habits?: Habits
  guesses?: Guesses
}
export interface Actuals { salary: number; epfContribution: number; bills: UsualBill[]; surprises: { name: string; amount: number }[] }

export const newId = () => Math.random().toString(36).slice(2, 10)
const sum = (ns: number[]) => ns.reduce((a, b) => a + b, 0)

export function townOf(accounts: Account[], loans: Loan[], card: number): Town {
  const at = (h: Home) => sum(accounts.filter((a) => KINDS[a.kind].home === h).map((a) => a.balance))
  return { chowk: at('chowk'), wall: at('wall'), sip: at('sip'), stocks: at('stocks'), epf: at('epf'), vault: at('vault'), loan: sum(loans.map((l) => l.balance)), card }
}
export const townFrom = (s: Save) => townOf(s.accounts, s.loans, s.card)

/** The month as it really happened. Growth is left at zero: the balance check supplies the truth. */
export function monthFrom(s: Save, a: Actuals): Month {
  const owed = sum(s.loans.map((l) => l.balance))
  const emi = sum(s.loans.filter((l) => l.balance > 0).map((l) => l.emi))
  const bills: Bill[] = [
    ...a.bills.filter((b) => b.amount > 0).map((b) => ({ id: b.type, name: b.name, amount: b.amount, expected: true })),
    ...a.surprises.filter((b) => b.amount > 0).map((b) => ({ id: 'wedding' as const, name: b.name || 'A surprise', amount: b.amount, expected: false })),
    ...(owed > 0 ? [{ id: 'emi' as const, name: 'EMI-zilla', amount: emi, expected: true }] : []),
  ]
  return {
    label: monthLabel(s.nextMonth),
    salary: a.salary,
    epfContribution: a.epfContribution,
    bills,
    sipReturn: 0, stocksReturn: 0, vaultReturn: 0, epfAnnualRate: 0,
    loanAnnualRate: owed > 0 ? sum(s.loans.map((l) => l.balance * l.rate)) / owed : 0,
    inflationAnnualRate: 0.05,
    loans: s.loans,
  }
}
export const usual = (s: Save): Actuals => ({ salary: s.salary, epfContribution: s.epfContribution, bills: s.bills, surprises: [] })
/** For dreaming on real numbers, where growth has to be imagined. */
export const dreamMonth = (s: Save): Month => ({ ...monthFrom(s, usual(s)), epfAnnualRate: 0.0825, vaultReturn: 0.005 })

/** What each account should hold if the books are right. The player corrects this. */
export function expectAccounts(before: Account[], closing: Town): Account[] {
  const accounts = before.map((a) => ({ ...a }))
  for (const home of Object.keys(HOMES) as Home[]) {
    const mine = accounts.filter((a) => KINDS[a.kind].home === home)
    let diff = closing[home] - sum(mine.map((a) => a.balance))
    if (diff > 0) {
      const { first } = HOMES[home]
      let into = mine.find((a) => a.kind === first) ?? mine[0]
      if (!into) accounts.push((into = { id: newId(), name: KINDS[first].label, kind: first, balance: 0 }))
      into.balance += diff
    } else for (const a of mine) {
      const take = Math.min(a.balance, -diff)
      a.balance -= take
      diff += take
    }
  }
  return accounts
}

/** Replaces expected balances with real ones. Any gap becomes growth or "unexplained". */
export function checkBalances(r: MonthResult, accounts: Account[], card: number): MonthResult {
  const real = townOf(accounts, r.loans ?? [], card)
  const c = r.closing
  return {
    ...r,
    closing: real,
    growth: {
      sip: r.growth.sip + real.sip - c.sip,
      stocks: r.growth.stocks + real.stocks - c.stocks,
      epf: r.growth.epf + real.epf - c.epf,
      vault: r.growth.vault + real.vault - c.vault,
    },
    unexplained: real.chowk + real.wall - real.card - (c.chowk + c.wall - c.card),
    idleErosion: Math.round((real.chowk * r.month.inflationAnnualRate) / 12),
  }
}

export function closeMonth(s: Save, r: MonthResult, accounts: Account[], headline: string): Save {
  const g = r.growth
  return {
    ...s,
    nextMonth: nextKey(s.nextMonth),
    accounts,
    loans: r.loans ?? s.loans,
    card: r.closing.card,
    history: [...s.history, {
      month: s.nextMonth, opening: r.opening, closing: r.closing, allocation: r.allocation,
      salary: r.month.salary, epfContribution: r.month.epfContribution,
      bills: r.attacks.map((a) => ({ name: a.bill.name, amount: a.paid, expected: a.bill.expected })),
      spending: r.spending, loanInterest: r.loanInterest,
      growth: g.sip + g.stocks + g.epf + g.vault, unexplained: r.unexplained, headline,
      before: { accounts: s.accounts, loans: s.loans, card: s.card },
    }],
  }
}

export function undoMonth(s: Save): Save {
  const last = s.history.at(-1)
  if (!last) return s
  return { ...s, ...last.before, nextMonth: last.month, history: s.history.slice(0, -1) }
}

/** Checks a backup or stored file completely before anything is replaced. */
export function parseSave(raw: unknown): Save {
  const bad = (what: string): never => { throw new Error(`This is not a complete Paisa Nagar backup (${what}).`) }
  const obj = (v: unknown, w: string) => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : bad(w))
  const list = <T>(v: unknown, w: string, f: (x: Record<string, unknown>) => T) =>
    Array.isArray(v) && v.length <= 2000 ? v.map((x) => f(obj(x, w))) : bad(w)
  const int = (v: unknown, w: string) => (typeof v === 'number' && Number.isSafeInteger(v) ? v : bad(w))
  const pos = (v: unknown, w: string) => (int(v, w) >= 0 ? (v as number) : bad(w))
  const text = (v: unknown, w: string) => (typeof v === 'string' && v.length <= 200 ? v : bad(w))
  const key = (v: unknown, w: string) => (typeof v === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(v) ? v : bad(w))
  const oneOf = <T extends string>(v: unknown, all: object, w: string) => (typeof v === 'string' && Object.hasOwn(all, v) ? (v as T) : bad(w))
  const accounts = (v: unknown) => list(v, 'accounts', (a): Account => ({ id: text(a.id, 'account'), name: text(a.name, 'account name'), kind: oneOf<Kind>(a.kind, KINDS, 'account type'), balance: pos(a.balance, 'account balance') }))
  const loans = (v: unknown) => list(v, 'loans', (l): Loan => ({
    id: text(l.id, 'loan'), name: text(l.name, 'loan name'), balance: pos(l.balance, 'loan balance'), emi: pos(l.emi, 'EMI'),
    rate: typeof l.rate === 'number' && l.rate >= 0 && l.rate <= 1 ? l.rate : bad('loan rate'),
  }))
  const town = (v: unknown): Town => {
    const t = obj(v, 'town')
    const n = (k: keyof Town) => pos(t[k], `town ${k}`)
    return { chowk: n('chowk'), wall: n('wall'), sip: n('sip'), stocks: n('stocks'), epf: n('epf'), vault: n('vault'), loan: n('loan'), card: n('card') }
  }
  const rate = (v: unknown) => (typeof v === 'number' && v >= -0.5 && v <= 1 ? v : bad('time travel guess'))
  const habits = (v: unknown): Habits => { const h = obj(v, 'habits'); return { sip: pos(h.sip, 'habits'), stocks: pos(h.stocks, 'habits'), wall: pos(h.wall, 'habits'), prepay: pos(h.prepay, 'habits') } }
  const guesses = (v: unknown): Guesses => { const g = obj(v, 'guesses'); return { raise: rate(g.raise), inflation: rate(g.inflation), sip: rate(g.sip), stocks: rate(g.stocks), epf: rate(g.epf), vault: rate(g.vault), cash: rate(g.cash) } }
  const s = obj(raw, 'file')
  if (s.version !== 1) bad('version')
  return {
    version: 1,
    nextMonth: key(s.nextMonth, 'month'),
    salary: pos(s.salary, 'salary'),
    epfContribution: pos(s.epfContribution, 'EPF contribution'),
    accounts: accounts(s.accounts),
    loans: loans(s.loans),
    card: pos(s.card, 'card'),
    bills: list(s.bills, 'bills', (b) => ({ id: text(b.id, 'bill'), name: text(b.name, 'bill name'), type: oneOf<BillId>(b.type, BILL_TYPES, 'bill type'), amount: pos(b.amount, 'bill amount') })),
    ...(s.habits === undefined ? {} : { habits: habits(s.habits) }),
    ...(s.guesses === undefined ? {} : { guesses: guesses(s.guesses) }),
    history: list(s.history, 'history', (h): Closed => {
      const a = obj(h.allocation, 'allocation')
      const b = obj(h.before, 'undo copy')
      return {
        month: key(h.month, 'history month'), opening: town(h.opening), closing: town(h.closing),
        allocation: { wall: pos(a.wall, 'allocation'), sip: pos(a.sip, 'allocation'), stocks: pos(a.stocks, 'allocation'), prepay: pos(a.prepay, 'allocation') },
        salary: pos(h.salary, 'history salary'), epfContribution: pos(h.epfContribution, 'history EPF'),
        bills: list(h.bills, 'history bills', (x) => ({ name: text(x.name, 'bill name'), amount: pos(x.amount, 'bill amount'), expected: typeof x.expected === 'boolean' ? x.expected : bad('bill') })),
        spending: pos(h.spending, 'spending'), loanInterest: pos(h.loanInterest, 'interest'),
        growth: int(h.growth, 'growth'), unexplained: int(h.unexplained, 'unexplained'), headline: text(h.headline, 'headline'),
        before: { accounts: accounts(b.accounts), loans: loans(b.loans), card: pos(b.card, 'card') },
      }
    }),
  }
}

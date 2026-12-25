import type { Save } from './books'
import { townFrom } from './books'
import { monthKey } from './format'
import { netWorth, settleLoans } from './month'
import type { Loan, Month, Town } from './types'

/**
 * Time travel: one steady path forward, month by month. No dice.
 * It answers "what does this habit add up to?", not "what will happen?".
 */
export interface Habits { sip: number; stocks: number; wall: number; prepay: number }
/** Yearly guesses, as fractions. All of them can be changed by the player. */
export interface Guesses { raise: number; inflation: number; sip: number; stocks: number; epf: number; vault: number; cash: number }
export const GUESSES: Guesses = { raise: 0.06, inflation: 0.05, sip: 0.1, stocks: 0.11, epf: 0.08, vault: 0.06, cash: 0.03 }

export interface WhatIf {
  extraSip: number
  /** Raise the SIP by this fraction every year. */
  stepUp: number
  extraLoan: number
  joblessMonths: number
  /** 1 = the first year. */
  joblessYear: number
  /** Halve eating out and invest the difference. */
  eatLess: boolean
  /** When a loan ends, keep paying its EMI, but into the SIP. */
  rollEmi: boolean
}
export const NOTHING: WhatIf = { extraSip: 0, stepUp: 0, extraLoan: 0, joblessMonths: 0, joblessYear: 2, eatLess: false, rollEmi: false }

export interface Start { town: Town; loans: Loan[]; salary: number; epfContribution: number; bills: number; eatingOut: number; habits: Habits; month: string }
export interface Path {
  /** Index is months from today, so points[0] is now. Balances are in that month's rupees. */
  points: Town[]
  /** Months until the last loan ends. 0 = no loans today, null = not within the trip. */
  loanFree: number | null
  /** First month that had to use the credit card. */
  onCard: number | null
  /** First month when investments had to be sold to pay bills. */
  soldAt: number | null
  /** Months when there was not enough cash for the full plan. */
  shortMonths: number
  totals: { income: number; epf: number; bills: number; interest: number; growth: number }
}

export const YEARS = 30
const CARD_MONTHLY = 0.035
/** A yearly rate as the monthly rate that compounds to it. */
export const monthly = (yearly: number) => (1 + yearly) ** (1 / 12) - 1

export function travel(s: Start, g: Guesses, w: WhatIf = NOTHING, months = YEARS * 12): Path {
  const t: Town = { ...s.town }
  let loans = s.loans.filter((l) => l.balance > 0)
  const fullEmi = loans.reduce((n, l) => n + l.emi, 0)
  const points: Town[] = [{ ...t }]
  const totals = { income: 0, epf: 0, bills: 0, interest: 0, growth: 0 }
  let loanFree: number | null = loans.length ? null : 0
  let onCard: number | null = null
  let soldAt: number | null = null
  let shortMonths = 0
  const rate = { chowk: monthly(g.cash), wall: monthly(g.cash), sip: monthly(g.sip), stocks: monthly(g.stocks), epf: monthly(g.epf), vault: monthly(g.vault) }
  const lostFrom = (w.joblessYear - 1) * 12 + 1

  for (let m = 1; m <= months; m++) {
    const year = Math.floor((m - 1) / 12)
    const working = !(m >= lostFrom && m < lostFrom + w.joblessMonths)
    const prices = (1 + g.inflation) ** year

    for (const k of Object.keys(rate) as (keyof typeof rate)[]) {
      const grown = Math.round(t[k] * rate[k])
      t[k] += grown
      totals.growth += grown
    }
    const cardInterest = Math.round(t.card * CARD_MONTHLY)
    t.card += cardInterest
    totals.interest += cardInterest

    if (working) {
      const lift = (1 + g.raise) ** year
      const pay = Math.round(s.salary * lift)
      const epf = Math.round(s.epfContribution * lift)
      t.chowk += pay; t.epf += epf
      totals.income += pay; totals.epf += epf
    }

    const eatSaved = w.eatLess ? Math.round((s.eatingOut / 2) * prices) : 0
    const bills = Math.round(s.bills * prices) - eatSaved
    totals.bills += bills
    const due = settleLoans(loans, 0).paid
    let owed = bills + due
    for (const k of ['chowk', 'wall', 'stocks', 'sip', 'vault'] as const) {
      const take = Math.min(t[k], owed)
      t[k] -= take
      owed -= take
      if (take > 0 && k !== 'chowk' && k !== 'wall') soldAt ??= m
    }
    if (owed > 0) { t.card += owed; onCard ??= m }
    if (t.card > 0) {
      const back = Math.min(t.card, t.chowk)
      t.card -= back
      t.chowk -= back
    }

    // Voluntary money: safest first. Everything pauses without a salary.
    let prepaid = 0
    if (working) {
      const h = s.habits
      const freed = w.rollEmi ? Math.max(0, fullEmi - due) : 0
      const wants: [keyof Habits, number][] = [
        ['prepay', loans.length ? h.prepay + w.extraLoan : 0],
        ['wall', h.wall],
        ['sip', Math.round((h.sip + w.extraSip) * (1 + w.stepUp) ** year) + eatSaved + freed],
        ['stocks', h.stocks],
      ]
      let short = false
      for (const [k, want] of wants) {
        // The last loan payment may need less than the usual extra.
        const cap = k === 'prepay' ? loans.reduce((n, l) => n + l.balance, 0) : Infinity
        const goal = Math.min(want, cap)
        // Paying extra can shrink this month's EMI, which was already set aside.
        const give = Math.min(goal, t.chowk)
        if (give < goal) short = true
        t.chowk -= give
        if (k === 'prepay') prepaid = give
        else t[k] += give
      }
      if (short) shortMonths++
    }
    if (loans.length) {
      const r = settleLoans(loans, prepaid)
      t.chowk += due - r.paid
      totals.interest += r.interest
      loans = r.loans.filter((l) => l.balance > 0)
      t.loan = loans.reduce((n, l) => n + l.balance, 0)
      if (!loans.length) loanFree = m
    }
    points.push({ ...t })
  }
  return { points, loanFree, onCard, soldAt, shortMonths, totals }
}

/** Turns a future balance into what it would buy today. */
export const todayMoney = (n: number, months: number, g: Guesses) => Math.round(n / (1 + g.inflation) ** (months / 12))
export function townToday(t: Town, months: number, g: Guesses): Town {
  return Object.fromEntries(Object.entries(t).map(([k, v]) => [k, todayMoney(v, months, g)])) as unknown as Town
}

/** Markets never move in a straight line, so show the same plan with worse and better luck. */
export function range(s: Start, g: Guesses, w: WhatIf, months: number) {
  const at = (by: number) => netWorth(travel(s, { ...g, sip: Math.max(-0.5, g.sip + by), stocks: Math.max(-0.5, g.stocks + by) }, w, months).points[months])
  return { low: at(-0.03), high: at(0.03) }
}

export function addMonths(key: string, n: number) {
  return monthKey(new Date(Number(key.slice(0, 4)), Number(key.slice(5)) - 1 + n, 1))
}

const tidy = (n: number) => Math.max(0, Math.round(n / 500) * 500)
/** What you usually do: the average of the last few months played, or a gentle guess. */
export function usualHabits(s: Save): Habits {
  const last = s.history.slice(-3)
  if (last.length) {
    const avg = (k: keyof Habits) => tidy(last.reduce((n, h) => n + h.allocation[k], 0) / last.length)
    return { sip: avg('sip'), stocks: avg('stocks'), wall: avg('wall'), prepay: avg('prepay') }
  }
  const spare = Math.max(0, s.salary - s.bills.reduce((n, b) => n + b.amount, 0) - s.loans.filter((l) => l.balance > 0).reduce((n, l) => n + l.emi, 0))
  return { sip: Math.floor((spare * 0.4) / 500) * 500, stocks: 0, wall: Math.floor((spare * 0.2) / 500) * 500, prepay: 0 }
}

export function startFromSave(s: Save): Start {
  return {
    town: townFrom(s), loans: s.loans, salary: s.salary, epfContribution: s.epfContribution,
    bills: s.bills.reduce((n, b) => n + b.amount, 0),
    eatingOut: s.bills.filter((b) => b.type === 'delivery').reduce((n, b) => n + b.amount, 0),
    habits: s.habits ?? usualHabits(s), month: s.nextMonth,
  }
}
export function startFromSample(town: Town, m: Month): Start {
  const usual = m.bills.filter((b) => b.expected && b.id !== 'emi')
  const emi = m.bills.find((b) => b.id === 'emi')?.amount ?? 0
  return {
    town, loans: [{ id: 'emi', name: 'Loan', balance: town.loan, rate: m.loanAnnualRate, emi }],
    salary: m.salary, epfContribution: m.epfContribution,
    bills: usual.reduce((n, b) => n + b.amount, 0),
    eatingOut: usual.filter((b) => b.id === 'delivery').reduce((n, b) => n + b.amount, 0),
    habits: { sip: 10000, stocks: 2000, wall: 5000, prepay: 0 }, month: monthKey(new Date()),
  }
}

import type { Allocation, Attack, Loan, Month, MonthResult, Town } from './types'

export const assets = (t: Town) => t.chowk + t.wall + t.sip + t.stocks + t.epf + t.vault
export const netWorth = (t: Town) => assets(t) - t.loan - t.card

export const expectedBills = (m: Month) =>
  m.bills.filter((b) => b.expected).reduce((s, b) => s + b.amount, 0)

/** How many months of expected bills the emergency fund covers. */
export const monthsOfCover = (wall: number, m: Month) => {
  const bills = expectedBills(m)
  return bills > 0 ? Math.min(99, wall / bills) : wall > 0 ? 99 : 0
}

const STEPS = [500, 1000, 2000, 5000, 10000, 20000, 50000, 100000, 200000, 500000]

/** What one citizen is worth, scaled so the town never exceeds about 300 people. */
export const citizenValue = (t: Town) =>
  STEPS.find((v) => assets(t) / v <= 300) ?? STEPS[STEPS.length - 1]

/** Plays a loan forward to its last EMI. Infinity if the EMI never clears it. */
export function loanSchedule(loan: number, annualRate: number, emi: number) {
  let months = 0
  let interest = 0
  let left = loan
  while (left > 0) {
    const i = (left * annualRate) / 12
    if (emi <= i) return { months: Infinity, interest: Infinity }
    interest += i
    left = left + i - emi
    months++
  }
  return { months, interest: Math.round(interest) }
}

/** One month of every loan. Extra payments go to the costliest loan first. */
export function settleLoans(loans: Loan[], prepay: number) {
  let extra = prepay
  let interest = 0
  let paid = 0
  const after = new Map<string, Loan>()
  for (const l of [...loans].sort((a, b) => b.rate - a.rate)) {
    const i = Math.round((l.balance * l.rate) / 12)
    const hit = Math.min(extra, l.balance)
    extra -= hit
    const emi = Math.min(l.emi, l.balance - hit + i)
    interest += i
    paid += emi
    after.set(l.id, { ...l, balance: l.balance - hit + i - emi })
  }
  return { interest, paid, loans: loans.map((l) => after.get(l.id)!) }
}

export function resolveMonth(opening: Town, month: Month, allocation: Allocation): MonthResult {
  const parts = Object.values(allocation)
  if (parts.some((n) => !Number.isInteger(n) || n < 0)) throw new Error('Allocation must be whole, non-negative rupees')
  const sent = parts.reduce((a, b) => a + b, 0)
  if (sent > opening.chowk + month.salary) throw new Error('Cannot send out more money than the Chowk holds')
  if (allocation.prepay > opening.loan) throw new Error('Cannot prepay more than the loan')

  const t: Town = { ...opening }
  t.chowk += month.salary - sent
  t.wall += allocation.wall
  t.sip += allocation.sip
  t.stocks += allocation.stocks
  t.loan -= allocation.prepay
  t.epf += month.epfContribution

  let spending = 0
  let loanInterest = 0
  let loanPrincipal = 0

  const settled = month.loans && settleLoans(month.loans, allocation.prepay)
  const attacks = month.bills.map((bill): Attack => {
    let paid = bill.amount
    if (bill.id === 'emi') {
      const interest = settled ? settled.interest : Math.round((opening.loan * month.loanAnnualRate) / 12)
      paid = settled ? settled.paid : Math.min(bill.amount, t.loan + interest)
      loanInterest += interest
      loanPrincipal += paid - interest
      t.loan -= paid - interest
    } else {
      spending += paid
    }
    const fromChowk = Math.min(t.chowk, paid)
    const fromWall = Math.min(t.wall, paid - fromChowk)
    const onCard = paid - fromChowk - fromWall
    t.chowk -= fromChowk
    t.wall -= fromWall
    t.card += onCard
    return { bill, paid, fromChowk, fromWall, onCard }
  })

  // New money has not had a month to grow yet, so returns apply to opening balances.
  const growth = {
    sip: Math.round(opening.sip * month.sipReturn),
    stocks: Math.round(opening.stocks * month.stocksReturn),
    epf: Math.round((opening.epf * month.epfAnnualRate) / 12),
    vault: Math.round(opening.vault * month.vaultReturn),
  }
  t.sip += growth.sip
  t.stocks += growth.stocks
  t.epf += growth.epf
  t.vault += growth.vault

  const emi = month.bills.find((b) => b.id === 'emi')?.amount ?? 0
  let prepay = { monthsSaved: 0, interestSaved: 0 }
  if (allocation.prepay > 0 && emi > 0) {
    const without = loanSchedule(t.loan + allocation.prepay, month.loanAnnualRate, emi)
    const withIt = loanSchedule(t.loan, month.loanAnnualRate, emi)
    if (Number.isFinite(without.months) && Number.isFinite(withIt.months))
      prepay = { monthsSaved: without.months - withIt.months, interestSaved: without.interest - withIt.interest }
  }

  return {
    month, allocation, opening, closing: t, attacks, spending, loanInterest, loanPrincipal, growth,
    idleErosion: Math.round((t.chowk * month.inflationAnnualRate) / 12),
    prepay,
    unexplained: 0,
    loans: settled?.loans,
  }
}

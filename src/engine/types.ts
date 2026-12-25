/** All money is whole rupees. */
export interface Town {
  chowk: number // cash in the bank
  wall: number // emergency fund
  sip: number // mutual funds
  stocks: number
  epf: number // EPF, PPF, NPS: locked for later
  vault: number // gold, FDs and anything else you own
  loan: number // outstanding principal
  card: number // unpaid credit card balance
}

export type BillId = 'rent' | 'delivery' | 'groceries' | 'power' | 'other' | 'wedding' | 'emi'

export interface Loan {
  id: string
  name: string
  balance: number
  /** yearly, e.g. 0.105 */
  rate: number
  emi: number
}

export interface Bill {
  id: BillId
  name: string
  amount: number
  /** false = the scouts did not see it coming */
  expected: boolean
}

export interface Month {
  label: string
  salary: number
  /** employee + employer share, credited straight to EPF */
  epfContribution: number
  bills: Bill[]
  sipReturn: number // for this month, e.g. 0.01
  stocksReturn: number
  vaultReturn: number
  epfAnnualRate: number
  loanAnnualRate: number
  inflationAnnualRate: number
  /** Real towns can owe several lenders. Without this, the loan is treated as one. */
  loans?: Loan[]
}

export interface Allocation {
  wall: number
  sip: number
  stocks: number
  prepay: number
}

export interface Attack {
  bill: Bill
  paid: number
  fromChowk: number
  fromWall: number
  onCard: number
}

export interface MonthResult {
  month: Month
  allocation: Allocation
  opening: Town
  closing: Town
  attacks: Attack[]
  /** everyday spending, excluding the loan */
  spending: number
  loanInterest: number
  loanPrincipal: number
  growth: { sip: number; stocks: number; epf: number; vault: number }
  /** Bank and card balances that did not match the books. Only real towns have these. */
  unexplained: number
  /** Each loan after this month, when the month listed them. */
  loans?: Loan[]
  /** purchasing power lost by idle cash. Informational: never deducted. */
  idleErosion: number
  prepay: { monthsSaved: number; interestSaved: number }
}

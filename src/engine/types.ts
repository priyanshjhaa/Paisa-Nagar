/** All money is whole rupees. */
export interface Town {
  chowk: number // cash in the bank
  wall: number // emergency fund
  sip: number // mutual funds
  stocks: number
  epf: number
  loan: number // outstanding principal
  card: number // unpaid credit card balance
}

export type BillId = 'rent' | 'delivery' | 'groceries' | 'power' | 'wedding' | 'emi'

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
  epfAnnualRate: number
  loanAnnualRate: number
  inflationAnnualRate: number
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
  growth: { sip: number; stocks: number; epf: number }
  /** purchasing power lost by idle cash. Informational: never deducted. */
  idleErosion: number
  prepay: { monthsSaved: number; interestSaved: number }
}

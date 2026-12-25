import { rupees } from './format'
import { netWorth } from './month'
import { rng } from './rng'
import type { Month, Town } from './types'

/**
 * Dream Town: a year of bad ideas on a copy of the real town.
 * All luck is drawn up front from the seed. Choices never change the dice, which is
 * what lets the verdict replay the same year with one decision changed.
 */
export type PlanId = 'wall' | 'sip' | 'stocks' | 'prepay'
export interface Setup { plan: PlanId; insured: boolean }
export type EventId = 'layoff' | 'hospital' | 'wedding' | 'crash' | 'bonus' | 'cousin' | 'scooter' | 'rent'
export type Choices = Partial<Record<EventId, string>>

export const PLANS: Record<PlanId, { name: string; split: Partial<Record<PlanId, number>>; note: string }> = {
  wall: { name: 'Wall first', split: { wall: 0.7, sip: 0.3 }, note: '70% emergency fund, 30% mutual funds' },
  sip: { name: 'SIP first', split: { sip: 0.7, wall: 0.3 }, note: '70% mutual funds, 30% emergency fund' },
  stocks: { name: 'All in on Bull Towers', split: { stocks: 1 }, note: '100% stocks' },
  prepay: { name: 'Cannon first', split: { prepay: 0.7, wall: 0.3 }, note: '70% loan prepayment, 30% emergency fund' },
}

export const PREMIUM = 1200
export const CARD_LIMIT = 60000
export const CARD_MONTHLY_RATE = 0.035
/** Standing orders leave this much at the Chowk. */
export const FLOAT = 6000
export const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

export interface Year {
  seed: number
  sip: number[]
  stocks: number[]
  events: Partial<Record<number, EventId>>
  cousinWins: boolean
}

export function drawYear(seed: number): Year {
  const r = rng(seed)
  const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n))
  const sip: number[] = []
  const stocks: number[] = []
  for (let i = 0; i < 12; i++) {
    const market = r.normal()
    sip.push(clamp(0.009 + market * 0.03, -0.09, 0.1))
    stocks.push(clamp(0.01 + market * 0.045 + r.normal() * 0.03, -0.15, 0.17))
  }
  // Every dream has at least one real emergency. This is a drill, not a forecast.
  const [must] = r.shuffle<EventId>(['layoff', 'hospital'])
  const rest = r.shuffle((['layoff', 'hospital', 'wedding', 'crash', 'bonus', 'cousin', 'scooter', 'rent'] as EventId[]).filter((e) => e !== must)).slice(0, 5)
  const months = r.shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9]).slice(0, 6).sort((a, b) => a - b)
  const order = r.shuffle([must, ...rest])
  // A layoff late in December would teach nothing, so it lands in the first half.
  const at = order.indexOf('layoff')
  if (at > 2) [order[at], order[1]] = [order[1], order[at]]
  const events: Year['events'] = {}
  months.forEach((m, i) => { events[m] = order[i] })
  const crash = months.find((m) => events[m] === 'crash')
  if (crash !== undefined) { sip[crash] = -0.15; stocks[crash] = -0.28 }
  return { seed, sip, stocks, events, cousinWins: r.next() < 0.12 }
}

export interface Flows {
  salary: number; epf: number; bills: number; events: number; premiums: number
  loanInterest: number; cardInterest: number; growth: number; cousin: number
}
export interface Option { id: string; label: string; note: string; cost: number }
export interface EventCard { id: EventId; title: string; body: string; options: Option[] }
export interface MonthReport { index: number; salary: number; growth: number; soldInvestments: number; cousinPaid?: number; event?: EventCard }

export class DreamRun {
  town: Town
  index = -1
  /** Month the card limit was blown, or null while the town stands. */
  fellAt: number | null = null
  choices: Choices = {}
  forcedSales = 0
  salaryNow: number
  jobless = 0
  /** Fraction of salary paid next month, e.g. after unpaid leave. */
  private nextPay = 1
  private rent: number
  private cousinStake = 0
  private cousinDue = -1
  private card?: EventCard
  readonly opening: Town
  readonly flows: Flows = { salary: 0, epf: 0, bills: 0, events: 0, premiums: 0, loanInterest: 0, cardInterest: 0, growth: 0, cousin: 0 }

  constructor(start: Town, readonly month: Month, readonly setup: Setup, readonly year: Year) {
    this.opening = { ...start }
    this.town = { ...start }
    this.salaryNow = month.salary
    this.rent = this.bill('rent')
  }

  private bill(id: string) { return this.month.bills.filter((b) => b.id === id).reduce((s, b) => s + b.amount, 0) }
  get regularBills() {
    return this.rent + this.month.bills.filter((b) => b.expected && b.id !== 'emi' && b.id !== 'rent').reduce((s, b) => s + b.amount, 0)
  }
  get over() { return this.fellAt !== null || (this.index >= 11 && !this.card) }

  /** Cash first, then investments sold in a hurry, then the credit card. EPF stays locked. */
  private pay(amount: number) {
    let left = amount
    for (const k of ['chowk', 'wall', 'stocks', 'sip', 'vault'] as const) {
      const take = Math.min(this.town[k], left)
      this.town[k] -= take
      left -= take
      if (k !== 'chowk' && k !== 'wall') this.forcedSales += take
    }
    this.town.card += left
  }

  /** Tells the player where the money for an option would come from. */
  funding(cost: number) {
    const t = this.town
    if (cost <= t.chowk) return 'Paid from the Chowk'
    if (cost <= t.chowk + t.wall) return 'Breaks into the Wall'
    const all = t.chowk + t.wall + t.stocks + t.sip + t.vault
    if (cost <= all) return 'Forces you to sell investments'
    const card = t.card + cost - all
    return card > CARD_LIMIT ? 'Blows past your card limit' : 'Lands on the credit card'
  }

  private invest(plan: PlanId) {
    let spare = Math.max(0, this.town.chowk - FLOAT)
    if (this.town.card > 0) {
      const repay = Math.min(this.town.card, spare)
      this.town.card -= repay
      this.town.chowk -= repay
      spare -= repay
    }
    const parts = Object.entries(PLANS[plan].split) as [PlanId, number][]
    let left = spare
    parts.forEach(([to, share], i) => {
      const amt = i === parts.length - 1 ? left : Math.round(spare * share)
      left -= amt
      this.put(to, amt)
    })
  }
  private put(to: PlanId, amt: number) {
    this.town.chowk -= amt
    if (to !== 'prepay') { this.town[to] += amt; return }
    const hit = Math.min(amt, this.town.loan)
    this.town.loan -= hit
    this.town.sip += amt - hit // nothing left to shoot at
  }

  nextMonth(): MonthReport {
    if (this.card) throw new Error('Answer the event first')
    if (this.over) throw new Error('The year is over')
    const i = ++this.index
    const { town: t, flows: f, month: m, year: y } = this
    const soldBefore = this.forcedSales

    const interest = Math.round(t.card * CARD_MONTHLY_RATE)
    t.card += interest
    f.cardInterest += interest

    const gSip = Math.round(t.sip * y.sip[i])
    const gStocks = Math.round(t.stocks * y.stocks[i])
    const gEpf = Math.round((t.epf * m.epfAnnualRate) / 12)
    const gVault = Math.round(t.vault * m.vaultReturn)
    t.sip += gSip; t.stocks += gStocks; t.epf += gEpf; t.vault += gVault
    f.growth += gSip + gStocks + gEpf + gVault

    let salary = 0
    if (this.jobless > 0) this.jobless--
    else {
      salary = Math.round(this.salaryNow * this.nextPay)
      const epf = m.salary > 0 ? Math.round(m.epfContribution * (salary / m.salary)) : 0
      this.nextPay = 1
      t.chowk += salary; t.epf += epf
      f.salary += salary; f.epf += epf
    }

    let cousinPaid: number | undefined
    if (i === this.cousinDue) {
      cousinPaid = y.cousinWins ? this.cousinStake * 2 : 0
      t.chowk += cousinPaid
      f.cousin += cousinPaid
    }

    if (this.setup.insured) { this.pay(PREMIUM); f.premiums += PREMIUM }
    this.pay(this.regularBills)
    f.bills += this.regularBills
    if (t.loan > 0) {
      const li = Math.round((t.loan * m.loanAnnualRate) / 12)
      const emi = Math.min(this.bill('emi'), t.loan + li)
      this.pay(emi)
      t.loan -= emi - li
      f.loanInterest += li
    }
    this.invest(this.setup.plan)
    this.checkFall()

    const id = y.events[i]
    if (id && this.fellAt === null) this.card = this.cardFor(id)
    return { index: i, salary, growth: gSip + gStocks, soldInvestments: this.forcedSales - soldBefore, cousinPaid, event: this.card }
  }

  private checkFall() { if (this.town.card > CARD_LIMIT) this.fellAt = this.index }

  private cardFor(id: EventId): EventCard {
    const o = (id: string, label: string, note: string, cost = 0): Option => ({ id, label, note, cost })
    const t = this.town
    switch (id) {
      case 'layoff': return { id, title: 'The train is cancelled', body: 'Your company is "restructuring". HR has sent a very sad emoji.', options: [
        o('quick', 'Take the first offer', `1 month without pay, then ${rupees(Math.round(this.salaryNow * 0.85))} a month`),
        o('hold', 'Hold out for a good job', '4 months without pay, then your full salary')] }
      case 'hospital': return this.setup.insured
        ? { id, title: 'Hospital in the family', body: 'The bill is ₹2,40,000. Then you remember the card in your wallet.', options: [o('cover', 'Show the health card', 'Your share is ₹12,000', 12000)] }
        : { id, title: 'Hospital in the family', body: 'Everyone will be fine. The bill will not. You have no health cover.', options: [
          o('private', 'Private hospital', '₹2,40,000, back at work tomorrow', 240000),
          o('trust', 'Trust hospital', '₹1,10,000, and half of next month\'s pay lost to unpaid leave', 110000)] }
      case 'wedding': return { id, title: "Cousin's wedding season", body: 'Four functions, three outfits, one of you.', options: [
        o('full', 'Attend like a film star', '₹60,000', 60000),
        o('modest', 'One outfit, all the food', '₹20,000', 20000),
        o('skip', 'Send a lifafa and a warm voice note', '₹2,000', 2000)] }
      case 'crash': return { id, title: 'Bull Towers is shaking', body: 'Stocks fell 28% and mutual funds 15% this month. Stock Bro has gone very quiet.', options: [
        o('hold', 'Do nothing. Drink chai.', 'Your investments stay where they are'),
        ...(t.stocks > 0 ? [o('sell', 'Sell all stocks', `${rupees(t.stocks)} moves to the Wall`)] : []),
        ...(t.chowk + t.wall >= 20000 ? [o('buy', 'Buy the dip', '₹20,000 of cash moves into stocks')] : [])] }
      case 'bonus': return { id, title: 'Surprise bonus: ₹80,000', body: 'The train has an extra coach today.', options: [
        o('wall', 'Straight to the Wall', '₹80,000 to the emergency fund'),
        o('cannon', 'Load the Cannon', `${rupees(Math.min(80000, t.loan))} off the loan`),
        o('goa', 'Goa', '₹60,000 of memories, ₹20,000 to the Wall')] }
      case 'cousin': return { id, title: 'A cousin with a "guaranteed" crypto tip', body: 'Doubles in two months, says a person who still owes you ₹500.', options: [
        o('no', 'Leave the family group', 'Costs you one awkward Diwali'),
        o('small', 'Put in ₹10,000', 'Might double. Might vanish.', 10000),
        o('big', 'Put in ₹50,000', 'Might double. Might vanish.', 50000)] }
      case 'scooter': return { id, title: 'The scooter has died', body: 'It coughed twice, looked at you, and was gone.', options: [
        o('repair', 'Repair it', '₹9,000', 9000),
        o('new', 'Buy a new one', '₹90,000', 90000)] }
      case 'rent': return { id, title: 'Rent Rakshas wants more', body: 'He has "checked the market". The tap still leaks.', options: [
        o('stay', 'Pay the new rent', `₹4,000 more every month (${rupees(4000 * (11 - this.index))} by December)`),
        o('move', 'Move out', '₹25,000 once, same rent as before', 25000)] }
    }
  }

  choose(optionId: string) {
    const card = this.card
    const opt = card?.options.find((x) => x.id === optionId)
    if (!card || !opt) throw new Error(`No such choice: ${optionId}`)
    const { town: t, flows: f } = this
    this.choices[card.id] = optionId
    this.card = undefined
    const spend = (n: number) => { this.pay(n); f.events += n }
    switch (`${card.id}:${optionId}`) {
      case 'layoff:quick': this.jobless = 1; this.salaryNow = Math.round(this.salaryNow * 0.85); break
      case 'layoff:hold': this.jobless = 4; break
      case 'hospital:trust': spend(110000); this.nextPay = 0.5; break
      case 'crash:sell': t.wall += t.stocks; t.stocks = 0; break
      case 'crash:buy': {
        const fromChowk = Math.min(t.chowk, 20000)
        t.chowk -= fromChowk; t.wall -= 20000 - fromChowk; t.stocks += 20000
        break
      }
      case 'bonus:wall': t.wall += 80000; f.salary += 80000; break
      case 'bonus:cannon': t.chowk += 80000; f.salary += 80000; this.put('prepay', 80000); break
      case 'bonus:goa': t.wall += 20000; f.salary += 80000; f.events += 60000; break
      case 'cousin:small':
      case 'cousin:big':
        this.pay(opt.cost); f.cousin -= opt.cost
        this.cousinStake = opt.cost; this.cousinDue = this.index + 2
        break
      case 'rent:stay': this.rent += 4000; break
      default: if (opt.cost) spend(opt.cost)
    }
    this.checkFall()
  }
}

/** Plays a whole year with decisions already made. Falls back to the first option. */
export function simulate(start: Town, month: Month, setup: Setup, year: Year, choices: Choices) {
  const run = new DreamRun(start, month, setup, year)
  while (!run.over) {
    const { event } = run.nextMonth()
    if (event) run.choose((event.options.find((o) => o.id === choices[event.id]) ?? event.options[0]).id)
  }
  return run
}

export interface Lesson { title: string; body: string; delta: number; saved: boolean }
export interface Verdict {
  fell: boolean
  headline: string
  deck: string
  lessons: Lesson[]
  ledger: { label: string; amount: number }[]
  opening: number
  closing: number
}

export function judge(run: DreamRun): Verdict {
  const { opening, month, setup, year, choices, flows: f } = run
  const mine = netWorth(run.town)
  const fell = run.fellAt !== null
  const met = (e: EventId) => choices[e] !== undefined

  // Only decisions that were knowable at the time. "You should have bought the dip" is luck, not advice.
  const tries: { title: string; when: boolean; setup?: Partial<Setup>; choices?: Choices }[] = [
    { title: 'No health cover', when: !setup.insured && met('hospital'), setup: { insured: true } },
    { title: 'A thin Wall', when: setup.plan !== 'wall' && (fell || run.forcedSales > 0 || f.cardInterest > 0), setup: { plan: 'wall' } },
    { title: 'The private hospital', when: choices.hospital === 'private', choices: { hospital: 'trust' } },
    { title: "The cousin's tip", when: choices.cousin === 'small' || choices.cousin === 'big', choices: { cousin: 'no' } },
    { title: 'The film star wedding', when: choices.wedding === 'full', choices: { wedding: 'modest' } },
    { title: 'Goa', when: choices.bonus === 'goa', choices: { bonus: 'wall' } },
    { title: 'The new scooter', when: choices.scooter === 'new', choices: { scooter: 'repair' } },
    { title: 'Holding out for a better job', when: choices.layoff === 'hold', choices: { layoff: 'quick' } },
    { title: 'Taking the first offer', when: choices.layoff === 'quick', choices: { layoff: 'hold' } },
    { title: 'Paying the higher rent', when: choices.rent === 'stay', choices: { rent: 'move' } },
    { title: 'Moving house', when: choices.rent === 'move', choices: { rent: 'stay' } },
  ]
  const fix: Record<string, string> = {
    'No health cover': `With health cover at ${rupees(PREMIUM)} a month`,
    'A thin Wall': 'With the "Wall first" plan',
    'The private hospital': 'At the trust hospital',
    "The cousin's tip": 'If you had left the family group',
    'The film star wedding': 'With one outfit and all the food',
    'Goa': 'If the bonus had gone to the Wall',
    'The new scooter': 'With a repair instead',
    'Holding out for a better job': 'If you had taken the first offer',
    'Taking the first offer': 'If you had held out',
    'Paying the higher rent': 'If you had moved',
    'Moving house': 'If you had stayed',
  }
  const lessons = tries.filter((x) => x.when).flatMap((x): Lesson[] => {
    const alt = simulate(opening, month, { ...setup, ...x.setup }, year, { ...choices, ...x.choices })
    const delta = netWorth(alt.town) - mine
    const how = fix[x.title]
    if (fell) {
      if (alt.fellAt === null) return [{ title: x.title, body: `${how}, the town would have made it to December.`, delta, saved: true }]
      const longer = alt.fellAt - run.fellAt!
      return longer > 0 ? [{ title: x.title, body: `${how}, the town would have lasted ${longer} more month${longer > 1 ? 's' : ''}.`, delta: longer, saved: false }] : []
    }
    if (alt.fellAt !== null || delta < 1000) return []
    return [{ title: x.title, body: `${how}, you would have ended the year ${rupees(delta)} better off.`, delta, saved: false }]
  }).sort((a, b) => Number(b.saved) - Number(a.saved) || b.delta - a.delta).slice(0, 3)

  let headline: string
  let deck: string
  if (fell) {
    headline = `Town Falls in ${MONTHS[run.fellAt!]}! Mayor Wakes Up Sweating`
    deck = `The credit card went past its ${rupees(CARD_LIMIT)} limit. Good news: it was only a dream.`
  } else if (run.town.card > 0) {
    headline = 'Town Still Standing, Mostly on Credit'
    deck = `December arrived with ${rupees(run.town.card)} unpaid on the card.`
  } else if (run.forcedSales > 0) {
    headline = 'Town Survives by Selling the Furniture'
    deck = `You had to sell ${rupees(run.forcedSales)} of investments in a hurry to pay bills.`
  } else {
    headline = 'Disaster After Disaster, Town Barely Notices'
    deck = 'Every shock was paid for in cash. SIP Aunty nodded, once.'
  }

  return {
    fell, headline, deck, lessons,
    ledger: [
      { label: 'Salary and bonus', amount: f.salary },
      { label: 'EPF contributions', amount: f.epf },
      { label: 'Regular bills', amount: -f.bills },
      { label: 'Life events', amount: -f.events },
      { label: 'Health cover', amount: -f.premiums },
      { label: 'Loan interest', amount: -f.loanInterest },
      { label: 'Card interest', amount: -f.cardInterest },
      { label: "The cousin's tip", amount: f.cousin },
      { label: 'Investment and EPF growth', amount: f.growth },
    ].filter((l) => l.amount !== 0),
    opening: netWorth(opening),
    closing: mine,
  }
}

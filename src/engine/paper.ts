import { rupees, signed } from './format'
import { monthsOfCover, netWorth } from './month'
import type { MonthResult } from './types'

export interface Paper {
  headline: string
  deck: string
  stories: { title: string; body: string }[]
  ledger: { label: string; amount: number }[]
  opening: number
  closing: number
}

export function writePaper(r: MonthResult): Paper {
  const { closing, allocation: a, growth: g, month } = r
  const fromWall = r.attacks.reduce((s, x) => s + x.fromWall, 0)
  const delivery = r.attacks.find((x) => x.bill.id === 'delivery')
  const surprises = r.attacks.filter((x) => !x.bill.expected)
  const surprise = surprises.reduce((s, x) => s + x.paid, 0)
  const cover = monthsOfCover(closing.wall, month).toFixed(1)
  const invested = a.sip + a.stocks

  let headline: string
  let deck: string
  if (closing.card > 0) {
    headline = 'Mayor Swipes Card, Hopes Nobody Noticed'
    deck = `The Chowk and the Wall both ran dry. ${rupees(closing.card)} went on credit.`
  } else if (fromWall > 0) {
    headline = 'Wall Breached! Mayor Blames Wedding Season'
    deck = `Monsters found an empty Chowk and took ${rupees(fromWall)} from the emergency fund.`
  } else if (a.prepay >= 10000) {
    headline = 'EMI-zilla Seen Limping, Asks for a Chair'
    deck = `${rupees(a.prepay)} of cannon fire landed on the loan itself.`
  } else if (closing.chowk >= 15000) {
    headline = 'Citizens Found Napping at Chowk; Rat Delighted'
    deck = `${rupees(closing.chowk)} survived the night with nothing to do.`
  } else if (invested >= 10000) {
    headline = 'SIP Aunty Adds Another Floor, Refuses Interview'
    deck = `${rupees(invested)} went into investments and every bill was still paid.`
  } else {
    headline = 'Town Survives Night, Chai Stall Never Closed'
    deck = `Every bill was paid and ${rupees(closing.chowk)} is still standing at the Chowk.`
  }

  const stories: Paper['stories'] = []
  if (surprise > 0)
    stories.push({
      title: 'Scouts "Did Not See Baraat Coming"',
      body: `A cousin's wedding cost ${rupees(surprise)} that was in nobody's forecast. The band played on.`,
    })
  if (a.prepay > 0)
    stories.push({
      title: 'Cannon Report',
      body: `Paying ${rupees(a.prepay)} extra saves about ${rupees(r.prepay.interestSaved)} in future interest` +
        (r.prepay.monthsSaved > 0
          ? ` and ends the loan ${r.prepay.monthsSaved} month${r.prepay.monthsSaved > 1 ? 's' : ''} sooner.`
          : '.'),
    })
  stories.push({
    title: g.stocks < 0 ? 'Stock Bro Crying at Chai Stall' : 'Stock Bro Buys Everyone Chai',
    body: `Bull Towers moved ${signed(g.stocks)} this month. SIP Niwas moved ${signed(g.sip)}. EPF Uncle earned ${signed(g.epf)} and would like you to know he did it sitting down.`,
  })
  stories.push({
    title: 'Wall Inspection',
    body: `The emergency fund covers ${cover} months of bills. ${Number(cover) < 3 ? 'The inspector sighed for a long time.' : 'The inspector knocked twice and nodded.'}`,
  })
  if (closing.chowk > 0)
    stories.push({
      title: 'Rat Watch',
      body: `Prices rose, so the ${rupees(closing.chowk)} idling at the Chowk buys about ${rupees(r.idleErosion)} less than last month. The balance itself has not changed.`,
    })
  if (delivery)
    stories.push({
      title: 'Kitchen Still Unopened',
      body: `The Delivery Swarm collected ${rupees(delivery.paid)}. The gas stove has filed a missing person report.`,
    })

  return {
    headline, deck, stories,
    ledger: [
      { label: 'Salary', amount: month.salary },
      { label: 'EPF contribution', amount: month.epfContribution },
      { label: 'Bills and spending', amount: -r.spending },
      { label: 'Loan interest', amount: -r.loanInterest },
      { label: 'Investment and EPF growth', amount: g.sip + g.stocks + g.epf },
    ],
    opening: netWorth(r.opening),
    closing: netWorth(closing),
  }
}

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
  // Only new debt is news. A balance carried over from before gets its own small story.
  const borrowed = closing.card - r.opening.card
  const ranDry = r.attacks.some((x) => x.onCard > 0)
  // Headlines judge amounts against this salary, not a fixed number.
  const big = Math.max(1000, month.salary * 0.1)
  const wedding = surprises.some((x) => /wedding|baraat|shaadi/i.test(x.bill.name))

  let headline: string
  let deck: string
  if (borrowed > 0) {
    headline = 'Mayor Swipes Card, Hopes Nobody Noticed'
    deck = ranDry ? `The Chowk and the Wall both ran dry. ${rupees(borrowed)} went on credit.` : `The card is owed ${rupees(borrowed)} more than last month.`
  } else if (fromWall > 0) {
    headline = `Wall Breached! Mayor Blames ${wedding ? 'Wedding Season' : 'Everyone Else'}`
    deck = `Monsters found an empty Chowk and took ${rupees(fromWall)} from the emergency fund.`
  } else if (a.prepay >= big) {
    headline = 'EMI-zilla Seen Limping, Asks for a Chair'
    deck = `${rupees(a.prepay)} of cannon fire landed on the loan itself.`
  } else if (closing.chowk >= big * 1.7) {
    headline = 'Citizens Found Napping at Chowk; Rat Delighted'
    deck = `${rupees(closing.chowk)} survived the night with nothing to do.`
  } else if (invested >= big) {
    headline = 'SIP Aunty Adds Another Floor, Refuses Interview'
    deck = `${rupees(invested)} went into investments and every bill was still paid.`
  } else {
    headline = 'Town Survives Night, Chai Stall Never Closed'
    deck = `Every bill was paid and ${rupees(closing.chowk)} is still standing at the Chowk.`
  }

  const stories: Paper['stories'] = []
  if (surprise > 0)
    stories.push({
      title: `Scouts "Did Not See ${wedding ? 'Baraat' : 'It'} Coming"`,
      body: `${surprises.map((x) => x.bill.name).join(', ')} cost ${rupees(surprise)} that was in nobody's forecast.${wedding ? ' The band played on.' : ''}`,
    })
  if (closing.card > 0 && borrowed <= 0)
    stories.push({
      title: 'Card Vampire Still at the Gate',
      body: `${rupees(closing.card)} from earlier is still unpaid on the credit card${borrowed < 0 ? `, down ${rupees(-borrowed)} this month` : ''}. Card interest is usually the costliest kind.`,
    })
  if (a.prepay > 0)
    stories.push({
      title: 'Cannon Report',
      body: `Paying ${rupees(a.prepay)} extra saves about ${rupees(r.prepay.interestSaved)} in future interest` +
        (r.prepay.monthsSaved > 0
          ? ` and ends the loan ${r.prepay.monthsSaved} month${r.prepay.monthsSaved > 1 ? 's' : ''} sooner.`
          : '.'),
    })
  if (r.unexplained !== 0)
    stories.push(r.unexplained < 0
      ? { title: 'Money Missing; Cow Questioned', body: `${rupees(-r.unexplained)} left town without telling anyone. Small spends usually turn out to be the culprit.` }
      : { title: 'Mystery Money Found', body: `${rupees(r.unexplained)} more than the books expected. The mayor is not asking questions.` })
  const moved = [
    closing.stocks > 0 || g.stocks ? `Bull Towers moved ${signed(g.stocks)} this month.` : '',
    closing.sip > 0 || g.sip ? `SIP Niwas moved ${signed(g.sip)}.` : '',
    g.vault ? `Gold Dadi's vault moved ${signed(g.vault)}.` : '',
    g.epf > 0 ? `EPF Uncle earned ${signed(g.epf)} and would like you to know he did it sitting down.` : '',
  ].filter(Boolean)
  if (moved.length)
    stories.push({
      title: g.stocks < 0 ? 'Stock Bro Crying at Chai Stall' : g.stocks > 0 ? 'Stock Bro Buys Everyone Chai' : 'Quiet Day at the Exchange',
      body: moved.join(' '),
    })
  stories.push({
    title: 'Wall Inspection',
    body: `The emergency fund covers ${cover} months of bills. ${Number(cover) < 3 ? 'The inspector sighed for a long time.' : 'The inspector knocked twice and nodded.'}`,
  })
  if (closing.chowk > 0)
    stories.push({
      title: 'Rat Watch',
      body: `At ${Math.round(month.inflationAnnualRate * 100)}% yearly inflation, the ${rupees(closing.chowk)} idling at the Chowk buys about ${rupees(r.idleErosion)} less than last month. The balance itself has not changed.`,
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
      { label: 'Investment and EPF growth', amount: g.sip + g.stocks + g.epf + g.vault },
      ...(r.unexplained ? [{ label: 'Unexplained', amount: r.unexplained }] : []),
    ],
    opening: netWorth(r.opening),
    closing: netWorth(closing),
  }
}

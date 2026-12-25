import type { BillId } from '../engine/types'
import type { Post } from '../game/crowd'
import { open } from './open'
import { MONSTERS, PLACES } from './places'

export type Art = Partial<Record<Post | BillId, string>>

const item = (art: string | undefined, title: string, sub: string, body: string) =>
  `<li><span class="pic">${art ? `<img src="${art}" alt="">` : ''}</span><div><b>${title}</b>${sub ? `<small>${sub}</small>` : ''}<p>${body}</p></div></li>`

const pages = (art: Art, tour: boolean): [string, string][] => [
  ['How to play', `
    <p class="lead">Your town is your money. Each little person is a bit of it. You play one month at a time, in four steps.</p>
    <ol class="how">
      <li><b>Payday</b><p>A train brings your salary to the Chowk, your bank account.</p></li>
      <li><b>Plan</b><p>Send money to work: savings, investments or your loan. In a practice month, pick a plan with one tap, or tap a building to send more. In a real month, enter what you truly did.</p></li>
      <li><b>Night</b><p>Bills come as monsters. They take from your bank first, then your emergency fund, then your credit card. Tap each one to throw chappals and knock it out before it reaches the Chowk. If you paid extra on your loan, tap to fire the Cannon too.</p></li>
      <li><b>Morning</b><p>The newspaper shows where every rupee went.</p></li>
    </ol>
    <p><b>Fighting well:</b> the head counts double, hits in a row are worth more, and a miss starts the count again. The Wall gives you Brick rain, SIP Niwas a Chappal storm and Bull Towers a Bull run, which can be huge or useless. Money in the building gives one use, and sending more that month gives two.</p>
    <p>Laddoos and stars are only points, to spend in the laddoo shop. Beaten or not, a bill takes exactly what it costs.</p>
    <p><b>How to do well:</b> leave enough at the Chowk for the bills, build a thick Wall for surprises, and put the rest to work.</p>
    ${tour ? '<button class="go" value="tour">Show me with a practice month</button>' : ''}`],
  ['Buildings', `<p class="lead">Every building is a kind of money. The bigger it is, the more it holds. Tap any of them in the town.</p>
    <ul class="things">${(Object.keys(PLACES) as Post[]).map((k) => item(art[k], PLACES[k].plain, PLACES[k].name, PLACES[k].what)).join('')}</ul>`],
  ['Monsters', `<p class="lead">Every monster is a bill, and each has its own trick. Knock them out for laddoos. The bill still gets paid.</p>
    <ul class="things">${(Object.keys(MONSTERS) as BillId[]).map((k) => item(art[k], MONSTERS[k].name, '', `${MONSTERS[k].what} <b class="trick">Trick:</b> ${MONSTERS[k].trick}`)).join('')}</ul>`],
  ['Your own money', `
    <p class="lead">The town becomes a real money diary once you put your own numbers in.</p>
    <ol class="how">
      <li><b>Set up once</b><p>Open Town Hall and answer four short questions: what you earn, have, owe and spend. Rough numbers are fine.</p></li>
      <li><b>Play each month after it ends</b><p>Keep your bank app handy. Enter what really came in, went out and got invested.</p></li>
      <li><b>Check your balances</b><p>In the morning, type what each account really says. Growth and forgotten spending show up by themselves.</p></li>
      <li><b>Look back</b><p>The Ledger keeps every month. Made a mistake? Undo the last month there.</p></li>
    </ol>
    <p><b>Privacy:</b> your numbers stay in this browser and are never sent anywhere. Clearing browser data deletes them, so download a backup now and then.</p>`],
  ['More to do', `<ul class="things words">
    <li><div><b>Daily fight</b><p>Five monsters and a new twist every day, in about a minute. Finish it daily to build a streak: the bonus grows for a week. Trying again pays only if you beat your score.</p></div></li>
    <li><div><b>Laddoo shop</b><p>Spend the laddoos you win on things to throw, saris for SIP Aunty and decorations for the town. They are only for show, and cannot be bought with real money.</p></div></li>
    <li><div><b>Dream Town</b><p>A wild year in about a minute, on a copy of your town. Choose what to do when life happens, then see which choice mattered most. Your real numbers never change.</p></div></li>
    <li><div><b>Time travel</b><p>Slide up to 30 years ahead. Change a habit and watch the town grow or shrink. It is a rough guess, not a promise.</p></div></li>
    <li><div><b>Badges</b><p>For steady habits, never for luck.</p></div></li>
    <li><div><b>Ledger</b><p>Every month you have played, in exact rupees.</p></div></li></ul>`],
  ['Money words', `<ul class="things words">${([
    ['Net worth', 'Everything you have, minus everything you owe.'],
    ['EMI', 'The fixed amount you pay on a loan each month. Part is interest, the rest shrinks the loan.'],
    ['Prepayment', 'Paying extra on a loan, on top of the EMI.'],
    ['SIP', 'Putting a fixed amount into a mutual fund every month.'],
    ['Emergency fund', 'Money you can reach quickly when something goes wrong. The town measures it in months of bills.'],
    ['EPF', 'Retirement savings cut from your salary, with your employer adding to it.'],
    ['PPF and NPS', 'Long-term savings you open and pay into yourself.'],
    ['Unexplained', 'The gap between what the town expected in your bank and what is really there.'],
  ]).map(([a, b]) => `<li><div><b>${a}</b><p>${b}</p></div></li>`).join('')}</ul>`],
]

/** The guide book. `tour` offers the practice month, which only makes sense from the menu. */
export const guide = (art: Art, tour: boolean) => {
  const all = pages(art, tour)
  return open<'close' | 'tour'>('guide', `
    <header><h2>Guide</h2><button class="shut" value="close" aria-label="Close the guide">×</button></header>
    <div class="tabs" role="tablist">${all.map(([t], i) => `<button type="button" role="tab" id="tab${i}" aria-controls="page" data-tab="${i}">${t}</button>`).join('')}</div>
    <div id="page" role="tabpanel" tabindex="0"></div>`, {
    init: (d) => {
      const tabs = [...d.querySelectorAll<HTMLElement>('[data-tab]')]
      const page = d.querySelector<HTMLElement>('#page')!
      const show = (i: number) => {
        tabs.forEach((t, j) => { t.setAttribute('aria-selected', String(i === j)); t.tabIndex = i === j ? 0 : -1 })
        page.setAttribute('aria-labelledby', `tab${i}`)
        page.innerHTML = all[i][1]
        page.scrollTop = 0
        tabs[i].scrollIntoView({ inline: 'center', block: 'nearest' })
      }
      tabs.forEach((t, i) => {
        t.addEventListener('click', () => show(i))
        t.addEventListener('keydown', (e) => {
          const to = e.key === 'ArrowRight' ? i + 1 : e.key === 'ArrowLeft' ? i - 1 : -1
          if (tabs[to]) { show(to); tabs[to].focus() }
        })
      })
      show(0)
    },
  })
}

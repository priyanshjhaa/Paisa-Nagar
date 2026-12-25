import { rupees, signed } from '../engine/format'
import { PLANS, PREMIUM, type DreamRun, type EventCard, type PlanId, type Setup, type Verdict } from '../engine/dream'
import type { Paper } from '../engine/paper'

/** Shows a dialog and resolves with the value of the button that closed it. */
function open<T extends string>(cls: string, html: string, read?: (d: HTMLDialogElement) => void) {
  const d = document.createElement('dialog')
  d.className = cls
  d.innerHTML = html
  d.addEventListener('cancel', (e) => e.preventDefault())
  document.body.append(d)
  d.showModal()
  d.scrollTop = 0 // focusing the button would otherwise skip the headline
  return new Promise<T>((done) => {
    d.addEventListener('click', (e) => {
      const b = (e.target as HTMLElement).closest<HTMLButtonElement>('button[value]')
      if (!b) return
      read?.(d)
      d.close()
      d.remove()
      done(b.value as T)
    })
  })
}

const ledger = (caption: string, first: string, last: string, v: { opening: number; closing: number; ledger: { label: string; amount: number }[] }) => `
  <table>
    <caption>${caption}</caption>
    <tr><th scope="row">${first}</th><td>${rupees(v.opening)}</td></tr>
    ${v.ledger.map((l) => `<tr><th scope="row">${l.label}</th><td class="${l.amount < 0 ? 'neg' : ''}">${signed(l.amount)}</td></tr>`).join('')}
    <tr class="total"><th scope="row">${last}</th><td>${rupees(v.closing)}</td></tr>
  </table>`

export const intro = () => open<'real' | 'dream'>('intro', `
  <h1 lang="hi">पैसा नगर</h1>
  <p class="sub">You are the mayor. Your money lives here.</p>
  <ol>
    <li><b>Day</b> The salary train arrives. Send citizens to work.</li>
    <li><b>Night</b> Your bills attack. They eat from the Chowk first, then smash the Wall.</li>
    <li><b>Morning</b> The Paisa Times prints everything.</li>
  </ol>
  <button class="go" value="real">Blow the whistle</button>
  <button class="alt" value="dream">Dream Town: survive a bad year</button>
  <small>This town uses made-up numbers.</small>`)

export const newspaper = (p: Paper, month: string) => open<'real' | 'dream'>('paper', `
  <header><span>${month} edition</span><h1>The Paisa Times</h1><span>Price: one chai</span></header>
  <h2>${p.headline}</h2>
  <p class="deck">${p.deck}</p>
  <div class="cols">${p.stories.map((s) => `<article><h3>${s.title}</h3><p>${s.body}</p></article>`).join('')}</div>
  ${ledger('The month in exact rupees', 'Net worth at the start', 'Net worth now', p)}
  <div class="choices"><button class="go" value="dream">Dream about next year</button>
  <button class="alt" value="real">Play this month again</button></div>`)

export async function dreamSetup(previous: Setup) {
  const setup = { ...previous }
  await open('bed', `
    <h2>Dream Town</h2>
    <p>One year in about a minute, on a copy of your town. Real life usually spreads this much drama over several years.</p>
    <fieldset><legend>Each month, spare money goes to</legend>
      ${(Object.keys(PLANS) as PlanId[]).map((k) => `<label><input type="radio" name="plan" value="${k}" ${k === previous.plan ? 'checked' : ''}><span><b>${PLANS[k].name}</b>${PLANS[k].note}</span></label>`).join('')}
    </fieldset>
    <label class="cover"><input type="checkbox" name="cover" ${previous.insured ? 'checked' : ''}><span><b>Buy health cover</b>${rupees(PREMIUM)} a month</span></label>
    <button class="go" value="sleep">Fall asleep</button>`, (d) => {
    setup.plan = d.querySelector<HTMLInputElement>('[name=plan]:checked')!.value as PlanId
    setup.insured = d.querySelector<HTMLInputElement>('[name=cover]')!.checked
  })
  return setup
}

export const eventCard = (card: EventCard, run: DreamRun, month: string) => open('event', `
  <small>${month}</small>
  <h2>${card.title}</h2>
  <p>${card.body}</p>
  ${card.options.map((o) => `<button value="${o.id}"><b>${o.label}</b><span>${o.note}</span>${o.cost ? `<em>${run.funding(o.cost)}</em>` : ''}</button>`).join('')}`)

export const verdict = (v: Verdict) => open<'same' | 'new' | 'real'>('paper dreamt', `
  <header><span>Printed in your sleep</span><h1>The Dream Times</h1><span>Price: one nap</span></header>
  <h2>${v.headline}</h2>
  <p class="deck">${v.deck}</p>
  <section class="lessons"><h3>${v.fell ? 'What sank you' : 'What cost you'}</h3>
    ${v.lessons.length
      ? `<ol>${v.lessons.map((l) => `<li><b>${l.title}.</b> ${l.body}</li>`).join('')}</ol><p class="fine">Worked out by replaying this exact year with only that one thing changed.</p>`
      : `<p>${v.fell ? 'No single change would have saved this town. It needed several, or a kinder year.' : 'No single different decision would have made a real difference. Well played, Mayor.'}</p>`}
  </section>
  ${ledger('The dream in exact rupees', 'Net worth in January', v.fell ? 'Net worth when it fell' : 'Net worth in December', v)}
  <div class="choices"><button class="go" value="same">Same year, better choices</button>
  <button class="alt" value="new">Dream a new year</button>
  <button class="alt" value="real">Wake up</button></div>`)

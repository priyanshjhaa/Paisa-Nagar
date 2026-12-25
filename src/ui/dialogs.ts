import { rupees, signed } from '../engine/format'
import type { Paper } from '../engine/paper'

function open(cls: string, html: string) {
  const d = document.createElement('dialog')
  d.className = cls
  d.innerHTML = html
  d.addEventListener('cancel', (e) => e.preventDefault())
  document.body.append(d)
  d.showModal()
  d.scrollTop = 0 // focusing the button would otherwise skip the headline
  return new Promise<void>((done) => {
    d.querySelector('button')!.addEventListener('click', () => { d.close(); d.remove(); done() })
  })
}

export const intro = () => open('intro', `
  <h1 lang="hi">पैसा नगर</h1>
  <p class="sub">You are the mayor. Your money lives here.</p>
  <ol>
    <li><b>Day</b> The salary train arrives. Send citizens to work.</li>
    <li><b>Night</b> Your bills attack. They eat from the Chowk first, then smash the Wall.</li>
    <li><b>Morning</b> The Paisa Times prints everything.</li>
  </ol>
  <button class="go">Blow the whistle</button>
  <small>This town uses made-up numbers.</small>`)

export const newspaper = (p: Paper, month: string) => open('paper', `
  <header><span>${month} edition</span><h1>The Paisa Times</h1><span>Price: one chai</span></header>
  <h2>${p.headline}</h2>
  <p class="deck">${p.deck}</p>
  <div class="cols">${p.stories.map((s) => `<article><h3>${s.title}</h3><p>${s.body}</p></article>`).join('')}</div>
  <table>
    <caption>The month in exact rupees</caption>
    <tr><th scope="row">Net worth at the start</th><td>${rupees(p.opening)}</td></tr>
    ${p.ledger.map((l) => `<tr><th scope="row">${l.label}</th><td class="${l.amount < 0 ? 'neg' : ''}">${signed(l.amount)}</td></tr>`).join('')}
    <tr class="total"><th scope="row">Net worth now</th><td>${rupees(p.closing)}</td></tr>
  </table>
  <button class="go">Play this month again</button>`)

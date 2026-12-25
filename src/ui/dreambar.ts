import { CARD_LIMIT, MONTHS, type DreamRun } from '../engine/dream'
import { rupees } from '../engine/format'

/** Calendar and balances shown while dreaming. */
export class DreamBar {
  private el = document.createElement('section')
  constructor() {
    this.el.className = 'dreambar'
    this.el.setAttribute('aria-label', 'The dream so far')
    this.el.hidden = true
    document.getElementById('ui')!.append(this.el)
  }
  hide() { this.el.hidden = true }
  show(run: DreamRun) {
    const t = run.town
    const row = (cls: string, name: string, n: number) => `<div class="${cls}"><dt>${name}</dt><dd>${rupees(n)}</dd></div>`
    this.el.hidden = false
    this.el.innerHTML = `
      <ol>${MONTHS.map((m, i) => `<li class="${i < run.index ? 'past' : i === run.index ? 'now' : ''}" ${i === run.index ? 'aria-current="step"' : ''}>${m}</li>`).join('')}</ol>
      <dl>${row('', 'Chowk', t.chowk)}${row('', 'Wall', t.wall)}${row('', 'SIP', t.sip)}${row('', 'Stocks', t.stocks)}${row('', 'Vault', t.vault)}${row('', 'Loan', t.loan)}
      ${row(t.card ? 'bad' : '', 'Card', t.card)}</dl>
      <p>The town falls if the card goes past ${rupees(CARD_LIMIT)}.</p>`
  }
}

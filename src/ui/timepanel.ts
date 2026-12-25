import { monthLabel, spoken } from '../engine/format'
import { NOTHING, YEARS, type Guesses, type Habits, type WhatIf } from '../engine/future'
import { parseRupees, plain } from '../engine/format'
import { phone } from '../screen'
import { open } from './open'

export interface Reading {
  year: number
  month: string
  /** all in the money the player chose to see */
  worth: number
  usual: number
  low: number
  high: number
  notes: string[]
}
interface Hooks {
  year: (y: number) => void
  drive: () => void
  whatIf: (w: WhatIf) => void
  view: (changed: boolean) => void
  money: (today: boolean) => void
  guesses: () => void
  leave: () => void
}

const pick = (id: string, label: string, options: [string, string][]) =>
  `<label class="tweak"><span>${label}</span><select id="${id}">${options.map(([v, t]) => `<option value="${v}">${t}</option>`).join('')}</select></label>`
const amounts = (list: number[]): [string, string][] => list.map((n) => [String(n), n ? `+₹${plain(n)}` : 'No change'])

/** Everything on screen while time travelling. */
export class TimePanel {
  private el = document.createElement('div')
  private q = <T extends HTMLElement>(s: string) => this.el.querySelector<T>(s)!

  constructor(h: Hooks, has: { eating: boolean; loan: boolean }) {
    this.el.className = 'travel'
    this.el.innerHTML = `
      <details class="tweaks" ${!phone() ? 'open' : ''}><summary><h2>Change a habit</h2></summary>
        ${pick('extraSip', 'SIP each month', amounts([0, 1000, 2000, 5000, 10000, 20000]))}
        ${pick('stepUp', 'Raise the SIP yearly', [['0', 'No'], ['0.05', 'By 5%'], ['0.1', 'By 10%'], ['0.15', 'By 15%']])}
        ${has.loan ? pick('extraLoan', 'Extra on the loan', amounts([0, 1000, 2000, 5000, 10000, 20000])) : ''}
        ${has.eating ? '<label class="tick"><input type="checkbox" id="eatLess"><span>Halve eating out, invest the rest</span></label>' : ''}
        ${has.loan ? '<label class="tick"><input type="checkbox" id="rollEmi"><span>When the loan ends, put its EMI in the SIP</span></label>' : ''}
        <h3>And what if</h3>
        <div class="tweak"><label for="joblessMonths">I lose my job for</label><select id="joblessMonths"><option value="0">Never</option><option value="3">3 months</option><option value="6">6 months</option><option value="12">12 months</option></select></div>
        ${pick('joblessYear', 'in', [1, 2, 3, 5, 10, 15].map((y) => [String(y), `year ${y}`]))}
        <button type="button" class="link" id="clear">Undo all changes</button>
      </details>
      <section class="reading" aria-live="polite">
        <span id="when"></span><b id="amount"></b><small id="range"></small>
        <p id="gap"></p><ul id="notes"></ul>
        <div class="two" id="views" role="group" aria-label="Which town to look at"><button type="button" class="chip" data-view="1">With changes</button><button type="button" class="chip" data-view="">As I am</button></div>
      </section>
      <section class="road">
        <div class="roadtop"><button type="button" class="go" id="drive">Drive</button>
        <input type="range" id="year" min="0" max="${YEARS}" value="0" step="1" aria-label="Years from now"></div>
        <div class="ticks" aria-hidden="true"><span>Today</span><span>10 years</span><span>20 years</span><span>30 years</span></div>
        <div class="roadend"><button type="button" class="link" id="guesses">Guesses used</button>
        <label class="tick"><input type="checkbox" id="today" checked><span>In today's money</span></label>
        <button type="button" class="link" id="leave">Back to today</button></div>
      </section>`
    document.getElementById('ui')!.append(this.el)
    this.q('#year').addEventListener('input', () => h.year(Number(this.q<HTMLInputElement>('#year').value)))
    this.q('#drive').addEventListener('click', h.drive)
    this.q('.tweaks').addEventListener('change', () => h.whatIf(this.whatIf()))
    this.q('#clear').addEventListener('click', () => {
      this.el.querySelectorAll<HTMLSelectElement>('.tweaks select').forEach((s) => { s.value = String(NOTHING[s.id as keyof WhatIf]) })
      this.el.querySelectorAll<HTMLInputElement>('.tweaks input').forEach((i) => { i.checked = false })
      h.whatIf(this.whatIf())
    })
    this.q('#today').addEventListener('change', () => h.money(this.q<HTMLInputElement>('#today').checked))
    this.q('#views').addEventListener('click', (e) => { const b = (e.target as HTMLElement).closest<HTMLElement>('[data-view]'); if (b) h.view(!!b.dataset.view) })
    this.q('#guesses').addEventListener('click', h.guesses)
    this.q('#leave').addEventListener('click', h.leave)
    this.q<HTMLSelectElement>('#joblessYear').value = String(NOTHING.joblessYear)
  }

  private whatIf(): WhatIf {
    const n = (id: string) => Number(this.el.querySelector<HTMLSelectElement>(`#${id}`)?.value ?? 0)
    const on = (id: string) => !!this.el.querySelector<HTMLInputElement>(`#${id}`)?.checked
    return { extraSip: n('extraSip'), stepUp: n('stepUp'), extraLoan: n('extraLoan'), joblessMonths: n('joblessMonths'), joblessYear: n('joblessYear'), eatLess: on('eatLess'), rollEmi: on('rollEmi') }
  }

  driving(on: boolean) { this.q('#drive').textContent = on ? 'Stop' : 'Drive' }

  show(r: Reading, state: { changed: boolean; viewChanged: boolean; today: boolean }) {
    const slider = this.q<HTMLInputElement>('#year')
    slider.value = String(r.year)
    const when = r.year ? `${r.year} year${r.year > 1 ? 's' : ''} on, ${monthLabel(r.month)}` : 'Today'
    slider.setAttribute('aria-valuetext', when)
    slider.style.setProperty('--at', `${(r.year / YEARS) * 100}%`)
    this.q('#when').textContent = when
    this.q('#amount').textContent = spoken(r.worth)
    this.q('#range').textContent = r.year ? `Rough range ${spoken(r.low)} to ${spoken(r.high)}` : ''
    const gap = r.worth - r.usual
    const p = this.q('#gap')
    p.hidden = !(state.changed && state.viewChanged && r.year)
    p.className = gap < 0 ? 'worse' : 'better'
    p.textContent = Math.abs(gap) < 1 ? 'No difference yet' : `${spoken(Math.abs(gap))} ${gap < 0 ? 'less' : 'more'} than carrying on as you are`
    this.q('#notes').replaceChildren(...r.notes.map((n) => { const li = document.createElement('li'); li.textContent = n; return li }))
    this.q('#views').hidden = !state.changed
    this.el.querySelectorAll<HTMLElement>('[data-view]').forEach((b) => b.setAttribute('aria-pressed', String(!!b.dataset.view === state.viewChanged)))
  }
  remove() { this.el.remove() }
}

const RATES: [keyof Guesses, string][] = [
  ['raise', 'Salary rises'], ['inflation', 'Prices rise'], ['sip', 'Mutual funds grow'], ['stocks', 'Stocks grow'],
  ['epf', 'EPF, PPF and NPS grow'], ['vault', 'Gold, FDs and the rest grow'], ['cash', 'Bank savings grow'],
]
const HABITS: [keyof Habits, string][] = [['sip', 'Mutual funds'], ['stocks', 'Stocks'], ['wall', 'Emergency fund'], ['prepay', 'Extra on loans']]

/** Lets the player replace every guess the trip depends on. */
export async function guessForm(g: Guesses, h: Habits, defaults: { g: Guesses; h: Habits }) {
  let out: { g: Guesses; h: Habits } | null = null
  const fill = (d: HTMLElement, g: Guesses, h: Habits) => {
    for (const [k] of RATES) d.querySelector<HTMLInputElement>(`[data-r=${k}]`)!.value = String(Number((g[k] * 100).toFixed(2)))
    for (const [k] of HABITS) d.querySelector<HTMLInputElement>(`[data-h=${k}]`)!.value = plain(h[k])
  }
  await open('form', `
    <h2>Guesses used</h2>
    <p>Time travel draws one steady line from these numbers. Real markets jump around, so treat every year as a rough idea and not a promise.</p>
    <h3>What you put away each month</h3>
    ${HABITS.map(([k, l]) => `<label class="pair"><span>${l}</span><input class="money" inputmode="decimal" autocomplete="off" data-h="${k}"></label>`).join('')}
    <h3>Every year, in percent</h3>
    ${RATES.map(([k, l]) => `<label class="pair"><span>${l}</span><input class="money" inputmode="decimal" autocomplete="off" data-r="${k}"></label>`).join('')}
    <p class="hint">Taxes, fund fees and exit charges are not included. Whatever you do not put away waits at the Chowk.</p>
    <div class="foot"><p class="error" role="alert"></p><div class="choices"><button type="button" class="alt" id="reset">Use the defaults</button><button class="alt" value="cancel">Cancel</button><button class="go" value="ok">Use these</button></div></div>`, {
    init: (d) => { fill(d, g, h); d.querySelector('#reset')!.addEventListener('click', () => fill(d, defaults.g, defaults.h)) },
    before: (v, d) => {
      if (v !== 'ok') return
      let wrong: HTMLInputElement | undefined
      const read = (sel: string, f: (t: string) => number | null) => {
        const el = d.querySelector<HTMLInputElement>(sel)!
        const n = f(el.value)
        if (n === null) { el.setAttribute('aria-invalid', 'true'); wrong ??= el } else el.removeAttribute('aria-invalid')
        return n ?? 0
      }
      const pct = (t: string) => { const n = Number(t.replace('%', '').trim() || 0); return Number.isFinite(n) && n >= -20 && n <= 40 ? n / 100 : null }
      const g2 = Object.fromEntries(RATES.map(([k]) => [k, read(`[data-r=${k}]`, pct)])) as unknown as Guesses
      const h2 = Object.fromEntries(HABITS.map(([k]) => [k, read(`[data-h=${k}]`, parseRupees)])) as unknown as Habits
      if (wrong) {
        d.querySelector('.error')!.textContent = 'Please fix the marked boxes. Percentages go from -20 to 40.'
        wrong.focus()
        return false
      }
      out = { g: g2, h: h2 }
    },
  })
  return out as { g: Guesses; h: Habits } | null
}

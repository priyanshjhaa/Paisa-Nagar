import { sound } from '../audio/sound'
import type { Allocation } from '../engine/types'
import type { BillId } from '../engine/types'
import { MONSTERS } from './places'
import { times, type Power, type Tally } from '../engine/brawl'
import { PLANS, type PlanId } from '../engine/plans'
import { parseRupees, plain, rupees } from '../engine/format'

export type Slot = keyof Allocation
const ROWS: { slot: Slot; name: string; what: string }[] = [
  { slot: 'wall', name: 'Emergency fund', what: 'The Wall' },
  { slot: 'sip', name: 'Mutual funds', what: 'SIP Niwas' },
  { slot: 'stocks', name: 'Stocks', what: 'Bull Towers' },
  { slot: 'prepay', name: 'Extra on loan', what: 'The Cannon' },
]

export interface HudState {
  sent: Allocation
  notes: Record<Slot, string>
  chowk: number
  forecast: number
  citizen: number
  canAdd: (s: Slot) => boolean
  /** true when the amounts are what the player really did */
  real: boolean
  /** What the shortcut button offers, if anything. */
  help?: string
}
const POWERS: { id: Power; name: string; from: string }[] = [
  { id: 'wall', name: 'Brick rain', from: 'The Wall' },
  { id: 'sip', name: 'Chappal storm', from: 'SIP Niwas' },
  { id: 'stocks', name: 'Bull run', from: 'Bull Towers' },
]
interface Extra { plan: (id: PlanId) => void; clear: () => void; more: () => void; power: (p: Power) => void }
export const STEPS = ['Payday', 'Plan', 'Night', 'Morning']

const $ = <T extends HTMLElement>(s: string) => document.querySelector<T>(s)!

export class Hud {
  constructor(onChange: (s: Slot, dir: 1 | -1) => void, onSet: (s: Slot, amount: number | null) => void, onNight: () => void, onSpeed: () => void, onLeave: () => void, onHelp: () => void, onGuide: () => void, extra: Extra) {
    $('#ui').innerHTML = `
      <header class="board"><b lang="hi">पैसा नगर</b><span>Paisa Nagar</span></header>
      <section class="tracker" hidden><ol>${STEPS.map((s) => `<li>${s}</li>`).join('')}</ol><p id="tell" role="status"></p></section>
      <div class="worth"><span>Net worth</span><b id="worth"></b><small id="phase" role="status"></small></div>
      <section class="posts" aria-label="Send citizens to work" hidden>
        <h2 id="ask"></h2>
        <div class="plans" role="group" aria-label="Plans">${PLANS.map((p) => `<button class="alt" data-plan="${p.id}" aria-pressed="false"><b>${p.name}</b><i aria-hidden="true">${ROWS.map((r) => `<u class="${r.slot}" style="flex:${p.split[r.slot]}"></u>`).join('')}</i><span>${p.what}</span></button>`).join('')}</div>
        <div class="rows">${ROWS.map((r) => `<div class="row ${r.slot}">
          <div class="who"><b>${r.name}</b><span>${r.what}</span><small id="note-${r.slot}"></small></div>
          <button data-slot="${r.slot}" data-dir="-1" aria-label="Take a citizen back from ${r.name}">−</button>
          <input id="sent-${r.slot}" inputmode="decimal" autocomplete="off" aria-label="Exact amount for ${r.name}">
          <button data-slot="${r.slot}" data-dir="1" aria-label="Send a citizen to ${r.name}">+</button>
        </div>`).join('')}
        <p id="scale"></p></div>
        <div class="tweakline"><button id="more" class="link" aria-expanded="false">Change amounts</button><button id="clear" class="link">Start over</button></div>
      </section>
      <section class="chowk" aria-label="The Chowk" hidden>
        <button id="help" class="helper" hidden></button>
        <span>Left in your bank</span><b id="chowk"></b>
        <div class="meter"><i id="meter"></i></div>
        <p id="hint"></p>
        <button id="night" class="go">Start the night</button>
      </section>
      <button class="speaker" data-audio="all" aria-label="Sound" title="Sound on or off"><svg viewBox="0 0 16 16" width="20" height="20" aria-hidden="true"><path fill="currentColor" d="M1 6h3l4-4v12l-4-4H1z"/><path class="waves" fill="none" stroke="currentColor" stroke-width="1.6" d="M10.5 5.5q2 2.5 0 5M12.5 3.5q3.5 4.5 0 9"/><path class="off" stroke="currentColor" stroke-width="1.8" d="M10.5 5.5l4.5 5M15 5.5l-4.5 5"/></svg></button>
      <button id="guide" class="speaker book" aria-label="Guide" title="Guide">?</button>
      <button id="menu" class="speed left" hidden>Leave this month</button>
      <section class="hits" aria-label="Night fight" hidden>
        <div class="tally"><b><span id="laddoos">0</span> laddoos</b><em id="streak"></em></div>
        <p id="trick" role="status"></p>
        <div class="powers">${POWERS.map((p) => `<button data-power="${p.id}" title="${p.from}"><b>${p.name}</b><span></span></button>`).join('')}</div>
      </section>
      <button id="speed" class="speed" hidden aria-pressed="false">Fast forward</button>`

    sound.label()

    // Hold to keep sending. Keyboard presses arrive as clicks with detail 0.
    for (const b of document.querySelectorAll<HTMLButtonElement>('[data-slot]')) {
      const fire = () => onChange(b.dataset.slot as Slot, Number(b.dataset.dir) as 1 | -1)
      let timer = 0
      const stop = () => clearTimeout(timer)
      b.addEventListener('pointerdown', (e) => {
        if (e.button) return
        fire()
        const again = () => { if (!b.disabled) { fire(); timer = window.setTimeout(again, 85) } }
        timer = window.setTimeout(again, 380)
      })
      for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) b.addEventListener(ev, stop)
      b.addEventListener('click', (e) => { if (e.detail === 0) fire() })
    }
    for (const { slot } of ROWS) $<HTMLInputElement>(`#sent-${slot}`).addEventListener('change', (e) => onSet(slot, parseRupees((e.target as HTMLInputElement).value)))
    $('#night').addEventListener('click', onNight)
    $('#speed').addEventListener('click', onSpeed)
    $('#menu').addEventListener('click', onLeave)
    $('#help').addEventListener('click', onHelp)
    $('#guide').addEventListener('click', onGuide)
    for (const b of document.querySelectorAll<HTMLElement>('[data-plan]')) b.addEventListener('click', () => extra.plan(b.dataset.plan as PlanId))
    for (const b of document.querySelectorAll<HTMLElement>('[data-power]')) b.addEventListener('pointerdown', (e) => { e.preventDefault(); extra.power(b.dataset.power as Power) })
    for (const b of document.querySelectorAll<HTMLElement>('[data-power]')) b.addEventListener('click', (e) => { if (e.detail === 0) extra.power(b.dataset.power as Power) })
    $('#clear').addEventListener('click', () => { extra.clear(); this.picked(null) })
    $('#more').addEventListener('click', () => { this.unfold(!this.tall); extra.more() })
  }

  worth(n: number) { $('#worth').textContent = rupees(n) }
  phase(t: string) { $('#phase').textContent = $('#tell').textContent = t }
  /** Which of the four steps of the month we are in, or null when not playing one. */
  step(n: number | null) {
    document.body.classList.toggle('month', n !== null)
    $('.tracker').hidden = n === null
    document.querySelectorAll<HTMLElement>('.tracker li').forEach((li, i) => {
      li.className = n === null || i > n ? '' : i === n ? 'now' : 'past'
      if (i === n) li.setAttribute('aria-current', 'step')
      else li.removeAttribute('aria-current')
    })
  }
  planning(on: boolean) { document.body.classList.toggle('planning', on); $('.posts').hidden = $('.chowk').hidden = $('#menu').hidden = !on }
  /** True while the list of exact amounts is showing. */
  tall = false
  private unfold(on: boolean) {
    this.tall = on
    $('.rows').hidden = !on
    $('#more').setAttribute('aria-expanded', String(on))
    $('#more').textContent = on ? 'Hide amounts' : 'Change amounts'
  }
  /** Practice months offer plans. Real months go straight to the exact amounts. */
  choosing(on: boolean) {
    $('.plans').hidden = $('.tweakline').hidden = !on
    this.unfold(!on)
    this.picked(null)
  }
  picked(id: PlanId | null) {
    document.querySelectorAll<HTMLElement>('[data-plan]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.plan === id)))
  }
  /** The night's score and powers, or null to put them away. */
  fight(t: Tally | null, left?: Record<Power, number>, who?: BillId) {
    const on = !!who
    $('.hits').hidden = !t
    if (!t || !left) return
    $('#laddoos').textContent = String(t.laddoos)
    const x = times(t.streak)
    const hint = who ? MONSTERS[who].trick : 'Get ready for the next one.'
    if ($('#trick').textContent !== hint) $('#trick').textContent = hint
    $('#streak').textContent = t.streak > 1 ? `${t.streak} in a row${x > 1 ? `, x${x}` : ''}` : on ? 'Tap the monster!' : ''
    for (const { id } of POWERS) {
      const b = $<HTMLButtonElement>(`[data-power=${id}]`)
      b.disabled = !on || !left[id]
      b.querySelector('span')!.textContent = left[id] ? `${left[id]} left` : 'Used up'
    }
  }
  speed(shown: boolean, fast: boolean) {
    $('#speed').hidden = !shown
    $('#speed').setAttribute('aria-pressed', String(fast))
  }

  render(s: HudState) {
    for (const { slot } of ROWS) {
      $<HTMLInputElement>(`#sent-${slot}`).value = plain(s.sent[slot])
      $(`#note-${slot}`).textContent = s.notes[slot]
      $<HTMLButtonElement>(`[data-slot=${slot}][data-dir="-1"]`).disabled = s.sent[slot] === 0
      $<HTMLButtonElement>(`[data-slot=${slot}][data-dir="1"]`).disabled = !s.canAdd(slot)
    }
    $('#ask').textContent = s.real ? 'Where did your money go?' : 'Pick a plan'
    $('#scale').textContent = `Each tap sends ${rupees(s.citizen)}. Hold + for more, or type an amount.`
    $('#help').hidden = !s.help
    $('#help').textContent = s.help ?? ''
    $('#chowk').textContent = rupees(s.chowk)
    const short = s.forecast - s.chowk
    $('#meter').style.width = `${s.forecast ? Math.min(100, (s.chowk / s.forecast) * 100) : 100}%`
    $('.chowk').classList.toggle('short', short > 0)
    const bills = s.real ? `Bills came to ${rupees(s.forecast)}` : `About ${rupees(s.forecast)} of bills are coming`
    $('#hint').textContent = short > 0
      ? `${bills}. You are ${rupees(short)} short, so the rest comes out of your emergency fund.`
      : `${bills}, leaving ${rupees(-short)} spare.${s.real ? '' : ' Surprises happen.'}`
  }
}

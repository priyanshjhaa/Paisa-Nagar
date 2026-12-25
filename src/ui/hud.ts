import { sound } from '../audio/sound'
import type { Allocation } from '../engine/types'
import { parseRupees, plain, rupees } from '../engine/format'

export type Slot = keyof Allocation
const ROWS: { slot: Slot; name: string; what: string }[] = [
  { slot: 'wall', name: 'The Wall', what: 'Emergency fund' },
  { slot: 'sip', name: 'SIP Niwas', what: 'Mutual funds' },
  { slot: 'stocks', name: 'Bull Towers', what: 'Stocks' },
  { slot: 'prepay', name: 'The Cannon', what: 'Prepay loan' },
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
}

const $ = <T extends HTMLElement>(s: string) => document.querySelector<T>(s)!

export class Hud {
  constructor(onChange: (s: Slot, dir: 1 | -1) => void, onSet: (s: Slot, amount: number | null) => void, onNight: () => void, onSpeed: () => void, onLeave: () => void) {
    $('#ui').innerHTML = `
      <header class="board"><b lang="hi">पैसा नगर</b><span>Paisa Nagar</span></header>
      <div class="worth"><span>Net worth</span><b id="worth"></b><small id="phase" role="status"></small></div>
      <section class="posts" aria-label="Send citizens to work" hidden>
        <h2 id="ask"></h2>
        ${ROWS.map((r) => `<div class="row ${r.slot}">
          <div class="who"><b>${r.name}</b><span>${r.what}</span><small id="note-${r.slot}"></small></div>
          <button data-slot="${r.slot}" data-dir="-1" aria-label="Take a citizen back from ${r.name}">−</button>
          <input id="sent-${r.slot}" inputmode="decimal" autocomplete="off" aria-label="Exact amount for ${r.name}">
          <button data-slot="${r.slot}" data-dir="1" aria-label="Send a citizen to ${r.name}">+</button>
        </div>`).join('')}
        <p id="scale"></p>
      </section>
      <section class="chowk" aria-label="The Chowk" hidden>
        <span>Staying at the Chowk</span><b id="chowk"></b>
        <div class="meter"><i id="meter"></i></div>
        <p id="hint"></p>
        <button id="night" class="go">Let night fall</button>
      </section>
      <button class="speaker" data-audio="all" aria-label="Sound" title="Sound on or off"><svg viewBox="0 0 16 16" width="20" height="20" aria-hidden="true"><path fill="currentColor" d="M1 6h3l4-4v12l-4-4H1z"/><path class="waves" fill="none" stroke="currentColor" stroke-width="1.6" d="M10.5 5.5q2 2.5 0 5M12.5 3.5q3.5 4.5 0 9"/><path class="off" stroke="currentColor" stroke-width="1.8" d="M10.5 5.5l4.5 5M15 5.5l-4.5 5"/></svg></button>
      <button id="menu" class="speed left" hidden>Leave this month</button>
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
  }

  worth(n: number) { $('#worth').textContent = rupees(n) }
  phase(t: string) { $('#phase').textContent = t }
  planning(on: boolean) { $('.posts').hidden = $('.chowk').hidden = $('#menu').hidden = !on }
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
    $('#ask').textContent = s.real ? 'Where did your money go?' : 'Send citizens to work'
    $('#scale').textContent = `1 citizen = ${rupees(s.citizen)}. Hold + for a crowd, or type an exact amount.`
    $('#chowk').textContent = rupees(s.chowk)
    const short = s.forecast - s.chowk
    $('#meter').style.width = `${s.forecast ? Math.min(100, (s.chowk / s.forecast) * 100) : 100}%`
    $('.chowk').classList.toggle('short', short > 0)
    const bills = s.real ? `Bills came to ${rupees(s.forecast)}` : `Scouts expect ${rupees(s.forecast)} in bills`
    $('#hint').textContent = short > 0
      ? `${bills}. You are ${rupees(short)} short, so monsters will hit the Wall.`
      : `${bills}, leaving ${rupees(-short)} spare.${s.real ? '' : ' Scouts have been wrong before.'}`
  }
}

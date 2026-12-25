import { phone, sideways } from '../screen'

interface Lesson {
  text: string
  /** What to shine a light on: a selector, or a spot in the town. */
  at?: string | (() => { x: number; y: number })
  /** Wait for the player to do it, instead of showing a button. */
  until?: () => boolean
  next?: string
  /** Leave the rest of the town bright, when all of it can be tapped. */
  bright?: boolean
}
export type Heard = 'next' | 'skip' | 'cancelled'

/** SIP Aunty, walking you through it one small step at a time. */
export class Coach {
  private finish?: (h: Heard) => void
  constructor(private face: string) {}

  say(o: Lesson): Promise<Heard> {
    this.cancel()
    const shield = document.createElement('div')
    shield.className = 'shield'
    shield.hidden = !!o.until
    const spot = document.createElement('div')
    spot.className = o.bright ? 'spot clear' : 'spot'
    const card = document.createElement('section')
    card.className = 'coach'
    card.setAttribute('role', 'dialog')
    card.setAttribute('aria-label', 'SIP Aunty explains')
    card.innerHTML = `<img src="${this.face}" alt=""><div><b>SIP Aunty</b><p aria-live="polite">${o.text}</p><div class="coachend">${o.until ? '' : `<button class="go" data-next>${o.next ?? 'Got it'}</button>`}<button class="link" data-skip>Skip the lesson</button></div></div>`
    document.body.append(shield, spot, card)
    const place = () => {
      const w = card.offsetWidth, h = card.offsetHeight, W = innerWidth, H = innerHeight
      let r: DOMRect | undefined
      if (typeof o.at === 'string') r = document.querySelector(o.at)?.getBoundingClientRect()
      else if (o.at) { const p = o.at(); r = new DOMRect(p.x - 70, p.y - 50, 140, 100) }
      spot.classList.toggle('none', !r)
      let x = (W - w) / 2, y = H - h - 40
      if (r) {
        spot.style.cssText = `left:${r.x - 6}px;top:${r.y - 6}px;width:${r.width + 12}px;height:${r.height + 12}px`
        const midY = r.y + r.height / 2 - h / 2, midX = r.x + r.width / 2 - w / 2
        const spots: [number, number, boolean][] = [
          [r.right + 20, midY, r.right + 20 + w < W - 8],
          [r.x - w - 20, midY, r.x - w - 20 > 8],
          [midX, r.y - h - 20, r.y - h - 20 > 8],
          [midX, r.bottom + 20, true],
        ]
        ;[x, y] = spots.find((s) => s[2])!
        // on a phone, stay off the part of town being played with
        if (phone() && o.bright && typeof o.at === 'function') { y = H - h - 12; if (sideways()) x = W - w - 8 }
      }
      card.style.left = `${Math.max(8, Math.min(W - w - 8, x))}px`
      card.style.top = `${Math.max(8, Math.min(H - h - 12, y))}px`
    }
    place()
    card.querySelector<HTMLElement>('[data-next]')?.focus()
    return new Promise((done) => {
      const timer = setInterval(() => { place(); if (o.until?.()) this.finish?.('next') }, 60)
      this.finish = (h) => {
        clearInterval(timer)
        for (const el of [shield, spot, card]) el.remove()
        this.finish = undefined
        done(h)
      }
      card.addEventListener('click', (e) => {
        const b = (e.target as HTMLElement).closest('button')
        if (b) this.finish?.('skip' in b.dataset ? 'skip' : 'next')
      })
    })
  }
  cancel() { this.finish?.('cancelled') }
}

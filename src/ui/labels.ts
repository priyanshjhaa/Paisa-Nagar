import type { P } from '../game/iso'
import { phone, sideways } from '../screen'

/** Crisp text floating above the pixel canvas. */
export class Labels {
  private el = document.getElementById('labels')!
  private pinned: { el: HTMLElement; at: () => P }[] = []
  private talking?: HTMLElement
  constructor(private toScreen: (p: P) => P) {}

  private put(el: HTMLElement, p: P) {
    const s = this.toScreen(p)
    // a building's sign leaves the screen with its building; anything being said stays readable
    if (el.classList.contains('sign')) el.style.visibility = s.x < 0 || s.x > innerWidth || (phone() && s.y < (sideways() ? 70 : 140)) ? 'hidden' : ''
    const half = el.offsetWidth / 2
    const x = Math.max(half + 6, Math.min(innerWidth - half - 6, s.x))
    const y = Math.max(el.offsetHeight + 6, s.y)
    el.style.transform = `translate(${x}px, ${y}px) translate(-50%, -100%)`
  }
  private make(cls: string, text: string) {
    const el = document.createElement('div')
    el.className = cls
    el.textContent = text
    this.el.append(el)
    return el
  }
  pin(cls: string, text: string, at: () => P) {
    const el = this.make(cls, text)
    this.pinned.push({ el, at })
    this.put(el, at())
    return el
  }
  unpin(el: HTMLElement) {
    this.pinned = this.pinned.filter((p) => p.el !== el)
    el.remove()
  }
  say(text: string, at: () => P, ms = 2400) {
    // one voice at a time, so bubbles never stack up
    if (this.talking) this.unpin(this.talking)
    const el = (this.talking = this.pin('bubble', text, at))
    setTimeout(() => this.unpin(el), ms)
  }
  pop(text: string, p: P, kind: 'gain' | 'loss' | 'note' = 'note') {
    const el = this.make('pop', '')
    const inner = document.createElement('span')
    inner.className = kind
    inner.textContent = text
    el.append(inner)
    this.put(el, p)
    setTimeout(() => el.remove(), 1900)
  }
  /** A quick comic-book word. */
  hit(text: string, p: P) {
    // keep only the last couple, or a good night becomes unreadable
    ;[...this.el.querySelectorAll('.hit')].slice(0, -1).forEach((old) => old.remove())
    const el = this.make('hit', '')
    const inner = document.createElement('span')
    inner.textContent = text
    el.append(inner)
    this.put(el, p)
    setTimeout(() => el.remove(), 650)
  }
  update() { for (const p of this.pinned) this.put(p.el, p.at()) }
}

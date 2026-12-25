import { phone } from '../screen'
import type { Post } from '../game/crowd'
import type { P } from '../game/iso'
import { PLACES } from './places'

export interface PlaceState { amount: string; send?: { sent: string; add: boolean; take: boolean } }

/** The little card that opens when you tap a building. */
export class PlaceCard {
  private el = document.createElement('section')
  private post?: Post
  constructor(private look: (p: Post) => PlaceState, private change: (p: Post, dir: 1 | -1) => void) {
    this.el.className = 'place'
    this.el.hidden = true
    document.getElementById('ui')!.append(this.el)
    this.el.addEventListener('click', (e) => {
      const b = (e.target as HTMLElement).closest('button')
      if (!b) return
      if (b.dataset.move) this.change(this.post!, Number(b.dataset.move) as 1 | -1)
      else this.close()
    })
    addEventListener('keydown', (e) => { if (e.key === 'Escape') this.close() })
  }
  open(post: Post, at: P) {
    if (this.post === post) return this.close()
    this.post = post
    const p = PLACES[post]
    this.el.innerHTML = `<button class="shut" aria-label="Close">×</button><h2>${p.plain}</h2><small>${p.name}</small><b class="amount"></b><p>${p.what}</p>
      <div class="send"><button data-move="-1" aria-label="Take money back">−</button><output></output><button data-move="1" aria-label="Send money here">+</button></div>`
    this.el.hidden = false
    this.refresh()
    if (!phone()) {
      const { offsetWidth: w, offsetHeight: h } = this.el
      const x = at.x + 60 + w > innerWidth - 12 ? at.x - w - 60 : at.x + 60
      this.el.style.left = `${Math.max(12, x)}px`
      this.el.style.top = `${Math.max(100, Math.min(innerHeight - h - 16, at.y - h / 2))}px`
    } else this.el.style.left = this.el.style.top = ''
  }
  refresh() {
    if (!this.post) return
    const s = this.look(this.post)
    this.el.querySelector('.amount')!.textContent = s.amount
    this.el.querySelector<HTMLElement>('.send')!.hidden = !s.send
    if (!s.send) return
    this.el.querySelector('output')!.textContent = `${s.send.sent} sent`
    this.el.querySelector<HTMLButtonElement>('[data-move="1"]')!.disabled = !s.send.add
    this.el.querySelector<HTMLButtonElement>('[data-move="-1"]')!.disabled = !s.send.take
  }
  close() { this.post = undefined; this.el.hidden = true }
}

import { Container, Graphics, Sprite } from 'pixi.js'
import type { Labels } from '../ui/labels'
import type { Clock } from './clock'
import { ease, lerp } from './clock'
import type { Post } from './crowd'
import { iso, type P } from './iso'
import type { Scene } from './scene'
import { people } from './sprites'

/** Where each handful of people can be dropped, and how wide the landing ring is. */
const PADS: Partial<Record<Post, { at: P; r: number }>> = {
  chowk: { at: iso(9, 9), r: 60 },
  sip: { at: iso(3.6, 13.2), r: 52 },
  stocks: { at: iso(12.8, 4.5), r: 42 },
  wall: { at: iso(15.4, 15.2), r: 34 },
  cannon: { at: iso(13.2, 12), r: 24 },
}

/** The picture of a handful of people being carried across town. */
export class Carry {
  private rings = new Graphics()
  private hand?: { c: Container; tag: HTMLElement; at: P }
  private targets: Post[] = []
  over?: Post
  private showing = false
  constructor(private scene: Scene, private labels: Labels, private clock: Clock) {}

  private bundle() {
    const c = new Container()
    for (const [i, [x, y]] of [[-9, -3], [9, -2], [0, -8], [-4, 3], [5, 4]].entries()) {
      const s = new Sprite(people[(i * 5) % people.length][i % 2])
      s.anchor.set(0.5, 1)
      s.scale.set(2)
      s.position.set(x, y)
      c.addChild(s)
    }
    this.scene.root.addChild(c)
    return c
  }

  lift(at: P, text: string, targets: Post[]) {
    this.put()
    this.scene.root.addChild(this.rings) // on top of whatever was added last
    const hand = { c: this.bundle(), at, tag: undefined as unknown as HTMLElement }
    hand.tag = this.labels.pin('carry', text, () => ({ x: hand.at.x, y: hand.at.y - 34 }))
    this.hand = hand
    this.targets = targets
    this.move(at)
  }
  move(at: P) {
    if (!this.hand) return
    this.hand.at = at
    this.hand.c.position.set(at.x, at.y - 10)
    this.over = this.padAt(at)
    this.draw()
  }
  /** The landing spot under a point. Buildings count as well as the ground beside them. */
  private padAt(p: P): Post | undefined {
    let best: Post | undefined
    let near = Infinity
    for (const post of this.targets) {
      const pad = PADS[post]!
      const mid = this.scene.middle(post)
      const d = Math.min(Math.hypot(p.x - pad.at.x, (p.y - pad.at.y) * 1.5), Math.hypot(p.x - mid.x, p.y - mid.y)) / (pad.r + 22)
      if (d < 1 && d < near) { near = d; best = post }
    }
    return best
  }
  private draw() {
    this.rings.clear()
    const beat = 1 + Math.sin(performance.now() / 180) * 0.05
    for (const post of this.targets) {
      const { at, r } = PADS[post]!
      const on = post === this.over
      this.rings.ellipse(at.x, at.y, r * beat, (r / 2) * beat).fill({ color: on ? 0xffcf6b : 0xfff6e2, alpha: on ? 0.6 : 0.28 }).stroke({ color: on ? 0x4b3326 : 0xffffff, width: 2 })
    }
  }
  update() { if (this.hand) this.draw() }
  put() {
    if (this.hand) {
      this.labels.unpin(this.hand.tag)
      this.hand.c.destroy({ children: true })
    }
    this.hand = undefined
    this.over = undefined
    this.targets = []
    this.rings.clear()
  }

  /** Shows how it is done, again and again, until the player has got it. */
  async demo(to: Post, done: () => boolean) {
    if (this.showing) return
    this.showing = true
    const a = PADS.chowk!.at, b = PADS[to]!.at
    while (!done()) {
      if (!this.hand) {
        const c = this.bundle()
        await this.clock.tween(1.5, (k) => {
          const q = ease(Math.min(1, k * 1.2))
          c.position.set(lerp(a.x, b.x, q), lerp(a.y, b.y, q) - 12)
          c.alpha = this.hand || done() ? 0 : 0.95 * Math.min(1, (1 - k) * 5)
        })
        c.destroy({ children: true })
      }
      await this.clock.wait(0.5)
    }
    this.showing = false
  }
}

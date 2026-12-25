import { Container, Sprite } from 'pixi.js'
import { iso, type P } from './iso'
import { people } from './sprites'

export type Post = 'chowk' | 'wall' | 'sip' | 'stocks' | 'epf' | 'vault' | 'cannon'
type Area = { x0: number; y0: number; x1: number; y1: number }

export const AREAS: Record<Post, Area> = {
  chowk: { x0: 7.2, y0: 7.2, x1: 10.9, y1: 10.9 },
  wall: { x0: 14.1, y0: 10.8, x1: 15.1, y1: 16.6 },
  sip: { x0: 5.4, y0: 11.8, x1: 8, y1: 16 },
  stocks: { x0: 11.2, y0: 5.6, x1: 14.4, y1: 7.8 },
  epf: { x0: 1.2, y0: 6.3, x1: 6.4, y1: 8.1 },
  vault: { x0: 4.8, y0: 5.5, x1: 7.9, y1: 6.2 },
  cannon: { x0: 10.6, y0: 12.6, x1: 13.2, y1: 14.4 },
}
export const inArea = (a: Area): P => ({ x: a.x0 + Math.random() * (a.x1 - a.x0), y: a.y0 + Math.random() * (a.y1 - a.y0) })

const calm = matchMedia('(prefers-reduced-motion: reduce)')

class Citizen {
  sprite: Sprite
  path: P[] = []
  rest = Math.random() * 5
  step = Math.random()
  private jump?: { from: P; to: P; t: number }
  look = people[Math.floor(Math.random() * people.length)]
  constructor(public at: P, public post: Post) {
    this.sprite = new Sprite(this.look[0])
    this.sprite.anchor.set(0.5, 1)
  }
  /** Jumps through the air to a spot, after a short wait. */
  leap(to: P, wait: number) {
    this.path = []
    this.jump = { from: this.at, to, t: -wait }
  }
  private fly(dt: number) {
    const j = this.jump!
    j.t = Math.min(1, j.t + dt / 0.75)
    const k = Math.max(0, j.t)
    this.at = { x: j.from.x + (j.to.x - j.from.x) * k, y: j.from.y + (j.to.y - j.from.y) * k }
    const p = iso(this.at.x, this.at.y, Math.sin(k * Math.PI) * 70)
    this.sprite.position.set(p.x, p.y)
    this.sprite.rotation = k > 0 && k < 1 ? k * Math.PI * 2 * (j.to.x > j.from.x ? 1 : -1) : 0
    this.sprite.texture = this.look[k > 0 && k < 1 ? 1 : 0]
    this.sprite.zIndex = k > 0 && k < 1 ? 60 : this.at.x + this.at.y
    if (j.t >= 1) this.jump = undefined
  }
  update(dt: number) {
    if (this.jump) return this.fly(dt)
    const to = this.path[0]
    if (!to) {
      this.sprite.texture = this.look[0]
      this.rest -= dt
      if (this.rest < 0) {
        this.rest = 2 + Math.random() * 7
        this.path.push(inArea(AREAS[this.post]))
      }
    } else {
      const dx = to.x - this.at.x
      const dy = to.y - this.at.y
      const d = Math.hypot(dx, dy)
      const go = (this.path.length > 1 || d > 4 ? 5 : 1.1) * dt
      if (d <= go) { this.at = to; this.path.shift() }
      else this.at = { x: this.at.x + (dx / d) * go, y: this.at.y + (dy / d) * go }
      this.step += dt * 7
      this.sprite.texture = this.look[Math.floor(this.step) % 2]
      if (Math.abs(dx - dy) > 0.1) this.sprite.scale.x = dx - dy > 0 ? 1 : -1
    }
    const p = iso(this.at.x, this.at.y)
    this.sprite.position.set(p.x, p.y)
    this.sprite.zIndex = this.at.x + this.at.y
  }
}

export class Crowd {
  private list: Citizen[] = []
  constructor(private layer: Container) {}

  count(post: Post) { return this.list.filter((c) => c.post === post).length }

  add(post: Post, n: number, from?: P, via: P[] = []) {
    for (let i = 0; i < n; i++) {
      const c = new Citizen(from ?? inArea(AREAS[post]), post)
      if (from) c.path = [...via, inArea(AREAS[post])]
      this.list.push(c)
      this.layer.addChild(c.sprite)
    }
  }
  move(from: Post, to: Post, n: number) {
    const some = this.list.filter((c) => c.post === from).slice(-n)
    some.forEach((c, i) => {
      c.post = to
      if (calm.matches) c.path = [{ x: 9, y: 9.5 }, inArea(AREAS[to])]
      else c.leap(inArea(AREAS[to]), Math.min(0.9, i * 0.07))
    })
  }
  /** Removes up to n citizens and returns where they were standing. */
  remove(post: Post, n: number): P[] {
    const gone = this.list.filter((c) => c.post === post).slice(0, Math.max(0, n))
    this.list = this.list.filter((c) => !gone.includes(c))
    return gone.map((c) => { c.sprite.destroy(); return c.at })
  }
  setCount(post: Post, n: number): P[] {
    const d = n - this.count(post)
    if (d > 0) this.add(post, d)
    return d < 0 ? this.remove(post, -d) : []
  }
  clear() { (Object.keys(AREAS) as Post[]).forEach((p) => this.remove(p, Infinity)) }
  update(dt: number) { for (const c of this.list) c.update(dt) }
}

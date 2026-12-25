import { Graphics, Sprite, type Container } from 'pixi.js'
import { sound } from '../audio/sound'
import type { Labels } from '../ui/labels'
import { lerp, type Clock } from './clock'
import type { P } from './iso'
import type { Scene } from './scene'
import { chappal } from './sprites'

const WORDS = ['Bonk!', 'Thwack!', 'Phataak!', 'Dhishoom!', 'Chatak!']

/**
 * The oldest weapon in the house. Purely for fun: nothing here can change a bill.
 * Monsters only wobble on the spot, so the raid keeps its own time.
 */
export class Slippers {
  private inAir = 0
  private streak = 0
  private last = 0
  private taken = new WeakMap<Container, number>()
  constructor(private scene: Scene, private labels: Labels, private clock: Clock) {}

  /** Throws one from SIP Aunty's hand. `aim` is measured from the monster's feet. */
  async throwAt(m: Container, aim: P, cry?: string) {
    if (this.inAir > 7 || m.destroyed) return false
    this.inAir++
    sound.play('throw')
    const s = new Sprite(chappal)
    s.anchor.set(0.5)
    s.scale.set(2)
    this.scene.root.addChild(s)
    const { aunty } = this.scene
    const from = { x: aunty.x, y: aunty.y - 26 }
    let to = { x: m.x + aim.x, y: m.y + aim.y }
    await this.clock.tween(0.28, (k) => {
      if (!m.destroyed) to = { x: m.x + aim.x, y: m.y + aim.y - m.pivot.y }
      s.position.set(lerp(from.x, to.x, k), lerp(from.y, to.y, k) - Math.sin(k * Math.PI) * 46)
      s.rotation = k * 14
    })
    s.destroy()
    this.inAir--
    if (m.destroyed) return false
    this.land(m, to, cry)
    return true
  }
  /** One that hits nothing but the ground. */
  async toss(at: P) {
    if (this.inAir > 7) return false
    this.inAir++
    sound.play('throw')
    const s = new Sprite(chappal)
    s.anchor.set(0.5)
    s.scale.set(2)
    this.scene.root.addChild(s)
    const { aunty } = this.scene
    await this.clock.tween(0.28, (k) => {
      s.position.set(lerp(aunty.x, at.x, k), lerp(aunty.y - 26, at.y, k) - Math.sin(k * Math.PI) * 46)
      s.rotation = k * 14
    })
    s.destroy()
    this.inAir--
    return true
  }

  private land(m: Container, at: P, cry?: string) {
    const now = performance.now()
    this.streak = now - this.last < 1100 ? this.streak + 1 : 1
    this.last = now
    sound.play('bonk')
    const word = cry ?? WORDS[Math.floor(Math.random() * WORDS.length)]
    this.labels.hit(this.streak > 2 ? `${word} x${this.streak}` : word, { x: at.x, y: at.y - 10 })
    this.burst(at)
    this.wobble(m)
  }
  wobble(m: Container) {
    const body = m.children[0]
    const n = (this.taken.get(m) ?? 0) + 1
    this.taken.set(m, n)
    const dizzy = n % 8 === 0
    if (dizzy) this.labels.hit('Dizzy!', { x: m.x, y: m.y - 60 })
    void this.clock.tween(dizzy ? 1.3 : 0.3, (k) => {
      if (body.destroyed) return
      const left = 1 - k
      body.scale.set(1 + 0.16 * Math.sin(k * Math.PI), 1 - 0.18 * Math.sin(k * Math.PI))
      body.x = k >= 1 ? 0 : Math.sin(k * 30) * 4 * left
      body.rotation = dizzy ? Math.sin(k * 18) * 0.3 * left : 0
    })
  }
  private burst(at: P) {
    const g = new Graphics()
    this.scene.root.addChild(g)
    void this.clock.tween(0.32, (k) => {
      g.clear()
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2, r = 6 + k * 18
        g.rect(at.x + Math.cos(a) * r - 1.5, at.y + Math.sin(a) * r - 1.5, 4 * (1 - k) + 1, 4 * (1 - k) + 1).fill(i % 2 ? 0xffcf6b : 0xfff6e2)
      }
    }).then(() => g.destroy())
  }
}

import { Container, Graphics } from 'pixi.js'
import { sound } from '../audio/sound'
import { RIDERS, riderHealth } from '../engine/tricks'
import { HEALTH, knockout, landed, missed, newTally, type Power, type Tally } from '../engine/brawl'
import { PLAIN, type Mods } from '../engine/daily'
import type { BillId } from '../engine/types'
import type { Labels } from '../ui/labels'
import { lerp, type Clock } from './clock'
import { iso, type P } from './iso'
import type { Scene } from './scene'
import type { Slippers } from './slippers'
import { TRICKS, type Trick } from './tricks'

/** How each one comes at you: seconds to reach the Chowk, how far it sways and how high it hops. */
const STYLE: Record<BillId, { secs: number; sway: number; beat: number; hop: number }> = {
  rent: { secs: 8, sway: 0.8, beat: 1.6, hop: 3 },
  delivery: { secs: 6.5, sway: 1.5, beat: 3.4, hop: 2 },
  groceries: { secs: 7.5, sway: 0.9, beat: 2, hop: 16 },
  power: { secs: 7.5, sway: 1.7, beat: 2.2, hop: 6 },
  other: { secs: 7.5, sway: 1.2, beat: 2.2, hop: 8 },
  wedding: { secs: 8.5, sway: 1.6, beat: 2.8, hop: 5 },
  emi: { secs: 10, sway: 0.5, beat: 1.4, hop: 3 },
}
/** Hits above this line, measured from the feet, count double. */
const HEAD: Record<BillId, number> = { rent: -34, delivery: -99, groceries: -24, power: -30, other: -30, wedding: -30, emi: -48 }

interface Foe { id: BillId; m: Container; mods: Mods; hp: number; back: number; pokes: string[]; trick: Trick }

/** The playable part of the night: keep a monster away from the Chowk until it gives up. */
export class Fight {
  tally: Tally = newTally()
  left: Record<Power, number> = { wall: 0, sip: 0, stocks: 0 }
  /** Where the last fight ended, on the town's grid. */
  at: P = { x: 0, y: 0 }
  private foe?: Foe
  constructor(private scene: Scene, private labels: Labels, private clock: Clock, private slippers: Slippers, private changed: () => void) {}

  get on() { return !!this.foe }
  /** Which monster is being fought, so its trick can be explained. */
  get who() { return this.foe?.id }

  begin(powers: Record<Power, number>) {
    this.tally = newTally()
    this.left = powers
    this.foe = undefined
  }

  /** The monster walks from one spot to another. Resolves true if it was knocked out on the way. */
  async meet(id: BillId, m: Container, pokes: string[], from: P, to: P, mods = PLAIN): Promise<boolean> {
    let full = Math.max(1, Math.round(HEALTH[id] * mods.health))
    if (id === 'delivery') full = riderHealth(full) * RIDERS
    m.scale.set(mods.size)
    const foe: Foe = (this.foe = { id, m, mods, hp: full, back: 0, pokes, trick: {} })
    const { sway, beat } = STYLE[id]
    const secs = STYLE[id].secs * mods.secs
    // a bouncing giant should still fit on the screen
    const hop = mods.hop > 1 ? Math.min(30, 8 + STYLE[id].hop * mods.hop) : STYLE[id].hop
    this.tally.met++
    this.changed()
    const bar = this.labels.pin('foe', '', () => ({ x: m.x, y: m.y + 17 }))
    const fill = bar.appendChild(document.createElement('i'))
    foe.trick = TRICKS[id]({
      m, full, bar, labels: this.labels, scene: this.scene,
      hp: () => foe.hp,
      heal: (n) => { if (foe.hp > 0) foe.hp = Math.min(full, foe.hp + n) },
      win: (n, at) => { this.tally.laddoos += n; this.labels.hit(`+${n} laddoos`, at); sound.play('coins'); this.changed() },
    })
    let far = 0, t = 0
    await this.clock.run((dt) => {
      t += dt
      // hits push it back, a little at a time so it does not jump
      const push = Math.min(foe.back, dt * 0.35)
      foe.back -= push
      far = Math.max(0, far + dt / secs - push)
      const x = lerp(from.x, to.x, far)
      // it has to squeeze through the gate, but may dance about outside
      const room = Math.max(0.3, Math.min(1, (x - 15.5) / 2.5)) * Math.min(1, t)
      this.at = { x, y: lerp(from.y, to.y, far) + Math.sin(t * beat) * sway * room }
      this.scene.place(m, this.at.x, this.at.y)
      m.alpha = Math.max(0, Math.min(1, 20.8 - x)) * (mods.fade ? 0.6 + Math.sin(t * 2.6) * 0.4 : id === 'power' ? 0.7 + Math.sin(t * 3) * 0.3 : 1)
      m.pivot.y = Math.abs(Math.round(Math.sin(t * 5) * hop))
      foe.trick.tick?.(dt, t)
      fill.style.width = `${Math.max(0, foe.hp / full) * 100}%`
      return foe.hp > 0 && far < 1
    })
    foe.trick.end?.()
    m.alpha = 1
    m.pivot.y = 0
    this.foe = undefined
    this.labels.unpin(bar)
    const beaten = foe.hp <= 0
    if (beaten) {
      knockout(this.tally)
      this.labels.hit('Knockout!', { x: m.x, y: m.y - 46 })
      sound.play('ko')
      this.sweets({ x: m.x, y: m.y - 26 })
      const body = m.children[0]
      await this.clock.tween(0.9, (k) => { body.rotation = Math.sin(Math.min(1, k * 1.5) * Math.PI) * 1.2 })
    } else missed(this.tally)
    this.changed()
    return beaten
  }

  /** A tap somewhere on the town. Returns false if there is nothing to fight. */
  tap(at: P) {
    const { foe } = this
    if (!foe) return false
    const { m } = foe
    const x = at.x - m.x, y = at.y - m.y + m.pivot.y * m.scale.y
    const { size } = foe.mods
    const [w, h] = (foe.id === 'emi' ? [48, 88] : [38, 58]).map((n) => n * Math.max(0.75, size))
    const part = foe.trick.find?.(x / m.scale.x, y / m.scale.y)
    // one in several pieces has to be hit on a piece
    if (part === undefined ? Math.abs(x) < w && y > -h && y < 14 : part !== null) this.throwAt({ x, y: part === undefined ? Math.min(-6, y) : y }, part ?? undefined)
    else void this.slippers.toss(at).then((thrown) => { if (thrown) { missed(this.tally); this.labels.hit('Missed!', at); this.changed() } })
    return true
  }
  /** For the space bar, which cannot aim. */
  poke() { if (this.foe) this.throwAt({ x: 0, y: -18 }) }

  private throwAt(aim: P, part?: number) {
    const { foe } = this
    if (!foe) return
    const head = aim.y < HEAD[foe.id] * foe.mods.size
    void this.slippers.throwAt(foe.m, aim, head ? 'Headshot!' : undefined).then((hit) => { if (hit) this.hurt(foe, head ? 2 : 1, false, part) })
  }
  private hurt(foe: Foe, damage: number, power = true, part?: number) {
    if (foe !== this.foe || foe.hp <= 0) return
    const word = foe.trick.block?.(power)
    if (word) return this.labels.hit(word, { x: foe.m.x, y: foe.m.y - 40 })
    foe.trick.strike?.(part, damage)
    foe.hp -= damage
    foe.trick.hurt?.()
    foe.back += Math.min(0.08, 0.02 * damage)
    landed(this.tally, damage, foe.mods.worth)
    if (foe.hp > 0 && Math.random() < 0.16) this.labels.say(foe.pokes[Math.floor(Math.random() * foe.pokes.length)], () => ({ x: foe.m.x, y: foe.m.y - (foe.id === 'emi' ? 118 : 88) }), 1300)
    this.changed()
  }

  use(p: Power) {
    const { foe } = this
    if (!foe || !this.left[p]) return
    this.left[p]--
    this.changed()
    if (p === 'sip') void this.storm(foe)
    else if (p === 'wall') void this.bricks(foe)
    else void this.bull(foe)
  }
  /** SIP Aunty, with both hands. */
  private async storm(foe: Foe) {
    this.labels.say('One every month, beta!', () => ({ x: this.scene.aunty.x, y: this.scene.aunty.y - 34 }), 1500)
    for (let i = 0; i < 7 && foe === this.foe; i++) {
      void this.slippers.throwAt(foe.m, { x: (Math.random() - 0.5) * 30, y: -10 - Math.random() * 26 }).then((hit) => { if (hit) this.hurt(foe, 1) })
      await this.clock.wait(0.11)
    }
  }
  private async bricks(foe: Foe) {
    for (let i = 0; i < 5 && foe === this.foe; i++) {
      const g = new Graphics().rect(-8, -5, 16, 10).fill(0xc58a5c).rect(-8, -5, 16, 3).fill(0xe0ad7c).rect(-8, -5, 16, 10).stroke({ color: 0x4b3326, width: 1 })
      this.scene.root.addChild(g)
      const dx = (Math.random() - 0.5) * 36
      void this.clock.tween(0.4, (k) => { g.position.set(foe.m.destroyed ? g.x : foe.m.x + dx, (foe.m.destroyed ? g.y : foe.m.y - 24) - 190 * (1 - k * k)); g.rotation = k * 5 }).then(() => {
        g.destroy()
        if (foe !== this.foe) return
        sound.play('crash')
        this.labels.hit('Crunch!', { x: foe.m.x + dx, y: foe.m.y - 30 })
        this.slippers.wobble(foe.m)
        this.hurt(foe, 1)
      })
      await this.clock.wait(0.14)
    }
  }
  /** Stocks being stocks: sometimes a stampede, sometimes a sneeze. */
  private async bull(foe: Foe) {
    const luck = 1 + Math.floor(Math.random() * 10)
    const g = new Graphics()
    g.rect(-14, -18, 26, 13).fill(0x7a4a35).rect(10, -23, 11, 11).fill(0x8d5940).rect(18, -17, 5, 5).fill(0xe0ad9a)
    g.rect(9, -28, 3, 6).rect(18, -28, 3, 6).fill(0xfff6e2).rect(16, -21, 2, 2).fill(0x20101c).rect(-18, -18, 4, 2).fill(0x4b3326)
    for (const x of [-12, -6, 3, 8]) g.rect(x, -5, 3, 5).fill(0x4b3326)
    g.scale.set(1.5)
    this.scene.root.addChild(g)
    sound.play('roar')
    const a = iso(10, 9)
    await this.clock.tween(0.75, (k) => { if (!foe.m.destroyed) g.position.set(lerp(a.x, foe.m.x - 16, k), lerp(a.y, foe.m.y, k) - Math.abs(Math.sin(k * 16)) * 6) })
    if (foe === this.foe) {
      sound.play('boom')
      this.slippers.wobble(foe.m)
      this.labels.hit(luck > 6 ? 'Bull run!' : luck > 3 ? 'Moo.' : 'Market dip!', { x: foe.m.x, y: foe.m.y - 40 })
      this.hurt(foe, luck)
    }
    await this.clock.tween(0.4, (k) => { g.alpha = 1 - k })
    g.destroy()
  }

  /** A burst of laddoos. */
  private sweets(at: P) {
    const dots = Array.from({ length: 12 }, (_, i) => {
      const g = new Graphics().circle(0, 0, 4).fill(0xf2a03d).stroke({ color: 0x4b3326, width: 1 }).circle(-1, -1, 1).fill(0xffe2a0)
      this.scene.root.addChild(g)
      return { g, a: (i / 12) * Math.PI * 2, r: 26 + Math.random() * 26 }
    })
    void this.clock.tween(0.9, (k) => dots.forEach(({ g, a, r }) => {
      g.position.set(at.x + Math.cos(a) * r * k, at.y + Math.sin(a) * r * 0.5 * k - Math.sin(k * Math.PI) * 30 + k * 18)
      g.alpha = Math.min(1, (1 - k) * 3)
    })).then(() => dots.forEach(({ g }) => g.destroy()))
  }
}

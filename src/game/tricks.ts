import { Graphics, type Container } from 'pixi.js'
import { sound } from '../audio/sound'
import { doorShut, dry, interest, RIDERS, riderHealth } from '../engine/tricks'
import type { BillId } from '../engine/types'
import type { Labels } from '../ui/labels'
import type { P } from './iso'
import type { Scene } from './scene'

/** What a trick may see and do. It never learns about rupees. */
export interface Stage {
  m: Container
  full: number
  hp: () => number
  heal: (n: number) => void
  win: (n: number, at: P) => void
  bar: HTMLElement
  labels: Labels
  scene: Scene
}
export interface Trick {
  /** Every frame, with the seconds since the fight began. */
  tick?(dt: number, t: number): void
  /** A word if this hit bounces off. Powers get through anything. */
  block?(power: boolean): string | undefined
  /** After a hit has done its damage. */
  hurt?(): void
  /** For a monster in several pieces: which one is at this spot, or null for a miss. */
  find?(x: number, y: number): number | null
  strike?(part: number | undefined, damage: number): void
  /** Always called, however the fight ended. */
  end?(): void
}

const rent = ({ m, labels }: Stage): Trick => {
  const door = new Graphics().rect(-20, -58, 34, 60).fill(0x8a4b2c).stroke({ color: 0x4b3326, width: 2 })
  door.rect(-16, -53, 26, 20).fill(0x9f5c38).rect(-16, -28, 26, 24).fill(0x9f5c38).circle(8, -30, 2.5).fill(0xffd23f)
  door.rect(-15, -50, 24, 13).fill(0xfff6e2).rect(-11, -46, 16, 2).rect(-11, -42, 11, 2).fill(0xa8361f)
  m.addChild(door)
  door.visible = false
  let now = 0, broken = -1
  const cycle = () => Math.floor(now / 3)
  return {
    tick: (_, t) => {
      now = t
      const shut = doorShut(t) && broken !== cycle()
      if (shut && !door.visible) labels.hit('Slam!', { x: m.x, y: m.y - 62 })
      door.visible = shut
    },
    block: (power) => {
      if (!door.visible) return
      if (!power) return 'Knock knock!'
      broken = cycle() // no door is safe from a bull
      door.visible = false
    },
    end: () => door.destroy(),
  }
}

const groceries = ({ hp, full, labels, m, scene }: Stage): Trick => {
  let tears = 0, cried = false, hits = 0
  const { style } = scene.app.canvas
  return {
    tick: (dt) => {
      if (!cried && hp() <= full * 0.65) {
        cried = true
        tears = 1
        sound.play('squeak')
        labels.say('Now YOU cry!', () => ({ x: m.x, y: m.y - 50 }), 1300)
      } else if (tears) tears = dry(tears, dt, hits)
      hits = 0
      style.filter = tears ? `blur(${(tears * 7).toFixed(1)}px)` : ''
    },
    hurt: () => { hits++ },
    end: () => { style.filter = '' },
  }
}

/** Five riders who all took different shortcuts. */
const SPREAD: [number, number][] = [[-46, -2], [-20, 15], [0, -17], [25, 13], [48, -8]]
const delivery = ({ m, full }: Stage): Trick => {
  const riders = m.children[0].children as Container[]
  const start = riders.map((r) => ({ x: r.x, y: r.y }))
  const left = SPREAD.map(() => riderHealth(full))
  return {
    tick: (_, t) => {
      const k = Math.min(1, Math.max(0, (t - 0.5) / 0.8))
      riders.forEach((r, i) => {
        r.position.set(start[i].x + (SPREAD[i][0] - start[i].x) * k, start[i].y + (SPREAD[i][1] - start[i].y) * k + Math.sin(t * 5 + i * 2) * 3 * k)
        r.visible = left[i] > 0
      })
    },
    find: (x, y) => {
      let best: number | null = null, near = 27 // about a thumb
      riders.forEach((r, i) => {
        const d = Math.hypot(x - r.x, y - (r.y - 9))
        if (left[i] > 0 && d < near) { near = d; best = i }
      })
      return best
    },
    strike: (part, damage) => {
      // whatever is left over goes to the next rider, so a brick is never wasted
      for (const i of [...(part === undefined ? [] : [part]), ...Array(RIDERS).keys()]) {
        const n = Math.min(left[i], damage)
        left[i] -= n
        damage -= n
      }
    },
  }
}

const power = ({ m, bar, labels }: Stage): Trick => {
  let dark: HTMLElement | undefined, eyes: HTMLElement | undefined, done = false
  const torch = (e: PointerEvent) => { dark?.style.setProperty('--x', `${e.clientX}px`); dark?.style.setProperty('--y', `${e.clientY}px`) }
  const lights = () => {
    removeEventListener('pointerdown', torch, true)
    removeEventListener('pointermove', torch, true)
    dark?.remove()
    if (eyes) labels.unpin(eyes)
    dark = eyes = undefined
    bar.hidden = false
  }
  return {
    tick: (_, t) => {
      if (!done && !dark && t > 0.5) {
        dark = document.createElement('div')
        dark.id = 'dark'
        document.getElementById('town')!.after(dark)
        eyes = labels.pin('eyes', '', () => ({ x: m.x, y: m.y - 24 - m.pivot.y }))
        eyes.append(document.createElement('i'), document.createElement('i'))
        bar.hidden = true // it would give the game away
        addEventListener('pointerdown', torch, true)
        addEventListener('pointermove', torch, true)
        sound.play('omen')
      } else if (dark && t > 5) { done = true; lights() }
    },
    end: () => { done = true; lights() },
  }
}

const OFFERS = [['MEGA SALE!', '70% off things you do not need'], ['LAST ONE LEFT!', 'It has been the last one since June'], ['BUY 2, GET 1!', 'You wanted zero'], ['ONLY TODAY!', 'And tomorrow, and every day']]
const other = ({ m, full, heal, win, labels }: Stage): Trick => {
  let offer: HTMLElement | undefined, shown = 0, next = 1.3, until = 0
  const shut = () => { if (offer) labels.unpin(offer); offer = undefined }
  return {
    tick: (_, t) => {
      if (offer && t > until) shut()
      if (offer || t < next || shown >= 3) return
      const [title, line] = OFFERS[Math.floor(Math.random() * OFFERS.length)]
      const at = { x: m.x - 8, y: m.y + 26 }
      const el = (offer = labels.pin('offer', '', () => at))
      el.innerHTML = `<b>${title}</b><span>${line}</span><button tabindex="-1" data-buy>Buy now</button><button tabindex="-1">No thanks</button>`
      el.addEventListener('pointerdown', (e) => {
        const b = (e.target as HTMLElement).closest('button')
        if (!b || offer !== el) return
        shut()
        if ('buy' in b.dataset) { heal(Math.max(1, Math.round(full * 0.25))); labels.hit('Impulse buy!', at); sound.play('bad') } else win(5, at)
      })
      sound.play('tick')
      shown++
      until = t + 2.8
      next = t + 4
    },
    end: shut,
  }
}

const wedding = ({ m, win, labels }: Stage): Trick => {
  const falling = new Set<{ el: HTMLElement; at: P; end: number }>()
  let next = 1, thrown = 0
  const drop = (e: { el: HTMLElement; at: P; end: number }) => { labels.unpin(e.el); falling.delete(e) }
  return {
    tick: (dt, t) => {
      for (const e of falling) {
        e.at.y += dt * 34
        if (t > e.end) drop(e)
      }
      if (t < next || thrown >= 6) return
      thrown++
      next = t + 1.1
      const e = { el: undefined as unknown as HTMLElement, at: { x: m.x + (thrown % 2 ? -1 : 1) * (48 + Math.random() * 34), y: m.y - 62 }, end: t + 2.6 }
      e.el = labels.pin('shagun', '₹', () => e.at)
      e.el.addEventListener('pointerdown', () => { if (falling.has(e)) { drop(e); win(10, e.at) } })
      falling.add(e)
    },
    end: () => { for (const e of [...falling]) drop(e) },
  }
}

const emi = ({ m, hp, full, heal, labels }: Stage): Trick => {
  let idle = 0
  return {
    tick: (dt) => {
      const before = idle
      idle += dt
      const n = hp() < full ? interest(before, idle) : 0
      if (!n) return
      heal(n)
      labels.hit('+ Interest', { x: m.x, y: m.y - 92 })
    },
    hurt: () => { idle = 0 },
  }
}

export const TRICKS: Record<BillId, (s: Stage) => Trick> = { rent, groceries, delivery, power, other, wedding, emi }

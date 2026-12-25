import { Circle, Container, Graphics, Sprite } from 'pixi.js'
import { shade } from './iso'
import { trooper } from './sprites'

export type Weather = 'day' | 'dream' | 'future'
interface Look { top: number; mid: number; low: number; tint: number }
const LOOKS: Record<Weather | 'night', Look> = {
  day: { top: 0x93d3d3, mid: 0xdcefdc, low: 0xffeccb, tint: 0xffffff },
  night: { top: 0x37305f, mid: 0x74527f, low: 0xb9768a, tint: 0x8780b8 },
  dream: { top: 0xb7a1de, mid: 0xdfc3e6, low: 0xffdcdc, tint: 0xe2cdf5 },
  future: { top: 0xf2a86c, mid: 0xfbcf95, low: 0xffeab5, tint: 0xffdcae },
}
const LINE = 0x5b4030
const calm = matchMedia('(prefers-reduced-motion: reduce)')
const mix = (a: number, b: number, k: number) => {
  const ch = (s: number) => Math.round(((a >> s) & 255) + (((b >> s) & 255) - ((a >> s) & 255)) * k)
  return (ch(16) << 16) | (ch(8) << 8) | ch(0)
}
const blend = (a: Look, b: Look, k: number): Look => ({ top: mix(a.top, b.top, k), mid: mix(a.mid, b.mid, k), low: mix(a.low, b.low, k), tint: mix(a.tint, b.tint, k) })
/** The same scenery every time, so resizing the window does not shuffle the hills. */
const dice = (seed: number) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 }

interface Trooper { c: Container; flame: Graphics; x: number; y: number; vx: number; vy: number; goal: { x: number; y: number }; think: number; reload: number; spin: number }

const QUIPS = ['Salary air force, reporting!', 'Low fuel. Send chai.', 'I dodge bills for a living.', 'Wheee!', 'Coins only. No hard feelings.']

/** Everything happening behind the town. It is only scenery: nothing here knows about money. */
export class Backdrop {
  view = new Container()
  weather: Weather = 'day'
  /** Called when a flying trooper is tapped. */
  onTap?: (say: string, at: () => { x: number; y: number }) => void
  private now: Look = LOOKS.day
  private night = 0
  private w = 640
  private h = 400
  private t = 0
  private sky = new Graphics()
  private sun = new Graphics()
  private moon = new Graphics()
  private stars = [new Graphics(), new Graphics(), new Graphics()]
  /** Scenery that takes on the colour of the light. */
  private lit = new Container()
  private glow = new Container()
  private clouds: { g: Graphics; speed: number }[] = []
  private hills: { g: Container; depth: number }[] = []
  private isles: { g: Graphics; y: number; phase: number }[] = []
  private mills: Graphics[] = []
  private balloon = new Graphics()
  private kites: { g: Graphics; x: number; y: number; reach: number; color: number }[] = []
  private birds: Graphics[] = []
  private lanterns: { g: Graphics; x: number; y: number; speed: number }[] = []
  private flies: { g: Graphics; x: number; y: number; phase: number }[] = []
  private troopers: Trooper[] = []
  private coins: { g: Graphics; vx: number; vy: number; life: number; by: Trooper }[] = []
  private air = new Container()

  constructor() {
    this.view.addChild(this.sky, ...this.stars, this.sun, this.moon, this.lit, this.glow, this.air)
    this.sun.circle(0, 0, 34).fill({ color: 0xfff2c2, alpha: 0.35 }).circle(0, 0, 25).fill({ color: 0xffe59a, alpha: 0.6 }).circle(0, 0, 17).fill(0xffd873)
    this.moon.circle(0, 0, 26).fill({ color: 0xfff2c2, alpha: 0.16 }).circle(0, 0, 14).fill(0xfff0cc).circle(-4, -3, 3).circle(5, 4, 2).circle(3, -6, 1.5).fill(0xe9d3a6)
    for (const [i, jacket] of [0xe0704f, 0x3f8f8a, 0xe3a02f].entries()) this.recruit(i, jacket)
  }

  private recruit(i: number, jacket: number) {
    const c = new Container()
    const flame = new Graphics()
    const body = new Sprite(trooper(`#${jacket.toString(16)}`))
    body.anchor.set(0.5)
    c.addChild(flame, body)
    c.eventMode = 'static'
    c.cursor = 'pointer'
    c.hitArea = new Circle(0, 0, 13)
    const me: Trooper = { c, flame, x: 60 + i * 220, y: 60, vx: 0, vy: 0, goal: { x: 100, y: 60 }, think: 0, reload: 1 + i, spin: 0 }
    c.on('pointertap', () => {
      me.spin = 1
      me.vy = -110
      this.onTap?.(QUIPS[Math.floor(Math.random() * QUIPS.length)], () => ({ x: me.x, y: me.y - 24 }))
    })
    this.air.addChild(c)
    this.troopers.push(me)
  }

  /** Rebuilds the scenery for a new screen size, in canvas pixels. */
  resize(w: number, h: number) {
    this.w = w
    this.h = h
    const roll = dice(77)
    for (const old of [...this.lit.children, ...this.glow.children]) old.destroy({ children: true })
    this.clouds = []; this.hills = []; this.isles = []; this.mills = []; this.kites = []; this.birds = []; this.lanterns = []; this.flies = []
    this.sun.position.set(w * 0.8, h * 0.16)
    this.moon.position.set(w * 0.3, h * 0.13)
    this.stars.forEach((s) => { s.clear(); for (let i = 0; i < 26; i++) s.rect(roll() * w, roll() * h * 0.65, roll() > 0.8 ? 2 : 1, roll() > 0.8 ? 2 : 1).fill(0xfff3cf) })

    const add = <T extends Container>(g: T, to = this.lit) => { to.addChild(g); return g }
    for (let i = 0; i < 7; i++) {
      const g = add(new Graphics())
      const s = 0.6 + roll() * 0.9
      for (const [x, y, r] of [[-22, 0, 9], [-9, -6, 13], [8, -4, 11], [22, 1, 8]]) g.circle(x * s, y * s, r * s).fill(0xfffaf0)
      g.rect(-24 * s, 0, 48 * s, 8 * s).fill(0xfffaf0).rect(-20 * s, 7 * s, 40 * s, 2).fill(0xf3dfc4)
      g.alpha = 0.92
      g.position.set(roll() * w, h * (0.05 + roll() * 0.42))
      this.clouds.push({ g, speed: 2 + s * 4 })
    }
    // the salary balloon
    this.balloon = add(new Graphics())
    const b = this.balloon
    b.circle(0, 0, 21).fill(0xe98a63).ellipse(0, 0, 13, 21).fill(0xffd98c).ellipse(0, 0, 5, 21).fill(0xe98a63).circle(0, 0, 21).stroke({ color: LINE, width: 1.5 })
    b.moveTo(-13, 17).lineTo(-6, 31).moveTo(13, 17).lineTo(6, 31).stroke({ color: LINE, width: 1 }).rect(-7, 31, 14, 9).fill(0xb87a45).stroke({ color: LINE, width: 1.5 })
    b.y = h * 0.2

    for (let i = 0; i < 6; i++) { const g = add(new Graphics()); g.position.set(i * 13, Math.abs(i - 2) * 7); this.birds.push(g) }

    const ridge = (depth: number, base: number, rise: number, color: number, seed: number) => {
      const layer = add(new Container())
      const g = layer.addChild(new Graphics())
      const top = (x: number) => h * base - rise * (0.5 + 0.32 * Math.sin(x / 71 + seed) + 0.18 * Math.sin(x / 29 + seed * 2))
      const pts: number[] = []
      for (let x = -80; x <= w + 80; x += 6) pts.push(x, top(x))
      g.poly([...pts, w + 80, h + 10, -80, h + 10]).fill(color)
      g.moveTo(pts[0], pts[1])
      for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1])
      g.stroke({ color: shade(color, 0.72), width: 2 })
      this.hills.push({ g: layer, depth })
      return { g, layer, top }
    }
    ridge(0.03, 0.66, 88, 0xb5d6bb, 1)
    const mid = ridge(0.07, 0.76, 74, 0x9cc78c, 4)
    for (let x = 14; x < w; x += 46 + roll() * 60) {
      const y = mid.top(x) + 3
      if (roll() < 0.3) { // a windmill, for something that turns
        mid.g.poly([x - 5, y, x + 5, y, x + 3, y - 27, x - 3, y - 27]).fill(0xfbe7c4).stroke({ color: LINE, width: 1 }).poly([x - 5, y - 26, x, y - 33, x + 5, y - 26]).fill(0xd9775a)
        const m = mid.layer.addChild(new Graphics())
        for (const a of [0, 1, 2, 3]) { const r = (a * Math.PI) / 2; m.moveTo(0, 0).lineTo(Math.cos(r) * 15, Math.sin(r) * 15).stroke({ color: 0xfffaf0, width: 3 }) }
        m.circle(0, 0, 2).fill(LINE)
        m.position.set(x, y - 26)
        this.mills.push(m)
      } else this.pine(mid.g, x, y, 0.7 + roll() * 0.3, 0x79ad72)
    }
    const near = ridge(0.13, 0.9, 84, 0x86b765, 9)
    for (let x = 6; x < w; x += 34 + roll() * 52) {
      const y = near.top(x) + 4
      const what = roll()
      if (what < 0.22) this.hut(near.g, x, y, roll)
      else if (what < 0.34) this.lookout(near.g, x, y)
      else if (what < 0.72) this.tree(near.g, x, y, 0.8 + roll() * 0.5, roll() > 0.75 ? 0xf0b862 : 0x5f9a52)
      else for (let i = 0; i < 4; i++) near.g.circle(x + i * 5, y + 7 + (i % 2) * 5, 1.5).fill([0xffd873, 0xf4a08a, 0xfffaf0][i % 3])
    }

    // floating platforms, because every good battlefield has them
    for (const [px, py, s] of [[0.09, 0.3, 1], [0.9, 0.42, 1.15], [0.62, 0.1, 0.7]]) {
      const g = add(new Graphics())
      g.poly([-34 * s, 0, 34 * s, 0, 24 * s, 9 * s, 10 * s, 13 * s, 2 * s, 21 * s, -9 * s, 12 * s, -25 * s, 9 * s]).fill(0xb98a5e).stroke({ color: LINE, width: 1.5 })
      g.roundRect(-36 * s, -4 * s, 72 * s, 8 * s, 4 * s).fill(0x9ccb68).stroke({ color: LINE, width: 1.5 })
      this.tree(g, -16 * s, -3 * s, 0.7 * s, 0x5f9a52)
      g.rect(8 * s, -14 * s, 15 * s, 10 * s).fill(0xd6a062).stroke({ color: LINE, width: 1 }).moveTo(8 * s, -14 * s).lineTo(23 * s, -4 * s).moveTo(23 * s, -14 * s).lineTo(8 * s, -4 * s).stroke({ color: LINE, width: 1 })
      g.position.set(w * px, h * py)
      this.isles.push({ g, y: h * py, phase: px * 9 })
    }
    for (const [x, y, reach, color] of [[0.2, 0.86, 0.5, 0xe0704f], [0.46, 0.84, 0.66, 0x4f9d99], [0.95, 0.86, 0.58, 0xf0b13f]]) this.kites.push({ g: add(new Graphics()), x: w * x, y: h * y, reach: h * reach, color })
    for (let i = 0; i < 8; i++) {
      const g = add(new Graphics(), this.glow)
      g.circle(0, 0, 9).fill({ color: 0xffb562, alpha: 0.22 }).poly([-3, -5, 3, -5, 4, 4, -4, 4]).fill(0xffc873).rect(-2, 2, 4, 2).fill(0xfff3cf)
      this.lanterns.push({ g, x: roll() * w, y: roll() * h, speed: 5 + roll() * 6 })
    }
    for (let i = 0; i < 16; i++) this.flies.push({ g: add(new Graphics(), this.glow).circle(0, 0, 3).fill({ color: 0xffe07a, alpha: 0.25 }).circle(0, 0, 1).fill(0xfff2a8), x: roll() * w, y: h * (0.6 + roll() * 0.36), phase: roll() * 9 })
    this.paintSky()
    this.step(0)
  }

  private pine(g: Graphics, x: number, y: number, s: number, c: number) {
    g.rect(x - 1, y - 5 * s, 3, 6 * s).fill(0x8a6242)
    for (let i = 0; i < 3; i++) g.poly([x - (10 - i * 2.5) * s, y - (4 + i * 7) * s, x + (10 - i * 2.5) * s, y - (4 + i * 7) * s, x, y - (17 + i * 7) * s]).fill(shade(c, 1 + i * 0.07))
  }
  private tree(g: Graphics, x: number, y: number, s: number, c: number) {
    g.rect(x - 2 * s, y - 12 * s, 4 * s, 13 * s).fill(0x8a6242)
    g.circle(x, y - 20 * s, 12 * s).fill(c).stroke({ color: shade(c, 0.66), width: 1.5 }).circle(x - 4 * s, y - 24 * s, 6 * s).fill(shade(c, 1.16))
  }
  private hut(g: Graphics, x: number, y: number, roll: () => number) {
    g.rect(x - 11, y - 14, 22, 15).fill([0xffe0a8, 0xf7c9b0, 0xcfe3cf][Math.floor(roll() * 3)]).stroke({ color: LINE, width: 1.5 })
    g.poly([x - 15, y - 13, x, y - 26, x + 15, y - 13]).fill(0xc96a4c).stroke({ color: LINE, width: 1.5 })
    g.rect(x - 7, y - 10, 5, 5).fill(0xffd873).stroke({ color: LINE, width: 1 }).rect(x + 2, y - 9, 5, 10).fill(0x9a6238)
  }
  private lookout(g: Graphics, x: number, y: number) {
    g.moveTo(x - 7, y).lineTo(x - 5, y - 28).moveTo(x + 7, y).lineTo(x + 5, y - 28).moveTo(x - 7, y - 4).lineTo(x + 6, y - 18).moveTo(x + 7, y - 4).lineTo(x - 6, y - 18).stroke({ color: 0x8a6242, width: 2 })
    g.rect(x - 10, y - 36, 20, 9).fill(0xc99560).stroke({ color: LINE, width: 1.5 }).poly([x - 12, y - 43, x, y - 51, x + 12, y - 43]).fill(0x7f9a58).stroke({ color: LINE, width: 1.5 })
    g.rect(x, y - 62, 1, 12).fill(LINE).rect(x + 1, y - 62, 9, 5).fill(0xe0704f)
  }

  private paintSky() {
    const { w, h, now } = this
    this.sky.clear()
    const bands = 16
    for (let i = 0; i < bands; i++) this.sky.rect(0, Math.floor((h * 0.8 * i) / bands), w, Math.ceil((h * 0.8) / bands) + 1).fill(i < bands / 2 ? mix(now.top, now.mid, (i * 2) / bands) : mix(now.mid, now.low, (i * 2 - bands) / (bands - 2)))
    this.sky.rect(0, h * 0.8, w, h * 0.2 + 1).fill(now.low)
    this.lit.tint = this.air.tint = now.tint
  }
  setNight(k: number) { this.night = k }

  /** `drift` is how far the phone camera has moved, for a little depth. */
  update(dt: number, drift = 0) {
    const want = blend(LOOKS[this.weather], LOOKS.night, this.night)
    if (want.top !== this.now.top || want.low !== this.now.low) {
      const k = Math.min(1, dt * 3)
      const next = blend(this.now, want, k)
      // rounding would otherwise stop just short of the target forever
      this.now = next.top === this.now.top && next.low === this.now.low ? want : next
      this.paintSky()
    }
    this.sun.alpha = 1 - this.night
    this.moon.alpha = this.night
    this.glow.alpha = this.night
    for (const { g, depth } of this.hills) g.x = Math.max(-78, Math.min(78, drift * depth))
    this.step(calm.matches ? 0 : dt)
  }

  private step(dt: number) {
    this.t += dt
    const { t, w, h } = this
    this.stars.forEach((s, i) => { s.alpha = this.night * (0.55 + 0.45 * Math.sin(t * 1.6 + i * 2.1)) })
    for (const { g, speed } of this.clouds) { g.x += speed * dt; if (g.x > w + 50) g.x = -50 }
    for (const { g, y, phase } of this.isles) g.y = y + Math.sin(t * 0.9 + phase) * 4
    for (const m of this.mills) m.rotation = t * 0.9
    this.balloon.position.set(((t * 7 + w * 0.42) % (w + 90)) - 45, h * 0.2 + Math.sin(t * 0.6) * 7)
    this.birds.forEach((g, i) => {
      const flap = Math.sin(t * 9 + i) * 3
      g.x = w + 60 - ((t * 22 + 40) % (w + 260)) + i * 13
      g.clear().moveTo(-5, -flap).lineTo(0, 0).lineTo(5, -flap).stroke({ color: 0x6f5443, width: 1.5 })
      g.y = h * 0.28 + Math.abs(i - 2) * 7
    })
    for (const { g, x, y, reach, color } of this.kites) {
      const sway = Math.sin(t * 0.8 + x) * 24
      const kx = x + sway + 26, ky = y - reach + Math.cos(t * 1.1 + x) * 9
      g.clear().moveTo(x, y).quadraticCurveTo(x + 4, y - reach * 0.4, kx, ky).stroke({ color: 0xfffaf0, width: 1, alpha: 0.7 })
      g.poly([kx, ky - 11, kx + 8, ky, kx, ky + 11, kx - 8, ky]).fill(color).stroke({ color: LINE, width: 1.2 }).moveTo(kx, ky + 11)
      for (let i = 1; i < 5; i++) g.lineTo(kx + Math.sin(t * 5 + i) * 3, ky + 11 + i * 5)
      g.stroke({ color, width: 1.5 })
    }
    for (const l of this.lanterns) {
      l.y -= l.speed * dt
      if (l.y < -12) l.y = h * 0.9
      l.g.position.set(l.x + Math.sin(t * 0.5 + l.x) * 8, l.y)
    }
    for (const f of this.flies) {
      f.g.position.set(f.x + Math.sin(t * 0.7 + f.phase) * 16, f.y + Math.sin(t * 1.1 + f.phase * 2) * 9)
      f.g.alpha = 0.5 + 0.5 * Math.sin(t * 2.5 + f.phase * 3)
    }
    this.fly(dt)
  }

  /** The troopers wander the sky and throw coins at each other. */
  private fly(dt: number) {
    const { w, h, t } = this
    for (const p of this.troopers) {
      p.think -= dt
      if (p.think <= 0) {
        p.think = 1.5 + Math.random() * 2.5
        p.goal = { x: 30 + Math.random() * (w - 60), y: h * (0.08 + Math.random() * 0.34) }
      }
      p.vx += Math.max(-60, Math.min(60, (p.goal.x - p.x) * 0.9)) * dt
      p.vy += Math.max(-70, Math.min(70, (p.goal.y - p.y) * 2)) * dt
      p.vx *= 1 - 0.6 * dt
      p.vy *= 1 - 1.4 * dt
      p.x = Math.max(14, Math.min(w - 14, p.x + p.vx * dt))
      p.y = Math.max(16, Math.min(h * 0.6, p.y + p.vy * dt))
      p.spin = Math.max(0, p.spin - dt * 1.4)
      const way = p.vx < 0 ? -1 : 1
      p.c.position.set(Math.round(p.x), Math.round(p.y + Math.sin(t * 3 + p.reload) * 2))
      p.c.scale.set(way * 2, 2)
      p.c.rotation = way * (Math.min(0.35, Math.abs(p.vx) / 140) + p.spin * Math.PI * 2)
      const push = 5 + Math.random() * 6
      p.flame.clear().poly([-9, 5, -3, 5, -6, 6 + push]).fill(0xffa94d).poly([-7.5, 5, -4.5, 5, -6, 4 + push * 0.6]).fill(0xfff0b8)
      p.reload -= dt
      if (p.reload < 0) {
        p.reload = 1.2 + Math.random() * 2.2
        const foe = this.troopers.filter((o) => o !== p)[Math.floor(Math.random() * (this.troopers.length - 1))]
        const dx = foe.x - p.x, dy = foe.y - p.y, d = Math.hypot(dx, dy) || 1
        const g = new Graphics().circle(0, 0, 4).fill(0xffd05a).stroke({ color: 0x9a6412, width: 1 })
        g.position.set(p.x, p.y)
        this.air.addChildAt(g, 0)
        this.coins.push({ g, vx: (dx / d) * 120, vy: (dy / d) * 120 - 18, life: 2.2, by: p })
      }
    }
    this.coins = this.coins.filter((c) => {
      c.life -= dt
      c.vy += 26 * dt
      c.g.x += c.vx * dt
      c.g.y += c.vy * dt
      const hit = this.troopers.find((p) => p !== c.by && Math.hypot(p.x - c.g.x, p.y - c.g.y) < 17)
      if (hit) { hit.spin = 1; hit.vx += c.vx * 0.5; hit.vy -= 30 }
      if (!hit && c.life > 0) return true
      c.g.destroy()
      return false
    })
  }
}

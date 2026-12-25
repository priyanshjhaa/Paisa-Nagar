import { Application, Container, Graphics, Polygon, Sprite, TextureSource } from 'pixi.js'
import { phone, sideways } from '../screen'
import { Backdrop } from './backdrop'
import type { Post } from './crowd'
import { box, faceL, faceR, ground, iso, quad, shade, type P } from './iso'
import { aunty, bro, cow, dadi, uncle } from './sprites'

const calm = matchMedia('(prefers-reduced-motion: reduce)')

export interface Heights { sip: number; stocks: number; epf: number; vault: number; wall: number }
/** Heights are in pixels. These turn months of bills into pixels.
 * Building height from months of bills held there. It flattens out so crores still fit on screen. */
const rise = (months: number, base: number, k: number) => Math.min(150, base + k * Math.log1p(Math.max(0, months)))
export const tall = { sip: (m: number) => rise(m, 12, 38), stocks: (m: number) => rise(m, 18, 50), vault: (m: number) => rise(m, 12, 14), epf: (m: number) => rise(m, 16, 4.6), wall: (cover: number) => 2 + Math.min(cover, 8) * 13 }

/** The town itself: scenery, buildings that resize with balances, and lighting. */
export class Scene {
  app = new Application()
  /** The hills, the sky and the coin fight. */
  back = new Backdrop()
  root = new Container()
  world = new Container()
  things = new Container({ sortableChildren: true })
  lights = new Container()
  uncle = this.person(uncle, 3.6, 7.3)
  aunty = this.person(aunty, 5.9, 13.2)
  bro = this.person(bro, 13.2, 4.6)
  dadi = this.person(dadi, 5.6, 4.6)
  vault = this.thing(8.5)
  epf = this.thing(5.6)
  train = new Container()
  cannon = new Container()
  sip = this.thing(13.6)
  towers = this.thing(15.6)
  private wall: Graphics[] = []
  private cow = this.person(cow, 9, 13.6)
  private auto = this.thing(0)
  private scale = 2
  private t = 0
  private flying = 0
  private night = 0
  heights: Heights = { sip: 0, stocks: 0, epf: 0, vault: 0, wall: 0 }
  /** Extra space above the town on phones, in CSS pixels. */
  headroom = 0
  /** Height of the buttons along the top of a phone, in CSS pixels. */
  readonly lid = 110
  /** Height of the panels along the bottom of a phone, in CSS pixels. */
  dock = 70
  /** On phones the town is bigger than the screen and a camera moves over it. */
  private roams = false
  private focus: () => P = () => iso(9, 9)
  private moving = false
  private focusAt = 0
  private held?: P
  private heldAt = -1e9
  private movedAt = -1e9
  /** Picks up, carries and drops people. Without one, a drag only moves the camera. */
  carrier?: { can(post: Post): boolean; start(post: Post, at: P): void; move(at: P): void; drop(at: P | null): void }
  /** Where the finger is while carrying, so the camera can move underneath it. */
  private finger?: { x: number; y: number }
  press!: (e: PointerEvent, post?: Post) => void
  /** Called when a building is tapped. */
  onPlace?: (post: Post) => void
  private plaza = new Container()
  /** How high the autos fly. */
  sky = 0

  async init(canvas: HTMLCanvasElement) {
    TextureSource.defaultOptions.scaleMode = 'nearest'
    await this.app.init({ canvas, antialias: false, backgroundAlpha: 0, resolution: 1, width: 640, height: 400, roundPixels: true })
    this.app.stage.addChild(this.back.view, this.root)
    this.root.addChild(this.world, this.lights)
    this.drawGround()
    this.world.addChild(this.plaza, this.things)
    this.drawScenery()
    this.drawTrain()
    this.drawCannon()
    this.drawLights()
    this.drawAuto()
    for (let y = 2; y < 17; y++) if (y !== 8 && y !== 9) {
      const g = this.thing(15.4 + y + 0.6)
      g.label = String(y)
      this.wall.push(g)
    }
    this.plaza.hitArea = new Polygon([iso(6.9, 6.9), iso(11.1, 6.9), iso(11.1, 11.1), iso(6.9, 11.1)].flatMap((p) => [p.x, p.y]))
    for (const [post, parts] of this.places()) for (const part of parts) {
      part.eventMode = 'static'
      part.cursor = 'pointer'
      part.on('pointertap', () => { if (!this.dragged) this.onPlace?.(post) })
    }
    // The named characters are larger than life so they never get lost in their own crowds.
    for (const c of [this.uncle, this.aunty, this.bro, this.dadi]) c.scale.set(2)
    this.place(this.uncle, 3.9, 6.5)
    this.uncle.zIndex = 14.4
    this.aunty.zIndex = 25
    this.setNight(0)
    this.fit()
    this.drag(canvas)
    addEventListener('resize', () => this.fit())
  }

  private thing(z: number) {
    const g = new Graphics()
    g.zIndex = z
    this.things.addChild(g)
    return g
  }
  person(tex: ConstructorParameters<typeof Sprite>[0] & object, x: number, y: number, z = 0) {
    const s = new Sprite(tex as never)
    s.anchor.set(0.5, 1)
    this.place(s, x, y, z)
    this.things.addChild(s)
    return s
  }
  place(o: Container, x: number, y: number, z = 0) {
    const p = iso(x, y, z)
    o.position.set(p.x, p.y)
    o.zIndex = x + y
  }

  fit() {
    const w = innerWidth, h = innerHeight
    const narrow = phone()
    const roomH = sideways() ? h - 70 : narrow ? h - 400 : h - 20
    // Time travel (headroom) compares the whole skyline, so there everything stays in view.
    this.roams = narrow && !this.headroom
    const whole = Math.min(w / 636, roomH / 410)
    this.scale = this.roams ? Math.max(whole, Math.min(1, Math.max(0.8, roomH / 410))) : Math.max(0.55, whole)
    this.app.renderer.resize(Math.ceil(w / this.scale), Math.ceil(h / this.scale))
    this.back.resize(Math.ceil(w / this.scale), Math.ceil(h / this.scale))
    this.app.canvas.style.width = `${Math.ceil(w / this.scale) * this.scale}px`
    this.app.canvas.style.height = `${Math.ceil(h / this.scale) * this.scale}px`
    if (this.roams) return this.aim(1)
    const top = narrow && !sideways() ? (this.headroom || 80 + Math.max(0, roomH - 80 - 410 * this.scale) / 2) / this.scale + 74 : ((sideways() && this.headroom ? h - 100 : h) / this.scale - 410) / 2 + 74
    this.root.position.set(Math.round(w / this.scale / 2 - 16), Math.round(top))
  }
  /** Turns the phone camera towards a spot, or keeps it on something that moves. */
  look(at: P | (() => P)) {
    this.moving = typeof at === 'function'
    this.focus = typeof at === 'function' ? at : () => at
    this.focusAt = performance.now()
  }
  get canRoam() { return this.roams }
  /** True just after a drag, so letting go does not count as a tap. */
  get dragged() { return performance.now() - this.movedAt < 250 }

  /** The part of the screen not covered by panels, in town pixels. Sideways, the plan sits on the right. */
  private free() {
    const side = sideways()
    const right = side && this.dock > 300 ? 346 : 0
    return { w: (innerWidth - right) / this.scale, top: (side ? 50 : this.lid) / this.scale, bottom: (innerHeight - (side ? 8 : this.dock)) / this.scale }
  }
  /** Where the town must sit for a point to be in the middle of the free space, without showing past its edges. */
  private seat(p: P): P {
    const { w, top, bottom } = this.free()
    const fit = (want: number, lo: number, hi: number, a: number, b: number) => (b - a >= hi - lo ? (a + b - lo - hi) / 2 : Math.max(b - hi, Math.min(a - lo, want)))
    return { x: fit(w / 2 - p.x, -300, 344, 0, w), y: fit((top + bottom) / 2 - p.y, -84, 326, top, bottom) }
  }
  private aim(k: number) {
    // A drag wins for a moment, then the camera goes back to work if there is something newer to see.
    if (this.held && performance.now() - this.heldAt > 2500 && (this.moving || this.focusAt > this.heldAt)) this.held = undefined
    const to = this.seat(this.held ?? this.focus())
    const { root } = this
    const near = (a: number, b: number) => (Math.abs(b - a) < 1 ? b : a + (b - a) * k)
    this.at = k === 1 ? to : { x: near(this.at.x, to.x), y: near(this.at.y, to.y) }
    root.position.set(Math.round(this.at.x), Math.round(this.at.y))
  }
  private at: P = { x: 0, y: 0 }

  private drag(canvas: HTMLCanvasElement) {
    let from: { id: number; x: number; y: number; at: P; post?: Post } | undefined
    let going = false
    this.press = (e, on) => {
      if (!e.isPrimary || e.button) return
      const hit = on ?? this.postAt(e.clientX, e.clientY)
      const post = hit && this.carrier?.can(hit) ? hit : undefined
      if (!post && !this.roams) return
      from = { id: e.pointerId, x: e.clientX, y: e.clientY, at: { ...this.at }, post }
      going = false
    }
    canvas.addEventListener('pointerdown', (e) => this.press(e))
    addEventListener('pointermove', (e) => {
      if (!from || e.pointerId !== from.id) return
      const dx = e.clientX - from.x, dy = e.clientY - from.y
      if (!going && Math.hypot(dx, dy) < 7) return
      this.movedAt = performance.now()
      if (from.post) {
        const at = this.toWorld(e.clientX, e.clientY)
        if (!going) {
          // from the middle of town, every place to drop them is in view
          this.held = undefined
          this.look(iso(9, 9))
          this.carrier!.start(from.post, at)
        }
        going = true
        this.finger = { x: e.clientX, y: e.clientY }
        this.carrier!.move(at)
        return
      }
      going = true
      const { w, top, bottom } = this.free()
      const mid = { x: w / 2, y: (top + bottom) / 2 }
      const x = from.at.x + dx / this.scale, y = from.at.y + dy / this.scale
      const seat = this.seat({ x: mid.x - x, y: mid.y - y })
      this.held = { x: mid.x - seat.x, y: mid.y - seat.y }
      this.heldAt = performance.now()
      this.aim(1)
    })
    for (const end of ['pointerup', 'pointercancel'] as const) addEventListener(end, (e) => {
      if (e.pointerId !== from?.id) return
      if (going) this.movedAt = performance.now()
      if (going && from.post) this.carrier!.drop(end === 'pointerup' ? this.toWorld(e.clientX, e.clientY) : null)
      from = undefined
      going = false
      this.finger = undefined
    })
  }
  toWorld(x: number, y: number): P { return { x: x / this.scale - this.root.x, y: y / this.scale - this.root.y } }
  /** The building drawn at a point on the page. */
  private postAt(x: number, y: number): Post | undefined {
    const o = this.app.renderer.events.rootBoundary.hitTest(x / this.scale, y / this.scale)
    return this.places().find(([, parts]) => parts.includes(o))?.[0]
  }
  /** World pixels to CSS pixels, for DOM labels. */
  toScreen(p: P): P {
    return { x: (p.x + this.root.x) * this.scale, y: (p.y + this.root.y) * this.scale }
  }

  setNight(k: number) {
    this.night = k
    this.back.setNight(k)
    const c = (a: number, b: number) => Math.round(a + (b - a) * k)
    this.world.tint = (c(255, 186) << 16) | (c(255, 160) << 8) | c(255, 206)
    this.lights.alpha = k
  }

  setHeights(h: Heights) {
    this.heights = h
    this.drawSip(h.sip)
    this.drawTowers(h.stocks)
    this.drawVault(h.vault)
    this.drawEpf(h.epf)
    for (const g of this.wall) this.drawWall(g.clear(), Number(g.label), h.wall)
  }

  shake(g: Container, amount = 3): (k: number) => void {
    if (calm.matches) return () => {}
    return (k: number) => { g.pivot.x = k >= 1 ? 0 : Math.round(Math.sin(k * 40) * amount * (1 - k)) }
  }
  private places(): [Post, Container[]][] {
    return [['chowk', [this.plaza]], ['wall', this.wall], ['sip', [this.sip]], ['stocks', [this.towers]], ['epf', [this.epf]], ['vault', [this.vault]], ['cannon', [this.cannon]]]
  }
  /** The middle of a building, in world pixels. */
  middle(post: Post): P {
    const h = this.heights
    return { chowk: iso(9, 9), wall: iso(15.7, 13, h.wall / 2), sip: iso(3.4, 13.1, h.sip / 2), stocks: iso(12.8, 4.3, h.stocks / 2), epf: iso(2.8, 5, 12), vault: iso(6.2, 4.6, h.vault / 2), cannon: iso(13.4, 12.2, 8) }[post]
  }
  /** Lets a building show that it felt the tap. */
  parts(post: Post) { return this.places().find(([p]) => p === post)![1] }
  /** Pictures for the guide. */
  async picture(target: Container) { return this.app.renderer.extract.base64({ target, resolution: 3 }) }
  plazaPicture() {
    const g = new Graphics()
    ground(g, 0, 0, 4.2, 4.2, 0xe39a6c)
    for (let x = 0; x < 8; x++) for (let y = 0; y < 8; y++) if ((x + y) % 2) ground(g, 0.1 + x / 2, 0.1 + y / 2, 0.6 + x / 2, 0.6 + y / 2, 0xf8c98f)
    const r = iso(2.1, 2.1)
    g.ellipse(r.x, r.y, 17, 8).fill(0xe0218a).ellipse(r.x, r.y, 13, 6).fill(0xffd23f).ellipse(r.x, r.y, 8, 4).fill(0x1fa89a)
    return g
  }
  get wallParts() { return this.wall }

  private drawGround() {
    const g = new Graphics()
    // the rock it floats on
    g.poly([-288, 158, -262, 196, -214, 210, -176, 246, -118, 262, -72, 304, -8, 322, 30, 350, 66, 326, 128, 300, 166, 262, 226, 236, 268, 204, 320, 174, 32, 322]).fill(0x9a7150).stroke({ color: 0x5b4030, width: 1.5, alpha: 0.7 })
    g.poly([-214, 210, -176, 246, -118, 262, -72, 304, -8, 322, 30, 350, 32, 322, -200, 204]).fill(0xb68a63)
    // the slab of earth the town sits on
    faceL(g, 18, 0, 20, -16, 0, 0xc58a5c); faceR(g, 20, 0, 18, -16, 0, 0x9a6547)
    faceL(g, 18, 0, 20, -5, 0, 0x86b052); faceR(g, 20, 0, 18, -5, 0, 0x6a9448)
    ground(g, 0, 0, 20, 18, 0xa6d06a)
    for (let i = 0; i < 150; i++) {
      const x = (i * 7.31) % 19.6, y = (i * 4.77) % 17.6
      const p = iso(x + 0.2, y + 0.2)
      g.rect(p.x, p.y, i % 3 ? 2 : 1, 1).fill(i % 4 ? 0x8bbb55 : 0xd3ec95)
    }
    // railway
    ground(g, 0, 0.5, 20, 1.7, 0xb09a86)
    for (let x = 0.2; x < 20; x += 0.5) ground(g, x, 0.6, x + 0.18, 1.6, 0x6b4630)
    ground(g, 0, 0.8, 20, 0.88, 0xe5e8f2); ground(g, 0, 1.32, 20, 1.4, 0xe5e8f2)
    ground(g, 3, 1.9, 11, 2.9, 0xd9d3e6); ground(g, 3, 1.9, 11, 2.05, 0xffd23f)
    // roads
    ground(g, 0, 8.2, 20, 9.8, 0x8b7f86)
    ground(g, 8.2, 2.9, 9.8, 18, 0x8b7f86)
    for (let i = 0; i < 20; i++) ground(g, i + 0.2, 8.95, i + 0.7, 9.05, 0xf3e9a6)
    for (let i = 3; i < 18; i++) ground(g, 8.95, i + 0.2, 9.05, i + 0.7, 0xf3e9a6)
    // the Chowk
    ground(g, 6.9, 6.9, 11.1, 11.1, 0xe39a6c)
    for (let x = 0; x < 8; x++) for (let y = 0; y < 8; y++) if ((x + y) % 2) ground(g, 7 + x / 2, 7 + y / 2, 7.5 + x / 2, 7.5 + y / 2, 0xf8c98f)
    const r = iso(9, 9)
    g.ellipse(r.x, r.y, 17, 8).fill(0xe0218a).ellipse(r.x, r.y, 13, 6).fill(0xffd23f).ellipse(r.x, r.y, 8, 4).fill(0x1fa89a).ellipse(r.x, r.y, 3, 1.5).fill(0xffffff)
    // yards
    ground(g, 1, 6.1, 6.6, 8.15, 0xc9b78f)
    ground(g, 5.1, 11.4, 8.1, 16.2, 0xd8a56a)
    ground(g, 11, 5.4, 14.6, 8, 0xb9d9e8)
    ground(g, 10.4, 12.3, 13.5, 14.6, 0xc49a62)
    this.world.addChild(g)
  }

  private house(x: number, y: number, w: number, d: number, h: number, c: number) {
    const g = this.thing(x + y + 1)
    box(g, x, y, x + w, y + d, h, c)
    ground(g, x + 0.12, y + 0.12, x + w - 0.12, y + d - 0.12, shade(c, 0.9), h)
    for (let z = 5; z + 6 < h; z += 10) {
      for (let u = 0.3; u + 0.3 < w; u += 0.6) faceL(g, y + d, x + u, x + u + 0.28, z, z + 5, 0x2b4a7a)
      for (let u = 0.3; u + 0.3 < d; u += 0.6) faceR(g, x + w, y + u, y + u + 0.28, z, z + 5, 0x203660)
    }
    const p = iso(x + 0.5, y + 0.5, h) // the water tank
    g.rect(p.x - 4, p.y - 7, 7, 7).fill(0x22243a).rect(p.x - 3, p.y - 8, 5, 1).fill(0x44486a)
  }
  private tree(x: number, y: number, s = 1) {
    const g = this.thing(x + y)
    const p = iso(x, y)
    g.rect(p.x - 1, p.y - 8, 3, 8).fill(0x7a4a24)
    g.circle(p.x, p.y - 13 * s, 8 * s).fill(0x6aa257).stroke({ color: 0x47703c, width: 1 }).circle(p.x - 3, p.y - 16 * s, 5 * s).fill(0x8cc070)
  }

  private drawScenery() {
    this.house(1.2, 2.3, 1.5, 1.2, 18, 0xffd23f)
    this.house(1, 10.3, 1.4, 1, 18, 0xa98be8)
    this.house(1.2, 15.4, 1.8, 1.4, 28, 0x59c9d6)
    this.house(10.6, 15.6, 1.6, 1.4, 22, 0xffa24d)
    this.house(16.8, 3, 1.4, 1.4, 14, 0xe9e0c8)
    this.house(16.9, 11, 1.4, 1.3, 14, 0xff8fb1)
    for (const [x, y, s] of [[0.7, 4.6, 1], [11.6, 2.6, 1.1], [14.6, 2.4, 1], [18.8, 6, 1.2], [17, 17.2, 1], [4, 16.9, 1.1], [7.4, 17.2, 1], [12.9, 17, 1], [0.6, 13, 1.2], [18.9, 16.8, 1], [6.9, 6.2, 0.8]]) this.tree(x, y, s)

    // chai stall
    const c = this.thing(16.2)
    box(c, 9.95, 6.95, 11, 7.8, 9, 0x2f6fde)
    for (let i = 0; i < 6; i++) quad(c, [iso(9.8 + i * 0.23, 6.85, 19), iso(10.03 + i * 0.23, 6.85, 19), iso(10.03 + i * 0.23, 8.15, 14), iso(9.8 + i * 0.23, 8.15, 14)], i % 2 ? 0xffffff : 0xe8336d)

    // station awning
    const s = this.thing(3.4)
    for (const x of [3.4, 5.4, 7.4]) { const p = iso(x, 2.75); s.rect(p.x, p.y - 20, 2, 20).fill(0x8b2f4a) }
    ground(s, 3.1, 2, 7.8, 2.9, 0xd1305c, 20); faceL(s, 2.9, 3.1, 7.8, 17, 20, 0xffd23f)
  }

  private drawSip(h: number) {
    const g = this.sip.clear()
    box(g, 2, 11.6, 4.9, 14.6, h, 0xd9603f)
    for (let z = 3; z < h; z += 3) { faceL(g, 14.6, 2, 4.9, z, z + 0.7, 0x9c3f2c); faceR(g, 4.9, 11.6, 14.6, z, z + 0.7, 0x74301f) }
    for (let z = 4; z + 8 < h; z += 12) {
      for (let u = 2.3; u < 4.6; u += 0.7) faceL(g, 14.6, u, u + 0.36, z, z + 7, 0xffe08a)
      for (let u = 11.9; u < 14.3; u += 0.7) faceR(g, 4.9, u, u + 0.36, z, z + 7, 0xd9a64a)
    }
    // scaffolding: Aunty is never finished
    for (const [x, y] of [[2, 14.6], [3.4, 14.6], [4.9, 14.6], [4.9, 13.1], [4.9, 11.6]]) { const p = iso(x, y, h); g.rect(p.x, p.y - 9, 1, 11).fill(0xf0c98a) }
    faceL(g, 14.6, 2, 4.9, h + 6, h + 7.2, 0xf0c98a); faceR(g, 4.9, 11.6, 14.6, h + 6, h + 7.2, 0xc99a5a)
  }

  private drawTowers(h: number) {
    const g = this.towers.clear()
    const tower = (x0: number, y0: number, x1: number, y1: number, t: number, c: number) => {
      box(g, x0, y0, x1, y1, t, c)
      for (let z = 4; z < t - 2; z += 5) { faceL(g, y1, x0 + 0.12, x1 - 0.12, z, z + 2.4, 0xc8f6ff); faceR(g, x1, y0 + 0.12, y1 - 0.12, z, z + 2.4, 0x5fb4dc) }
    }
    tower(11.4, 3.4, 12.6, 4.6, h * 0.72, 0x3a9fd8)
    tower(12.7, 3.6, 14.1, 5.1, h, 0x2f7fd0)
    this.place(this.bro, 13.4, 4.4, h)
    this.bro.zIndex = 15.7
  }

  /** EPF Bhavan: stone, columns, dome, unmoved since 1952. */
  private drawEpf(h: number) {
    const e = this.epf.clear()
    box(e, 1.4, 4.1, 4.2, 6, 4, 0xcfc6b8)
    box(e, 1.6, 4.3, 4, 5.8, h, 0xe9e0cf, 4)
    for (let u = 1.8; u < 4; u += 0.42) faceL(e, 5.8, u, u + 0.16, 5, h + 1, 0xfffaf0)
    for (let u = 4.5; u < 5.8; u += 0.42) faceR(e, 4, u, u + 0.16, 5, h + 1, 0xb8ab98)
    const d = iso(2.8, 5.05, h + 4)
    e.ellipse(d.x, d.y, 13, 6).fill(0xb8ab98).ellipse(d.x, d.y - 6, 12, 11).fill(0x3fb08a).ellipse(d.x - 3, d.y - 9, 5, 6).fill(0x6fd0aa)
    e.rect(d.x, d.y - 27, 1, 11).fill(0x5a4632).rect(d.x + 1, d.y - 27, 7, 4).fill(0xff9a2e)
  }

  /** Dadi's steel almirah, scaled up to the size of her trust issues. */
  private drawVault(h: number) {
    const g = this.vault.clear()
    box(g, 5, 3.8, 7.4, 5.2, h, 0x7f8fb0)
    faceL(g, 5.2, 5.15, 6.12, 2, h - 2, 0x9aabcc); faceL(g, 5.2, 6.28, 7.25, 2, h - 2, 0x9aabcc)
    const p = iso(6.05, 5.2, h / 2)
    g.circle(p.x, p.y, 3).fill(0xffd23f).circle(p.x, p.y, 1).fill(0x7a4a24)
    box(g, 4.9, 3.7, 7.5, 5.3, 2, 0xffd23f, h)
    this.place(this.dadi, 6.2, 4.6, h + 2)
    this.dadi.zIndex = 8.6
  }

  private drawWall(g: Graphics, y: number, h: number) {
    box(g, 15.4, y, 16, y + 1, h, 0xf2a65a)
    for (let z = 3; z < h; z += 4) faceL(g, y + 1, 15.4, 16, z, z + 0.8, 0xa86430), faceR(g, 16, y, y + 1, z, z + 0.8, 0x7d4a28)
    if (h > 5) box(g, 15.4, y + 0.1, 16, y + 0.5, 4, 0xffc27a, h)
  }

  private drawTrain() {
    const cars = [0xe0218a, 0x2f6fde, 0x2f6fde, 0x2f6fde]
    // furthest car first so nearer ones overlap it correctly
    cars.forEach((c, i) => {
      const g = new Graphics()
      const x = i * 2.3
      box(g, x, 0.65, x + 2.1, 1.55, 15, c, 3)
      faceL(g, 1.55, x, x + 2.1, 8, 9.5, 0xffd23f)
      for (let u = 0.2; u < 1.8; u += 0.45) faceL(g, 1.55, x + u, x + u + 0.28, 11, 16, i ? 0xfff2b0 : 0x23264a)
      for (const u of [0.35, 1.6]) { const p = iso(x + u, 1.55, 2); g.circle(p.x, p.y, 3).fill(0x20101c) }
      if (!i) { const p = iso(0.6, 1.1, 18); g.rect(p.x - 2, p.y - 7, 5, 8).fill(0x20101c) }
      this.train.addChild(g)
    })
    this.things.addChild(this.train)
    this.setTrain(30)
  }
  setTrain(x: number) {
    this.train.position.set(x * 16, x * 8)
    this.train.zIndex = 2.2
    // off the edge of the island there is no track to stand on
    this.train.children.forEach((c, i) => { const at = x + i * 2.3; c.visible = at > -0.2 && at < 18.2 })
  }

  private drawCannon() {
    const g = new Graphics()
    g.poly([-7, -8, 13, -19, 17, -13, -3, -1]).fill(0x3a3d5c).poly([12, -20, 15, -22, 20, -13, 16, -11]).fill(0x23264a)
    g.circle(-2, -4, 6).fill(0xb8651b).circle(-2, -4, 4).fill(0xffd23f).circle(-2, -4, 1.5).fill(0x7a4a24)
    g.rect(1, -12, 9, 2).fill(0xe0218a)
    this.cannon.addChild(g)
    this.place(this.cannon, 13.4, 12.2)
    this.things.addChild(this.cannon)
  }

  private drawAuto() {
    const g = this.auto
    g.rect(-9, -8, 18, 6).fill(0x1fa85a).rect(-7, -14, 13, 7).fill(0xffd23f).rect(-4, -12, 6, 5).fill(0x23264a)
    g.rect(-8, -3, 4, 3).rect(4, -3, 4, 3).fill(0x20101c)
  }

  private drawLights() {
    const g = new Graphics()
    for (const [x, y, z, c] of [[7, 7, 14, 0xffc04d], [11, 11, 14, 0xffc04d], [7, 11, 14, 0xffc04d], [10.5, 7.8, 10, 0xff8a4d], [5.4, 2.8, 14, 0xffd98a], [4.5, 8.1, 12, 0xffd98a], [5.4, 14.6, 14, 0xffb04d], [12.6, 5.6, 14, 0x7de0ff], [15.7, 7.9, 22, 0xff8a3d], [15.7, 10.1, 22, 0xff8a3d]]) {
      const p = iso(x, y, z)
      g.circle(p.x, p.y, 26).fill({ color: c, alpha: 0.09 }).circle(p.x, p.y, 16).fill({ color: c, alpha: 0.14 }).circle(p.x, p.y, 7).fill({ color: c, alpha: 0.28 }).circle(p.x, p.y, 2).fill(0xfff6d0)
    }
    this.lights.addChild(g)
  }

  update(dt: number) {
    this.t += dt
    const t = this.t
    this.back.update(dt, this.roams ? this.root.x - innerWidth / this.scale / 2 : 0)
    if (this.roams) this.aim(calm.matches ? 1 : Math.min(1, dt * 3.5))
    if (this.finger) this.carrier?.move(this.toWorld(this.finger.x, this.finger.y))
    this.aunty.pivot.y = Math.sin(t * 5) > 0.6 ? 1 : 0
    this.dadi.pivot.y = Math.sin(t * 1.3) > 0.9 ? 1 : 0
    this.bro.pivot.y = Math.sin(t * 9) > 0 ? 1 : 0
    // the auto stays home at night; the cow does as it pleases
    this.auto.visible = this.night < 0.5
    const a = (t * 1.6) % 34
    const y = a < 17 ? 17.4 - a : a - 17 + 0.6
    this.place(this.auto, a < 17 ? 8.6 : 9.4, Math.max(3.4, Math.min(17.4, y)), this.flying)
    this.flying += (this.sky + (this.sky ? Math.sin(t * 2) * 3 : 0) - this.flying) * Math.min(1, dt * 2)
    this.place(this.cow, 9 + Math.sin(t * 0.07) * 0.5, 15 + Math.sin(t * 0.1) * 1.4)
  }
}

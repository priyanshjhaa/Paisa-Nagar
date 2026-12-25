import { Container, Graphics } from 'pixi.js'
import { rupees, signed } from '../engine/format'
import { citizenValue, expectedBills, monthsOfCover, netWorth, resolveMonth } from '../engine/month'
import { writePaper } from '../engine/paper'
import { sampleMonth, sampleTown } from '../engine/sample'
import type { Allocation, Attack, BillId, Town } from '../engine/types'
import { intro, newspaper } from '../ui/dialogs'
import { Hud, type Slot } from '../ui/hud'
import { Labels } from '../ui/labels'
import { Clock, ease, lerp } from './clock'
import { DreamTown } from './dreamtown'
import { AREAS, Crowd, type Post } from './crowd'
import { iso, type P } from './iso'
import { LINES, makeMonster } from './monsters'
import { Scene } from './scene'
import { rat } from './sprites'

const POST: Record<Slot, Post> = { wall: 'wall', sip: 'sip', stocks: 'stocks', prepay: 'cannon' }
const nobody = (): Allocation => ({ wall: 0, sip: 0, stocks: 0, prepay: 0 })
const month = sampleMonth

export class Game {
  scene = new Scene()
  clock = new Clock()
  crowd = new Crowd(this.scene.things)
  labels = new Labels((p) => this.scene.toScreen(p))
  hud = new Hud((s, d) => this.assign(s, d), () => this.nightfall?.(), () => this.toggleSpeed())
  /** What the town looks like right now. The engine decides what it becomes. */
  private town: Town = { ...sampleTown }
  private sent = nobody()
  private planning = false
  private nightfall?: () => void
  private unit = citizenValue(sampleTown)
  private quipAt = 0

  async start(canvas: HTMLCanvasElement) {
    await this.scene.init(canvas)
    this.scene.app.ticker.add((t) => {
      const dt = Math.min(t.elapsedMS, 250) / 1000 * this.clock.speed
      this.clock.update(dt)
      this.crowd.update(dt)
      this.scene.update(dt)
      this.labels.update()
    })
    this.signs()
    this.quips()
    this.stage(sampleTown)
    await document.fonts.ready
    const dream = new DreamTown(this, month)
    let mode = await intro()
    let from = sampleTown
    for (;;) {
      if (mode === 'dream') {
        await dream.play(from)
        mode = 'real'
      } else {
        this.stage(sampleTown)
        await this.payday()
        await this.plan()
        const result = await this.night()
        mode = await newspaper(writePaper(result), month.label)
        from = result.closing
      }
    }
  }

  /** Lets one of the three locals comment. */
  speak(who: 'uncle' | 'aunty' | 'bro', text: string) {
    const c = this.scene[who]
    this.labels.say(text, () => ({ x: c.x, y: c.y - 34 }), 2400)
  }

  private toggleSpeed() {
    this.clock.speed = this.clock.speed === 1 ? 3 : 1
    this.hud.speed(true, this.clock.speed > 1)
  }

  private signs() {
    const sign = (t: string, x: number, y: number, z: () => number) => this.labels.pin('sign', t, () => iso(x, y, z()))
    sign('EPF Bhavan', 2.8, 5, () => 56)
    sign('SIP Niwas', 3.4, 13.1, () => 34 + this.scene.heights.sip / 2400)
    sign('Bull Towers', 13.2, 4.4, () => 58 + this.scene.heights.stocks / 900)
    sign('The Wall', 15.7, 16, () => 14 + this.scene.heights.wallCover * 13)
    sign('Chowk', 7.4, 7.4, () => 14)
  }

  private quips() {
    const talk = (o: Container, up: number, lines: () => string[]) => {
      o.eventMode = 'static'
      o.cursor = 'pointer'
      o.on('pointertap', () => {
        if (performance.now() < this.quipAt) return
        this.quipAt = performance.now() + 1300
        const l = lines()
        this.labels.say(l[Math.floor(Math.random() * l.length)], () => ({ x: o.x, y: o.y - up }))
      })
    }
    talk(this.scene.uncle, 34, () => ['In my day we saved 40%.', 'Come back when I am 58.', '8.25%. Every year. Sitting.', 'Who is touching my corpus?'])
    talk(this.scene.aunty, 34, () => ['One brick a month, beta.', 'Market is down? More bricks.', 'I do not check the price. I check the date.'])
    talk(this.scene.bro, 34, () => ['Bro, trust me bro.', 'It is not a loss until you sell!', 'I have a very good feeling.'])
  }

  private redraw() {
    this.scene.setHeights({ sip: this.town.sip, stocks: this.town.stocks, wallCover: monthsOfCover(this.town.wall, month) })
    this.hud.worth(netWorth(this.town))
  }
  private heads = (n: number) => Math.round(n / this.unit)

  /** Makes buildings, crowds and net worth match these balances. */
  show(town: Town) {
    this.town = { ...town }
    this.redraw()
    for (const p of ['chowk', 'wall', 'sip', 'stocks', 'epf'] as const) this.crowd.setCount(p, this.heads(town[p]))
  }

  /** Clears the stage and starts again from the given town. */
  stage(town: Town) {
    this.sent = nobody()
    this.unit = citizenValue(town)
    this.crowd.clear()
    this.clock.speed = 1
    this.hud.speed(false, false)
    this.hud.planning(false)
    this.scene.setNight(0)
    this.scene.setTrain(30)
    this.show(town)
  }

  private async payday() {
    this.hud.phase(`Payday, ${month.label}`)
    this.hud.speed(true, this.clock.speed > 1)
    await this.clock.tween(2.4, (k) => this.scene.setTrain(lerp(20, 3, 1 - (1 - k) ** 2)))
    this.labels.pop(`Salary ${signed(month.salary)}`, iso(6, 2.4, 34), 'gain')

    const n = this.heads(month.salary)
    for (let i = 0; i < n; i++) {
      this.crowd.add('chowk', 1, { x: 3.4 + (i % 8), y: 2.4 }, [{ x: 9, y: 3 }, { x: 9, y: 6.5 }])
      await this.clock.wait(0.05)
    }
    this.town.chowk += month.salary
    this.redraw()
    await this.clock.wait(0.5)
    this.crowd.add('epf', this.heads(this.town.epf + month.epfContribution) - this.heads(this.town.epf), { x: 3.4, y: 2.4 }, [{ x: 0.6, y: 3.6 }, { x: 0.7, y: 6.4 }])
    this.town.epf += month.epfContribution
    this.redraw()
    this.labels.pop(`EPF ${signed(month.epfContribution)}`, iso(2.8, 5, 46), 'gain')
    this.labels.say('These ones are mine. See you at 58.', () => ({ x: this.scene.uncle.x, y: this.scene.uncle.y - 34 }), 3200)
    void this.clock.tween(2.6, (k) => this.scene.setTrain(lerp(3, -12, k * k)))
    await this.clock.wait(1)
  }

  private canAdd = (s: Slot) =>
    this.town.chowk >= this.unit && (s !== 'prepay' || this.town.loan - this.sent.prepay >= this.unit)

  private assign(s: Slot, dir: 1 | -1) {
    if (!this.planning || (dir > 0 ? !this.canAdd(s) : this.sent[s] === 0)) return
    const amt = this.unit * dir
    this.sent[s] += amt
    this.town.chowk -= amt
    // Cannon money stays yours until it is fired at the loan.
    if (s !== 'prepay') this.town[s] += amt
    if (dir > 0) this.crowd.move('chowk', POST[s], 1)
    else this.crowd.move(POST[s], 'chowk', 1)
    this.redraw()
    this.renderPlan()
  }

  private renderPlan() {
    this.hud.worth(netWorth(this.town) + this.sent.prepay)
    this.hud.render({
      sent: this.sent,
      chowk: this.town.chowk,
      forecast: expectedBills(month),
      citizen: this.unit,
      canAdd: this.canAdd,
      notes: {
        wall: `${rupees(this.town.wall)}, ${monthsOfCover(this.town.wall, month).toFixed(1)} months of bills`,
        sip: `${rupees(this.town.sip)} now`,
        stocks: `${rupees(this.town.stocks)} now`,
        prepay: `${rupees(this.town.loan)} still owed`,
      },
    })
  }

  private async plan() {
    this.hud.phase('Day. Who goes where?')
    this.clock.speed = 1
    this.hud.speed(false, false)
    this.planning = true
    this.hud.planning(true)
    this.renderPlan()
    await new Promise<void>((r) => { this.nightfall = r })
    this.nightfall = undefined
    this.planning = false
    this.hud.planning(false)
  }

  monster(id: BillId, at: P) {
    const m = makeMonster(id)
    this.scene.place(m, at.x, at.y)
    m.alpha = 0
    this.scene.things.addChild(m)
    const up = id === 'emi' ? 84 : id === 'delivery' ? 30 : 54
    // Speech bubbles can outlive the monster, so remember where it was last.
    let last: P = { x: m.x, y: m.y - up }
    const head = () => (m.destroyed ? last : (last = { x: m.x, y: m.y - up }))
    m.on('pointertap', () => {
      if (performance.now() < this.quipAt) return
      this.quipAt = performance.now() + 1300
      const l = LINES[id].poke
      this.labels.say(l[Math.floor(Math.random() * l.length)], head, 1600)
    })
    let at0 = at
    const walk = async (to: P, dur: number) => {
      const from = at0
      await this.clock.tween(dur, (k) => {
        this.scene.place(m, lerp(from.x, to.x, k), lerp(from.y, to.y, k))
        // fade in and out at the edge of the island
        m.alpha = Math.max(0, Math.min(1, 20.8 - lerp(from.x, to.x, k)))
        m.pivot.y = Math.abs(Math.round(Math.sin(k * dur * 9) * 3))
      })
      at0 = to
    }
    return { m, head, walk }
  }

  /** Coins fly from where citizens stood into the monster. */
  private async eat(from: P[], to: P) {
    const dots = from.map((p) => {
      const g = new Graphics().rect(-2, -2, 4, 4).fill(0xffd23f).rect(-1, -1, 2, 2).fill(0xfff6c2)
      this.scene.lights.parent!.addChild(g)
      return { g, a: iso(p.x, p.y, 5), d: Math.random() * 0.35 }
    })
    await this.clock.tween(0.9, (k) => dots.forEach(({ g, a, d }) => {
      const q = ease(Math.max(0, Math.min(1, (k - d) / 0.65)))
      g.position.set(lerp(a.x, to.x, q), lerp(a.y, to.y, q) - Math.sin(q * Math.PI) * 26)
      g.visible = q < 1
    }))
    dots.forEach(({ g }) => g.destroy())
  }

  private async night() {
    const result = resolveMonth(sampleTown, month, this.sent)
    this.hud.phase('Night. The bills are coming.')
    this.hud.speed(true, this.clock.speed > 1)
    const bg = document.body
    bg.classList.add('night')
    await this.clock.tween(1.6, (k) => this.scene.setNight(ease(k)))

    const emi = result.attacks.find((a) => a.bill.id === 'emi')!
    const boss = this.monster('emi', { x: 21.5, y: 15.4 })
    const bar = this.labels.pin('boss', '', boss.head)
    const showLoan = () => {
      bar.innerHTML = `EMI-zilla <b>${rupees(this.town.loan)}</b><i style="width:${(this.town.loan / sampleTown.loan) * 100}%"></i>`
    }
    showLoan()
    await boss.walk({ x: 18.6, y: 15.4 }, 1.8)
    if (this.sent.prepay > 0) await this.fire(boss.m, showLoan)

    for (const a of result.attacks) if (a !== emi) {
      const m = this.monster(a.bill.id, { x: 21.5, y: 9 })
      this.hud.phase(a.bill.expected ? `${a.bill.name} wants ${rupees(a.paid)}.` : `${a.bill.name}! The scouts missed this one.`)
      this.labels.say(LINES[a.bill.id].arrive, m.head, 1700 / this.clock.speed + 400)
      await m.walk({ x: 12.4, y: 9 }, 2)
      await this.raid(a, m)
      this.labels.say(LINES[a.bill.id].leave, m.head, 1300 / this.clock.speed + 400)
      await m.walk({ x: 21.5, y: 9 }, 1.4)
      m.m.destroy({ children: true })
    }

    this.hud.phase('Here comes the big one.')
    this.labels.say(LINES.emi.arrive, () => ({ x: boss.head().x, y: boss.head().y - 24 }), 2000)
    await boss.walk({ x: 18.6, y: 9 }, 0.8)
    await boss.walk({ x: 12.8, y: 9 }, 1.8)
    await this.raid(emi, boss)
    this.town.loan = result.closing.loan
    showLoan()
    this.redraw()
    this.labels.pop(`Loan ${signed(-result.loanPrincipal)}`, { x: boss.head().x, y: boss.head().y - 22 }, 'gain')
    await this.clock.wait(1)
    this.labels.say(LINES.emi.leave, () => ({ x: boss.head().x, y: boss.head().y - 24 }), 1700)
    await boss.walk({ x: 21.5, y: 9 }, 2.1)
    this.labels.unpin(bar)
    boss.m.destroy({ children: true })

    if (result.closing.chowk > 0) await this.ratWatch(result.idleErosion)

    this.hud.phase('Morning.')
    bg.classList.remove('night')
    await this.clock.tween(1.4, (k) => this.scene.setNight(1 - ease(k)))
    this.show(result.closing)
    const kind = (n: number) => (n < 0 ? 'loss' : 'gain') as 'loss' | 'gain'
    const { growth: g } = result
    this.labels.pop(signed(g.epf), iso(2.8, 5, 60), kind(g.epf))
    this.labels.pop(signed(g.sip), iso(3.4, 13.1, 50), kind(g.sip))
    this.labels.pop(signed(g.stocks), iso(13.2, 4.4, 84), kind(g.stocks))
    this.labels.say(g.stocks < 0 ? 'It is a dip! It is only a dip!' : 'Told you bro!', () => ({ x: this.scene.bro.x, y: this.scene.bro.y - 34 }), 2400)
    await this.clock.wait(2.4)
    this.hud.speed(false, false)
    return result
  }

  private async fire(target: Container, show: () => void) {
    this.hud.phase('Cannon! Straight at the loan.')
    const total = this.sent.prepay
    const shots = Math.min(8, this.crowd.count('cannon'))
    const { cannon } = this.scene
    const before = this.town.loan
    for (let i = 0; i < shots; i++) {
      this.crowd.remove('cannon', Math.ceil(this.crowd.count('cannon') / (shots - i)))
      const ball = new Graphics().circle(0, 0, 4).fill(0xffd23f).circle(-1, -1, 2).fill(0xfff6c2)
      this.scene.root.addChild(ball)
      const a = { x: cannon.x + 17, y: cannon.y - 17 }
      const b = { x: target.x - 4, y: target.y - 30 }
      cannon.pivot.x = 4
      await this.clock.tween(0.38, (k) => {
        ball.position.set(lerp(a.x, b.x, k), lerp(a.y, b.y, k) - Math.sin(k * Math.PI) * 30)
        cannon.pivot.x = Math.round(4 * (1 - k))
      })
      ball.destroy()
      this.town.loan = before - Math.round((total * (i + 1)) / shots)
      show()
      void this.clock.tween(0.3, this.scene.shake(target, 4))
    }
    this.redraw()
    this.labels.pop(`Loan ${signed(-total)}`, { x: target.x, y: target.y - 60 }, 'gain')
    this.labels.say('OW. That was not in the schedule!', () => ({ x: target.x, y: target.y - 108 }), 2000)
    await this.clock.wait(1.5)
  }

  private async raid(a: Attack, m: ReturnType<Game['monster']>) {
    const mouth = () => ({ x: m.m.x - 6, y: m.m.y - 24 })
    if (a.fromChowk > 0) {
      this.town.chowk -= a.fromChowk
      this.labels.pop(rupees(-a.fromChowk), iso(9, 9, 30), 'loss')
      await this.eat(this.crowd.setCount('chowk', this.heads(this.town.chowk)), mouth())
      this.redraw()
    }
    if (a.fromWall > 0) {
      this.hud.phase('The Chowk is empty. They are smashing the Wall!')
      await m.walk({ x: 14, y: 10.2 }, 0.7)
      this.town.wall -= a.fromWall
      const gone = this.crowd.setCount('wall', this.heads(this.town.wall))
      this.redraw()
      this.labels.pop(`Wall ${rupees(-a.fromWall)}`, iso(15.7, 12, 40), 'loss')
      this.scene.wallParts.forEach((w) => void this.clock.tween(0.5, this.scene.shake(w, 3)))
      await this.eat(gone, mouth())
    }
    if (a.onCard > 0) {
      this.hud.phase('Nothing left. The card comes out.')
      this.town.card += a.onCard
      this.redraw()
      this.labels.pop(`Credit card debt ${rupees(a.onCard)}`, iso(9, 9, 44), 'loss')
      await this.clock.wait(1.2)
    }
  }

  private async ratWatch(lost: number) {
    this.hud.phase('Something is nibbling at the idle cash.')
    const r = this.scene.person(rat, 20, 10)
    r.scale.x = -1
    const run = (x0: number, x1: number, d: number) => this.clock.tween(d, (k) => {
      this.scene.place(r, lerp(x0, x1, k), 10)
      r.pivot.y = Math.sin(k * 40) > 0 ? 1 : 0
    })
    await run(20, AREAS.chowk.x1, 1.4)
    this.labels.pop(`Buys ${rupees(lost)} less than last month`, iso(9, 9, 34))
    await this.clock.wait(1.3)
    r.scale.x = 1
    await run(AREAS.chowk.x1, 21, 1.1)
    r.destroy()
  }
}

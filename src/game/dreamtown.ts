import type { Container } from 'pixi.js'
import { sound } from '../audio/sound'
import { DreamRun, drawYear, judge, MONTHS, type EventId, type MonthReport, type Setup } from '../engine/dream'
import { signed, rupees } from '../engine/format'
import { netWorth } from '../engine/month'
import type { BillId, Month, Town } from '../engine/types'
import { DreamBar } from '../ui/dreambar'
import { dreamSetup, eventCard, verdict } from '../ui/dialogs'
import { ease, lerp } from './clock'
import type { Game } from './game'
import { iso } from './iso'

const newSeed = () => crypto.getRandomValues(new Uint32Array(1))[0]

/** ?seed=123 in the address replays that exact year. */
const firstSeed = () => {
  const s = new URLSearchParams(location.search).get('seed')
  return s && /^\d{1,10}$/.test(s) ? Number(s) : newSeed()
}
const calm = matchMedia('(prefers-reduced-motion: reduce)')

const REACTIONS: Partial<Record<`${EventId}:${string}`, ['uncle' | 'aunty' | 'bro', string]>> = {
  'layoff:quick': ['uncle', 'Work is work, beta.'],
  'layoff:hold': ['uncle', 'Four months? With that Wall?'],
  'hospital:cover': ['aunty', 'See? Boring things save lives.'],
  'wedding:full': ['bro', 'Drip was worth it bro.'],
  'wedding:skip': ['aunty', 'They will remember this.'],
  'crash:hold': ['aunty', 'Correct. Now drink your chai.'],
  'crash:sell': ['bro', 'Paper hands, bro. Paper hands.'],
  'crash:buy': ['bro', 'THIS is the energy!'],
  'bonus:wall': ['uncle', 'I am almost smiling.'],
  'bonus:goa': ['bro', 'Beach office! Beach office!'],
  'cousin:no': ['uncle', 'Finally, some sense.'],
  'cousin:big': ['bro', 'To the moon!!'],
  'cousin:small': ['aunty', 'Ten thousand bricks, gone.'],
  'scooter:new': ['bro', 'Sport mode, bro.'],
}

export class DreamTown {
  private bar = new DreamBar()
  private setup: Setup = { plan: 'sip', insured: false }
  constructor(private g: Game) {}

  /** Runs dreams until the mayor wakes up. The starting town is only ever copied. */
  async play(start: Town, month: Month) {
    let seed = firstSeed()
    for (;;) {
      this.g.stage(start, month)
      document.body.classList.add('dream')
      this.g.hud.phase('Dreaming')
      this.g.scene.dock = 200
      sound.setMood('dream')
      this.g.scene.back.weather = 'dream'
      this.setup = await dreamSetup(this.setup)
      const run = new DreamRun(start, month, this.setup, drawYear(seed))
      await this.live(run)
      this.g.hud.speed(false, false)
      this.g.clock.speed = 1
      sound.play('paper')
      const next = await verdict(judge(run))
      this.bar.hide()
      if (next === 'real') break
      if (next === 'new') seed = newSeed()
    }
    document.body.classList.remove('dream')
  }

  private async live(run: DreamRun) {
    const { g } = this
    g.hud.speed(true, false)
    while (!run.over) {
      const report = run.nextMonth()
      g.hud.phase(`${MONTHS[report.index]}, in a dream`)
      await this.playMonth(run, report)
      if (!report.event) continue
      await this.omen(report.event.id)
      const id = report.event.id
      const pick = await eventCard(report.event, run, MONTHS[report.index])
      const before = netWorth(run.town)
      run.choose(pick)
      this.sync(run)
      const cost = netWorth(run.town) - before
      if (cost) sound.play(cost < 0 ? 'bite' : 'coins')
      if (cost) g.labels.pop(signed(cost), iso(9, 9, 40), cost < 0 ? 'loss' : 'gain')
      const say = REACTIONS[`${id}:${pick}`]
      if (say) g.speak(say[0], say[1])
      await g.clock.wait(1.1)
    }
    if (run.fellAt !== null) await this.collapse()
    else {
      g.hud.phase('December. Still standing.')
      sound.play('win')
      g.speak('aunty', 'One year. Twelve bricks. Next.')
      await g.clock.wait(1.8)
    }
  }

  private sync(run: DreamRun) {
    this.g.show(run.town)
    this.bar.show(run)
  }

  /** One month in about three seconds: train, bill stampede, morning. */
  private async playMonth(run: DreamRun, r: MonthReport) {
    const { g } = this
    const { scene, clock, labels } = g
    if (r.salary > 0) {
      sound.play('coins')
      void clock.tween(1.5, (k) => scene.setTrain(lerp(20, -9, k)))
      labels.pop(signed(r.salary), iso(6, 2.4, 34), 'gain')
    } else labels.pop('No train this month', iso(6, 2.4, 34), 'loss')
    if (r.cousinPaid !== undefined) labels.pop(r.cousinPaid ? `The tip paid ${rupees(r.cousinPaid)}?!` : 'The cousin has changed his number', iso(9, 12, 20), r.cousinPaid ? 'gain' : 'loss')
    scene.look(iso(7, 5))
    await clock.wait(0.7)
    scene.look(iso(12.5, 9))
    sound.play('stomp')

    if (!calm.matches) void clock.tween(0.5, (k) => scene.setNight(ease(k) * 0.75))
    const mob = [...new Set<BillId>(run.month.bills.filter((b) => b.expected).map((b) => b.id))]
      .filter((b) => b !== 'emi' || run.town.loan > 0)
      .map((b, i) => g.monster(b, { x: 21.5 + i * 0.4, y: 8.4 + (i % 3) * 0.7 }))
    await Promise.all(mob.map(async (m, i) => {
      await clock.wait(i * 0.12)
      await m.walk({ x: 11.6 + i * 0.7, y: 8.4 + (i % 3) * 0.7 }, 0.8)
    }))
    this.sync(run)
    if (r.soldInvestments > 0) labels.pop(`Sold investments ${rupees(r.soldInvestments)}`, iso(13.2, 4.4, 70), 'loss')
    if (!calm.matches) void clock.tween(0.6, (k) => scene.setNight(0.75 * (1 - ease(k))))
    await Promise.all(mob.map((m) => m.walk({ x: 21.8, y: 9 }, 0.8)))
    mob.forEach((m) => m.m.destroy({ children: true }))
    await clock.wait(0.35)
  }

  /** A quick bit of theatre before the card appears. */
  private async omen(id: EventId) {
    const { scene, clock } = this.g
    sound.play('omen')
    if (id === 'crash') scene.look(iso(12.6, 5.5))
    if (id === 'crash') {
      this.g.speak('bro', 'bro. BRO.')
      await clock.tween(0.9, scene.shake(scene.towers, 5))
    } else if (id === 'wedding' || id === 'rent') {
      const m = this.g.monster(id, { x: 21.5, y: 9 })
      await m.walk({ x: 12, y: 9 }, 1.1)
      void m.walk({ x: 21.5, y: 9 }, 2).then(() => m.m.destroy({ children: true }))
    } else await clock.wait(0.4)
  }

  private async collapse() {
    const { g } = this
    const { scene, clock } = g
    g.hud.phase('The card is maxed out. The town is falling!')
    scene.look(iso(11, 8))
    sound.play('crash')
    sound.play('bad')
    g.speak('uncle', 'I am not moving.')
    const parts: Container[] = [scene.towers, scene.sip, ...scene.wallParts]
    parts.forEach((p) => void clock.tween(1.6, scene.shake(p, 5)))
    const h = { ...scene.heights }
    await clock.tween(1.9, (k) => {
      scene.setNight(k)
      scene.setHeights({ ...h, wall: 2 + (h.wall - 2) * (1 - k) })
      // only the picture sinks; the balances are already final
      scene.root.pivot.y = -Math.round(ease(k) * 26)
    })
    await clock.wait(0.9)
    scene.root.pivot.y = 0
    scene.setNight(0)
  }
}

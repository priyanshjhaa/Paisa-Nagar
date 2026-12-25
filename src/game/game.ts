import { Container, Graphics } from 'pixi.js'
import { sound } from '../audio/sound'
import { newBadges } from '../engine/badges'
import { checkBalances, closeMonth, dreamMonth, expectAccounts, monthFrom, townFrom, usual, type Save } from '../engine/books'
import { dayKey, monthLabel, rupees, signed, spoken } from '../engine/format'
import { citizenValue, expectedBills, monthsOfCover, netWorth, resolveMonth } from '../engine/month'
import { writePaper } from '../engine/paper'
import { charges, stars } from '../engine/brawl'
import { dailyFight } from '../engine/daily'
import { earn, finishDaily, type Purse } from '../engine/purse'
import { planAmounts, type PlanId } from '../engine/plans'
import { sampleMonth, sampleTown } from '../engine/sample'
import { startFromSample, startFromSave, usualHabits } from '../engine/future'
import { bestNight, isOurs, keepBestNight, load, loadPurse, store, storePurse } from '../engine/store'
import type { Allocation, Attack, BillId, Month, MonthResult, Town } from '../engine/types'
import { alertBox, backupRoom, balanceCheck, ledgerBook, monthForm, townHall } from '../ui/books'
import { about } from '../ui/about'
import { cabinet } from '../ui/badges'
import { Coach } from '../ui/coach'
import { guide, type Art } from '../ui/guide'
import { PlaceCard } from '../ui/placecard'
import { MONSTERS, PLACES } from '../ui/places'
import { dailyDone, dailyIntro, learned, menu, newspaper, type Go } from '../ui/dialogs'
import { Hud, type Slot } from '../ui/hud'
import { Labels } from '../ui/labels'
import type { TimePanel } from '../ui/timepanel'
import { Clock, ease, lerp } from './clock'
import { DreamTown } from './dreamtown'
import { Fight } from './fight'
import { Slippers } from './slippers'
import { AREAS, Crowd, type Post } from './crowd'
import { iso, type P } from './iso'
import { LINES, makeMonster, SURPRISE } from './monsters'
import { Scene, tall, type Heights } from './scene'
import { TimeTravel } from './timetravel'
import { DECOR } from './decor'
import { portrait, rat, saris, weapons } from './sprites'
import { shop } from '../ui/shop'

const POST: Record<Slot, Post> = { wall: 'wall', sip: 'sip', stocks: 'stocks', prepay: 'cannon' }
/** Where the phone camera looks when money is sent somewhere. */
const SPOT: Record<Slot, P> = { wall: iso(15, 11), sip: iso(4.5, 12), stocks: iso(12.6, 5.5), prepay: iso(13, 11.5) }
const nobody = (): Allocation => ({ wall: 0, sip: 0, stocks: 0, prepay: 0 })

export class Game {
  scene = new Scene()
  clock = new Clock()
  crowd = new Crowd(this.scene.things)
  labels = new Labels((p) => this.scene.toScreen(p))
  private slippers = new Slippers(this.scene, this.labels, this.clock)
  private fight = new Fight(this.scene, this.labels, this.clock, this.slippers, () => this.score())
  private raiding = false
  /** The monster nearest to town, for throwing with the space bar. */
  private foe?: Container
  /** Set while the cannon waits for the player to shoot. */
  private trigger?: (at: P) => void
  hud = new Hud((s, d) => this.assign(s, d), (s, n) => this.setAmount(s, n), () => this.dayOver?.(true), () => this.toggleSpeed(), () => this.dayOver?.(false), () => this.fillIn(), () => void this.openGuide(false), {
    plan: (id) => this.pickPlan(id),
    clear: () => this.arrange(nobody()),
    more: () => this.frame(),
    power: (p) => this.fight.use(p),
  })
  private card = new PlaceCard((p) => this.placeState(p), (p, d) => this.assign(p === 'cannon' ? 'prepay' : (p as Slot), d))
  private coach?: Coach
  private paused = false
  private art?: Art
  /** What the town looks like right now. The engine decides what it becomes. */
  private town: Town = { ...sampleTown }
  private opening: Town = { ...sampleTown }
  private month: Month = sampleMonth
  private real = false
  private save: Save | null = null
  private tags: Partial<Record<Post, HTMLElement>> = {}
  private sent = nobody()
  private planning = false
  private dayOver?: (played: boolean) => void
  private unit = citizenValue(sampleTown)
  private quipAt = 0
  private hinted = false
  /** On screen only while time travelling. */
  panel?: TimePanel

  async start(canvas: HTMLCanvasElement) {
    await this.scene.init(canvas)
    this.scene.app.ticker.add((t) => {
      const dt = this.paused ? 0 : Math.min(t.elapsedMS, 250) / 1000 * this.clock.speed
      this.clock.update(dt)
      this.crowd.update(dt)
      this.scene.update(dt)
      this.labels.update()
    })
    this.signs()
    this.quips()
    this.scene.onPlace = (p) => { if (!this.trigger && !this.raiding) this.tapPlace(p) }
    // a throw leaves the hand the moment the screen is touched
    canvas.addEventListener('pointerdown', (e) => { if (!e.button && !this.trigger) this.fight.tap(this.scene.toWorld(e.clientX, e.clientY)) })
    canvas.addEventListener('click', (e) => { if (!this.scene.dragged) this.trigger?.(this.scene.toWorld(e.clientX, e.clientY)) })
    addEventListener('keydown', (e) => {
      if ((e.key !== ' ' && !'123'.includes(e.key)) || !this.raiding || document.querySelector('dialog, .coach') || (e.target as HTMLElement).closest?.('button, input')) return
      e.preventDefault()
      if (e.repeat) return
      if (e.key !== ' ') return this.fight.use((['wall', 'sip', 'stocks'] as const)[Number(e.key) - 1])
      if (this.trigger) this.trigger({ x: this.foe?.x ?? 0, y: (this.foe?.y ?? 0) - 40 })
      else if (this.fight.on) this.fight.poke()
      else if (this.foe) void this.slippers.throwAt(this.foe, { x: 0, y: -26 })
    })
    // the backdrop has its own coordinates; the town may have been moved by the camera
    this.scene.back.onTap = (say, at) => { sound.play('back'); this.labels.say(say, () => { const p = at(); return { x: p.x - this.scene.root.x, y: p.y - this.scene.root.y } }, 1800) }
    const { save, problem } = load()
    this.save = save
    this.home()
    await document.fonts.ready
    // If the town changes in another tab, start again from what was saved there.
    addEventListener('storage', (e) => { if (isOurs(e.key)) location.reload() })
    if (problem) await alertBox('Something is wrong with your save', problem)

    const dream = new DreamTown(this)
    const auto = new TimeTravel(this)
    let jump: Go | undefined
    for (;;) {
      this.home()
      const go: Go = jump ?? (await menu(this.save, loadPurse()))
      jump = undefined
      if (go === 'guide') { if (await this.openGuide(true) === 'tour') jump = 'tour' }
      else if (go === 'tour') { if (await this.demo(dream, true) === 'hall') jump = 'hall' }
      else if (go === 'about') await about()
      else if (go === 'shop') await this.browse()
      else if (go === 'daily') { if (await this.daily() === 'shop') jump = 'shop' }
      else if (go === 'sample') await this.demo(dream)
      else if (go === 'real' && this.save) await this.play(this.save, dream)
      else if (go === 'dream') await (this.save ? dream.play(townFrom(this.save), dreamMonth(this.save)) : dream.play(sampleTown, sampleMonth))
      else if (go === 'time') await this.ride(auto)
      else if (go === 'hall') await this.keep(await townHall(this.save))
      else if (go === 'ledger' && this.save) await this.keep(await ledgerBook(this.save))
      else if (go === 'badges' && this.save) await cabinet(this.save)
      else if (go === 'backup') {
        const done = await backupRoom(this.save)
        if (done === 'erased') this.save = null
        else await this.keep(done)
      }
    }
  }

  /** Shows whichever town is yours behind the menu. */
  private home() {
    this.scene.dress(loadPurse())
    this.real = !!this.save
    if (this.save) this.stage(townFrom(this.save), monthFrom(this.save, usual(this.save)))
    else this.stage(sampleTown, sampleMonth)
    this.hud.phase(this.save ? `Next up: ${monthLabel(this.save.nextMonth)}` : 'Made-up numbers')
  }

  private shopArt?: Record<string, string>
  private async browse() {
    if (!this.shopArt) {
      const art: Record<string, string> = {}
      for (const all of [weapons, saris]) for (const [id, t] of Object.entries(all)) art[id] = portrait(t)
      for (const [id, { draw }] of Object.entries(DECOR)) {
        const g = draw()
        art[id] = await this.scene.picture(g)
        g.destroy()
      }
      this.shopArt = art
    }
    await shop(loadPurse(), this.shopArt, (p: Purse) => { storePurse(p); this.scene.dress(p) })
  }

  /** Five monsters in about a minute. It never reads or changes a rupee. */
  private async daily(): Promise<'shop' | 'menu'> {
    const day = dayKey()
    const { twist, monsters } = dailyFight(day)
    if (await dailyIntro(twist, monsters, loadPurse(), day) !== 'fight') return 'menu'
    for (;;) {
      this.home()
      document.body.classList.add('night')
      this.hud.phase(twist.name)
      sound.play('dusk')
      sound.setMood('night')
      this.scene.look(iso(16.4, 9))
      await this.clock.tween(1.2, (k) => this.scene.setNight(ease(k)))
      const n = twist.mods.powers
      this.fight.begin({ wall: n, sip: n, stocks: n })
      this.raiding = this.scene.still = true
      this.scene.dock = 175
      this.score()
      for (const [i, id] of monsters.entries()) {
        const m = this.monster(id, { x: 21.5, y: 9 })
        this.hud.phase(`${twist.name}: ${i + 1} of ${monsters.length}`)
        sound.play(id === 'emi' ? 'roar' : 'stomp')
        this.labels.say(LINES[id].arrive, m.head, 1500)
        const beaten = await this.fight.meet(id, m.m, LINES[id].poke, { x: 21, y: 9 }, { x: 12.4, y: 9 }, twist.mods)
        m.stand(this.fight.at)
        if (!beaten) sound.play('bite')
        this.labels.say(beaten ? 'I need an ice pack.' : 'Ha! I ate your samosa!', m.head, 1300)
        await m.walk({ x: 21.5, y: 9 }, beaten ? 0.9 : 1.3)
        m.m.destroy({ children: true })
      }
      const { tally } = this.fight
      this.endRaid()
      sound.play('morning')
      sound.setMood('day')
      document.body.classList.remove('night')
      void this.clock.tween(1, (k) => this.scene.setNight(1 - ease(k)))
      const { purse, ...won } = finishDaily(loadPurse(), day, tally.laddoos)
      storePurse(purse)
      if (won.gain + won.bonus > 0) sound.play('badge')
      const next = await dailyDone({ ...tally, stars: stars(tally) }, won, purse)
      if (next !== 'again') return next
    }
  }

  private async ride(auto: TimeTravel) {
    const s = this.save
    if (!s) return auto.play(startFromSample(sampleTown, sampleMonth), sampleMonth, undefined, async () => {}, startFromSample(sampleTown, sampleMonth).habits)
    await auto.play(startFromSave(s), monthFrom(s, usual(s)), s.guesses, (guesses, habits) => this.keep({ ...this.save!, guesses, habits }), usualHabits(s))
  }

  /** Draws any town at any size. Crowds are only recounted when a citizen's worth is given. */
  paint(town: Town, heights: Heights, unit: number | null) {
    this.town = town
    this.scene.setHeights(heights)
    for (const [post, el] of Object.entries(this.tags)) el.textContent = spoken(town[post as keyof Town])
    this.card.refresh()
    if (unit) for (const p of ['chowk', 'wall', 'sip', 'stocks', 'epf', 'vault'] as const) this.crowd.setCount(p, Math.round(town[p] / unit))
  }

  private async keep(next: Save | null) {
    if (!next) return
    this.save = next
    try {
      store(next)
      void navigator.storage?.persist?.()
    } catch {
      await alertBox('Could not save', 'This browser refused to store your town. It will be lost when you close the page, so download a backup now from the menu.')
    }
  }

  private async demo(dream: DreamTown, taught = false) {
    for (;;) {
      this.real = false
      this.stage(sampleTown, sampleMonth)
      if (taught) this.coach = new Coach(portrait(saris[loadPurse().sari]))
      await this.teach('Namaste, Mayor! I am SIP Aunty. This town is made of your money, and each little person is about ₹2,000 of it.', () => this.spot('chowk'), 'Hello, Aunty')
      await this.payday()
      await this.teach('Your salary came in on the train. It is waiting at the Chowk. Think of the Chowk as your bank account.', () => this.spot('chowk'))
      if (!(await this.plan())) return
      const result = await this.night(async (r) => r)
      sound.play('paper')
      const next = await newspaper(writePaper(result), this.month.label, false, [], this.fought())
      if (taught) {
        this.coach = undefined
        if (next === 'again') continue
        if (next === 'dream') { await dream.play(result.closing, sampleMonth); return }
        const then = await learned(!!this.save)
        if (then === 'again') continue
        return then
      }
      if (next === 'again') continue
      if (next === 'dream') await dream.play(result.closing, sampleMonth)
      return
    }
  }

  /** One real month. Nothing is saved until the balances are checked. */
  private async play(save: Save, dream: DreamTown) {
    const actual = await monthForm(save)
    if (!actual) return
    this.real = true
    this.stage(townFrom(save), monthFrom(save, actual))
    await this.payday()
    if (!(await this.plan())) return
    const label = this.month.label
    const result = await this.night(async (r) => {
      const { accounts, card } = await balanceCheck(expectAccounts(save.accounts, r.closing), r, label)
      const checked = checkBalances(r, accounts, card)
      await this.keep(closeMonth(save, checked, accounts, writePaper(checked).headline))
      return checked
    })
    const won = newBadges(save.history, this.save!.history)
    sound.play('paper')
    if (won.length) setTimeout(() => sound.play('badge'), 900)
    if (await newspaper(writePaper(result), label, true, won, this.fought()) === 'dream') await dream.play(townFrom(this.save!), dreamMonth(this.save!))
  }

  private spot(p: Post) { return this.scene.toScreen(this.scene.middle(p)) }

  /** One line from SIP Aunty, if she is teaching. Returns false once the lesson is over. */
  private async teach(text: string, at?: string | (() => P), next?: string, until?: () => boolean, bright = false) {
    if (!this.coach) return false
    const heard = await this.coach.say({ text, at, next, until, bright })
    if (heard === 'skip') this.coach = undefined
    return heard === 'next'
  }
  private async planLesson() {
    const { sent } = this
    const total = () => sent.wall + sent.sip + sent.stocks + sent.prepay
    let had = 0
    void (await this.teach('Now put it to work. Pick any plan. One tap, and everybody jumps to their place!', '.plans', undefined, () => total() > 0)
      && (had = sent.sip, this.scene.look(iso(9, 9)), await this.teach('Look at them go! Want more somewhere? Tap a building. Try SIP Niwas, your mutual funds.', () => this.spot('sip'), undefined, () => sent.sip > had, true))
      && await this.teach('Always look here before you finish. A full green bar means there is enough left for your bills.', '.chowk')
      && await this.teach('Every building you feed gives you a stronger power in the fight tonight. Ready?', '#night', undefined, () => !this.planning, true))
  }

  /** What an info card shows about a building. */
  private placeState(p: Post) {
    const s = p === 'cannon' ? 'prepay' : p in this.sent ? (p as Slot) : undefined
    // years ahead, exact rupees would pretend to know too much
    const say = this.panel ? spoken : rupees
    const amount = p === 'cannon' ? (this.town.loan > 0 ? `${say(this.town.loan)} still owed` : 'No loan. Lucky you.') : say(this.town[p])
    return { amount, send: this.planning && s ? { sent: rupees(this.sent[s]), add: this.canAdd(s), take: this.sent[s] > 0 } : undefined }
  }
  private tapPlace(p: Post) {
    sound.play('tap')
    for (const part of this.scene.parts(p)) void this.clock.tween(0.4, this.scene.shake(part, 2))
    const s = p === 'cannon' ? 'prepay' : p in this.sent ? (p as Slot) : undefined
    // In the practice month a tap sends people straight there. A real month is a diary, so a stray tap must not change it.
    if (!this.planning || this.real || !s || !this.canAdd(s)) return this.card.open(p, this.spot(p))
    const before = this.sent[s]
    this.setAmount(s, before + 5 * this.unit)
    this.scene.look(iso(9, 9))
    this.hud.picked(null)
    this.labels.pop(`${signed(this.sent[s] - before)} ${PLACES[p].plain}`, this.scene.middle(p), 'gain')
  }

  private async openGuide(tour: boolean) {
    if (this.paused) return 'close' // already on its way
    this.paused = true
    try {
      this.art ??= await this.drawArt()
      return await guide(this.art, tour)
    } finally { this.paused = false }
  }
  private async drawArt() {
    const art: Art = {}
    const { scene } = this
    const plaza = scene.plazaPicture()
    art.chowk = await scene.picture(plaza)
    plaza.destroy()
    for (const p of Object.keys(PLACES) as Post[]) if (p !== 'chowk') art[p] = await scene.picture(scene.parts(p)[p === 'wall' ? 8 : 0])
    for (const id of Object.keys(MONSTERS) as BillId[]) {
      const m = makeMonster(id)
      art[id] = await scene.picture(m)
      m.destroy({ children: true })
    }
    return art
  }

  /** The shortcut on the plan panel: the same amounts as last month. */
  private fillIn() {
    const last = this.save?.history.at(-1)?.allocation
    if (last) this.arrange(last)
  }
  /** Takes money back first, so there is enough at the Chowk for the rest. */
  private arrange(want: Allocation) {
    const slots = Object.keys(want) as Slot[]
    for (const s of slots) if (want[s] < this.sent[s]) this.setAmount(s, want[s])
    for (const s of slots) if (want[s] > this.sent[s]) this.setAmount(s, want[s])
    this.scene.look(iso(9, 9))
  }
  private pickPlan(id: PlanId) {
    const { wall, sip, stocks, prepay } = this.sent
    this.arrange(planAmounts(id, this.town.chowk + wall + sip + stocks + prepay, this.opening, this.month, this.unit))
    this.hud.picked(id)
  }
  /** Keeps the town in the space the plan panel leaves free. */
  private frame() {
    this.scene.dock = this.hud.tall ? 400 : 345
    this.scene.look(iso(9, 9))
  }

  /** Lets one of the locals comment. */
  speak(who: 'uncle' | 'aunty' | 'bro' | 'dadi', text: string) {
    const c = this.scene[who]
    this.labels.say(text, () => ({ x: c.x, y: c.y - 34 }), 2400)
  }

  private toggleSpeed() {
    this.clock.speed = this.clock.speed === 1 ? 3 : 1
    this.hud.speed(true, this.clock.speed > 1)
  }

  private signs() {
    const sign = (post: Post, t: string, x: number, y: number, z: () => number) => {
      const el = this.labels.pin('sign', t, () => iso(x, y, z()))
      const under = el.appendChild(document.createElement('small'))
      under.innerHTML = `<span>${PLACES[post].plain}</span><b></b>`
      this.tags[post] = under.querySelector('b')!
      el.addEventListener('click', () => { if (!this.scene.dragged) this.tapPlace(post) })
      el.addEventListener('pointerdown', (e) => this.scene.press(e))
    }
    const h = () => this.scene.heights
    sign('epf', 'EPF Bhavan', 2.4, 5, () => 36 + h().epf)
    sign('vault', "Dadi's Tijori", 6.2, 4.6, () => 38 + h().vault)
    sign('sip', 'SIP Niwas', 3.4, 13.1, () => 24 + h().sip)
    sign('stocks', 'Bull Towers', 13.2, 4.4, () => 42 + h().stocks)
    sign('wall', 'The Wall', 15.7, 16, () => 12 + h().wall)
    sign('chowk', 'Chowk', 7.4, 7.4, () => 8)
  }

  private quips() {
    const talk = (o: Container, up: number, lines: () => string[]) => {
      o.eventMode = 'static'
      o.cursor = 'pointer'
      o.on('pointertap', () => {
        if (this.raiding || performance.now() < this.quipAt || this.scene.dragged) return
        this.quipAt = performance.now() + 1300
        const l = lines()
        this.labels.say(l[Math.floor(Math.random() * l.length)], () => ({ x: o.x, y: o.y - up }))
      })
    }
    talk(this.scene.uncle, 34, () => ['In my day we saved 40%.', 'Come back when I am 58.', '8.25%. Every year. Sitting.', 'Who is touching my corpus?'])
    talk(this.scene.aunty, 34, () => ['One brick a month, beta.', 'Market is down? More bricks.', 'I do not check the price. I check the date.'])
    talk(this.scene.dadi, 32, () => ['Banks close. Gold does not.', 'I sleep on the key.', 'In 1971 this was ₹200.', 'Touch it and see.'])
    talk(this.scene.bro, 34, () => ['Bro, trust me bro.', 'It is not a loss until you sell!', 'I have a very good feeling.'])
  }

  private redraw() {
    const yard = expectedBills(this.month) || this.month.salary || 50000
    const t = this.town
    this.scene.setHeights({
      sip: tall.sip(t.sip / yard), stocks: tall.stocks(t.stocks / yard), epf: tall.epf(t.epf / yard),
      vault: tall.vault(t.vault / yard), wall: tall.wall(monthsOfCover(t.wall, this.month)),
    })
    for (const [post, el] of Object.entries(this.tags)) el.textContent = rupees(t[post as keyof Town])
    this.hud.worth(netWorth(this.town))
    this.card.refresh()
  }
  private heads = (n: number) => Math.round(n / this.unit)

  /** Makes buildings, crowds and net worth match these balances. */
  show(town: Town) {
    this.town = { ...town }
    this.redraw()
    for (const p of ['chowk', 'wall', 'sip', 'stocks', 'epf', 'vault'] as const) this.crowd.setCount(p, this.heads(town[p]))
  }

  /** Clears the stage and starts again from the given town. */
  stage(town: Town, month: Month) {
    this.month = month
    this.opening = { ...town }
    this.sent = nobody()
    this.unit = citizenValue({ ...town, chowk: town.chowk + month.salary })
    document.body.classList.remove('night')
    this.crowd.clear()
    this.clock.speed = 1
    this.hud.speed(false, false)
    this.hud.planning(false)
    this.hud.step(null)
    this.endRaid()
    this.card.close()
    this.scene.setNight(0)
    this.scene.setTrain(30)
    this.scene.back.weather = 'day'
    this.scene.dock = 70
    this.scene.look(iso(9, 9))
    sound.setMood('day')
    this.show(town)
  }

  private async payday() {
    const { month } = this
    this.hud.step(0)
    this.hud.phase(month.salary > 0 ? `${month.label}: your salary is arriving` : `${month.label}: no salary this month`)
    this.hud.speed(true, this.clock.speed > 1)
    this.scene.look(iso(6, 4))
    if (month.salary > 0) {
      sound.play('train')
      await this.clock.tween(2.4, (k) => this.scene.setTrain(lerp(20, 3, 1 - (1 - k) ** 2)))
      this.labels.pop(`Salary ${signed(month.salary)}`, iso(6, 2.4, 34), 'gain')
      sound.play('coins')
      const n = this.heads(month.salary)
      const each = Math.ceil(n / 45)
      for (let i = 0; i < n; i += each) {
        this.crowd.add('chowk', Math.min(each, n - i), { x: 3.4 + ((i / each) % 8), y: 2.4 }, [{ x: 9, y: 3 }, { x: 9, y: 6.5 }])
        await this.clock.wait(0.05)
      }
    } else this.labels.pop('No train this month', iso(6, 2.4, 34))
    this.town.chowk += month.salary
    this.redraw()
    await this.clock.wait(0.5)
    if (month.epfContribution > 0) {
      this.crowd.add('epf', this.heads(this.town.epf + month.epfContribution) - this.heads(this.town.epf), { x: 3.4, y: 2.4 }, [{ x: 0.6, y: 3.6 }, { x: 0.7, y: 6.4 }])
      this.town.epf += month.epfContribution
      this.redraw()
      this.labels.pop(`EPF ${signed(month.epfContribution)}`, iso(2.8, 5, 46), 'gain')
      this.speak('uncle', 'These ones are mine. See you at 58.')
    }
    if (month.salary > 0) void this.clock.tween(2.6, (k) => this.scene.setTrain(lerp(3, -12, k * k)))
    await this.clock.wait(1)
  }

  private canAdd = (s: Slot) =>
    this.town.chowk >= this.unit && (s !== 'prepay' || this.town.loan - this.sent.prepay >= this.unit)

  private assign(s: Slot, dir: 1 | -1) {
    if (dir > 0 && !this.canAdd(s)) return
    this.setAmount(s, Math.max(0, this.sent[s] + this.unit * dir))
  }

  /** Sets an exact amount, capped by the cash at the Chowk and the size of the loan. */
  private setAmount(s: Slot, amount: number | null) {
    if (!this.planning) return
    const had = this.sent[s]
    const want = Math.min(amount ?? had, had + this.town.chowk, s === 'prepay' ? this.town.loan : Infinity)
    const diff = want - had
    this.sent[s] = want
    this.town.chowk -= diff
    // Cannon money stays yours until it is fired at the loan.
    if (s !== 'prepay') this.town[s] += diff
    const walk = this.heads(want) - this.heads(had)
    if (diff) {
      sound.play(diff > 0 ? 'send' : 'back')
      this.scene.look(SPOT[s])
      // the building feels them land
      if (diff > 0) void this.clock.wait(0.75).then(() => {
        sound.play('coins')
        for (const part of this.scene.parts(POST[s])) void this.clock.tween(0.4, this.scene.shake(part, 2))
      })
    }
    if (walk > 0) this.crowd.move('chowk', POST[s], walk)
    else if (walk < 0) this.crowd.move(POST[s], 'chowk', -walk)
    this.redraw()
    this.renderPlan()
  }

  private renderPlan() {
    this.hud.worth(netWorth(this.town) + this.sent.prepay)
    this.hud.render({
      sent: this.sent,
      chowk: this.town.chowk,
      forecast: this.month.bills.reduce((n, b) => n + (this.real || b.expected ? b.amount : 0), 0),
      citizen: this.unit,
      canAdd: this.canAdd,
      real: this.real,
      help: this.real && this.save?.history.length ? 'Same as last month' : undefined,
      notes: {
        wall: `${rupees(this.town.wall)}, ${monthsOfCover(this.town.wall, this.month).toFixed(1)} months of bills`,
        sip: `${rupees(this.town.sip)} now`,
        stocks: `${rupees(this.town.stocks)} now`,
        prepay: this.town.loan > 0 ? `${rupees(this.town.loan)} still owed` : 'No loan to shoot at',
      },
    })
  }

  private async plan() {
    this.hud.step(1)
    this.hud.phase(this.real ? 'Fill in where your money went' : 'Pick a plan, or tap a building to send money there')
    this.clock.speed = 1
    this.hud.speed(false, false)
    this.planning = true
    this.hud.planning(true)
    this.hud.choosing(!this.real)
    this.frame()
    this.renderPlan()
    if (this.scene.canRoam && !this.hinted && !this.coach) {
      this.hinted = true
      this.labels.say('Drag the town to look around', () => iso(9, 9, 24), 4000)
    }
    const played = await new Promise<boolean>((r) => {
      this.dayOver = r
      if (this.coach) void this.planLesson()
      else if (this.real && !this.save?.history.length) {
        this.coach = new Coach(portrait(saris[loadPurse().sari]))
        void this.teach('Your first real month! Copy what you truly did: how much you saved, invested or paid extra on a loan. Nothing at all? Leave them at zero.', '.posts', 'Okay').then(() => { this.coach = undefined })
      }
    })
    this.coach?.cancel()
    if (this.real || !played) this.coach = undefined
    this.card.close()
    this.dayOver = undefined
    this.planning = false
    this.scene.dock = 70
    this.hud.planning(false)
    return played
  }

  monster(id: BillId, at: P, poke = LINES[id].poke) {
    const m = makeMonster(id)
    this.scene.place(m, at.x, at.y)
    m.alpha = 0
    this.scene.things.addChild(m)
    const up = id === 'emi' ? 84 : id === 'delivery' ? 30 : 54
    // Speech bubbles can outlive the monster, so remember where it was last.
    let last: P = { x: m.x, y: m.y - up }
    const head = () => (m.destroyed ? last : (last = { x: m.x, y: m.y - up }))
    this.foe = m
    m.on('pointertap', (e) => {
      if (this.trigger || this.fight.on || this.scene.dragged) return
      const p = m.toLocal(e.global)
      void this.slippers.throwAt(m, { x: Math.max(-26, Math.min(26, p.x)), y: Math.max(-70, Math.min(-6, p.y)) })
      if (performance.now() < this.quipAt || this.scene.dragged) return
      this.quipAt = performance.now() + 1300
      const l = poke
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
    return { m, head, walk, stand: (p: P) => { at0 = p } }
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

  /** Plays the raid. `morning` can correct the result before growth is shown. */
  private async night(morning: (r: MonthResult) => Promise<MonthResult>) {
    const { opening } = this
    const books = resolveMonth(opening, this.month, this.sent)
    this.hud.step(2)
    this.hud.phase('The bills are coming')
    this.hud.speed(true, this.clock.speed > 1)
    const bg = document.body
    bg.classList.add('night')
    sound.play('dusk')
    sound.setMood('night')
    this.scene.look(iso(14, 9.5))
    await this.clock.tween(1.6, (k) => this.scene.setNight(ease(k)))

    await this.teach('Here come your bills! Tap each monster to throw chappals and knock it out before it reaches the Chowk. Aim for the head! Win or lose, a bill takes only its exact amount: from your bank first, then the Wall, then your credit card.')

    const emi = books.attacks.find((a) => a.bill.id === 'emi')
    const boss = emi && this.monster('emi', { x: 21.5, y: 15.4 })
    const bar = boss && this.labels.pin('boss', '', boss.head)
    const showLoan = () => {
      if (bar) bar.innerHTML = `EMI-zilla <b>${rupees(this.town.loan)}</b><i style="width:${(this.town.loan / opening.loan) * 100}%"></i>`
    }
    this.fight.begin(charges(this.town, this.sent))
    this.raiding = this.scene.still = true
    this.scene.dock = 175
    this.score()
    showLoan()
    if (boss) {
      this.scene.look(iso(16, 13))
      sound.play('stomp')
      await boss.walk({ x: 18.6, y: 15.4 }, 1.8)
      if (this.sent.prepay > 0) await this.fire(boss.m, showLoan)
    }

    if (bar) bar.hidden = true // until its turn, so it does not crowd the others
    for (const a of books.attacks) if (a !== emi) {
      const lines = this.real && a.bill.id === 'wedding' ? SURPRISE : LINES[a.bill.id]
      const m = this.monster(a.bill.id, { x: 21.5, y: 9 }, lines.poke)
      this.hud.phase(a.bill.expected ? `${a.bill.name} wants ${rupees(a.paid)}. Tap to stop it!` : `${a.bill.name}! Nobody saw this one coming. Tap!`)
      const { m: body } = m
      // a still camera, so you can see it coming
      this.scene.look(iso(16.4, 9))
      sound.play('stomp')
      this.labels.say(lines.arrive, m.head, 1700 / this.clock.speed + 400)
      const beaten = await this.fight.meet(a.bill.id, body, lines.poke, { x: 21.5, y: 9 }, { x: 12.4, y: 9 })
      this.after(a, m, beaten)
      await m.walk({ x: 12.4, y: 9 }, beaten ? 0.8 : 0.1)
      await this.raid(a, m)
      this.labels.say(beaten ? 'I need an ice pack.' : lines.leave, m.head, 1300 / this.clock.speed + 400)
      await m.walk({ x: 21.5, y: 9 }, 1.4)
      m.m.destroy({ children: true })
    }

    if (emi && boss && bar) {
      const over = () => ({ x: boss.head().x, y: boss.head().y - 24 })
      this.foe = boss.m
      this.hud.phase('Here comes the big one.')
      bar.hidden = false
      this.scene.look(iso(15.6, 9, 20))
      sound.play('roar')
      this.labels.say(LINES.emi.arrive, over, 2000)
      await boss.walk({ x: 18.6, y: 9 }, 0.8)
      this.hud.phase(`EMI-zilla wants ${rupees(emi.paid)}. Aim for the head!`)
      const beaten = await this.fight.meet('emi', boss.m, LINES.emi.poke, { x: 18.6, y: 9 }, { x: 12.8, y: 9 })
      this.after(emi, boss, beaten)
      await boss.walk({ x: 12.8, y: 9 }, beaten ? 0.9 : 0.1)
      await this.raid(emi, boss)
      this.town.loan = books.closing.loan
      showLoan()
      this.redraw()
      this.labels.pop(`Loan ${signed(-books.loanPrincipal)}`, over(), books.loanPrincipal < 0 ? 'loss' : 'gain')
      await this.clock.wait(1)
      const paidOff = books.closing.loan === 0
      this.labels.say(paidOff ? 'It is over? But... we had something.' : LINES.emi.leave, over, 1700)
      if (paidOff) { this.hud.phase('EMI-zilla is defeated!'); sound.play('win') }
      await boss.walk({ x: 21.5, y: 9 }, 2.1)
      this.labels.unpin(bar)
      boss.m.destroy({ children: true })
    }

    if (emi) await this.teach('That was EMI-zilla, your loan. He comes back every month until the loan is paid off.')
    if (books.closing.chowk > 0) await this.ratWatch(books.idleErosion)

    this.endRaid()
    this.hud.step(3)
    this.hud.phase('Good morning! Here is how the month went')
    this.scene.look(iso(9, 9))
    sound.play('morning')
    sound.setMood('day')
    bg.classList.remove('night')
    await this.clock.tween(1.4, (k) => this.scene.setNight(1 - ease(k)))
    await this.teach('You made it to morning! The newspaper tells you where every rupee went.', undefined, 'Read the news')
    const result = await morning(books)
    this.show(result.closing)
    const { growth: g } = result
    const grew = (n: number, x: number, y: number, z: number) => { if (n) this.labels.pop(signed(n), iso(x, y, z), n < 0 ? 'loss' : 'gain') }
    grew(g.epf, 2.4, 5, 60)
    grew(g.vault, 6.2, 4.6, 50)
    grew(g.sip, 3.4, 13.1, 50)
    grew(g.stocks, 13.2, 4.4, 84)
    if (g.stocks) this.speak('bro', g.stocks < 0 ? 'It is a dip! It is only a dip!' : 'Told you bro!')
    await this.clock.wait(2.4)
    this.hud.speed(false, false)
    return result
  }

  /** What the monster has to say for itself once the fight is over. */
  private after(a: Attack, m: ReturnType<Game['monster']>, beaten: boolean) {
    m.stand(this.fight.at)
    this.hud.phase(beaten ? `Beaten! It takes only the bill, ${rupees(a.paid)}, and goes.` : `It got through and takes the bill, ${rupees(a.paid)}.`)
    this.labels.say(beaten ? 'Okay, okay! Just the bill!' : 'Ha! Too slow, Mayor!', m.head, 1500)
  }
  private score() { if (this.raiding) this.hud.fight(this.fight.tally, this.fight.left, this.fight.who) }
  /** How the night went, for the newspaper. Remembers the best night on this device. */
  private fought() {
    const { tally } = this.fight
    const best = bestNight()
    if (tally.laddoos > best) keepBestNight(tally.laddoos)
    storePurse(earn(loadPurse(), tally.laddoos))
    return { ...tally, stars: stars(tally), record: tally.laddoos > best && best > 0, top: Math.max(best, tally.laddoos) }
  }
  private endRaid() {
    this.raiding = this.scene.still = false
    this.scene.dock = 70
    this.trigger = undefined
    this.foe = undefined
    this.hud.fight(null)
  }

  /** Waits for a tap, but not for ever: the cannon fires itself if the player is busy watching. */
  private aim(patience: number) {
    return new Promise<P | null>((done) => {
      const end = (p: P | null) => { if (this.trigger !== shoot) return; this.trigger = undefined; done(p) }
      const shoot = (p: P) => end(p)
      this.trigger = shoot
      void this.clock.wait(patience).then(() => end(null))
    })
  }

  private async fire(target: Container, show: () => void) {
    const sight = new Graphics().circle(0, 0, 15).stroke({ color: 0xffcf6b, width: 3 }).moveTo(-21, 0).lineTo(-9, 0).moveTo(9, 0).lineTo(21, 0).moveTo(0, -21).lineTo(0, -9).moveTo(0, 9).lineTo(0, 21).stroke({ color: 0xffcf6b, width: 3 })
    this.scene.root.addChild(sight)
    sight.position.set(target.x - 5, target.y - 46)
    const total = this.sent.prepay
    const shots = Math.max(1, Math.min(8, this.crowd.count('cannon')))
    const { cannon } = this.scene
    const before = this.town.loan
    for (let i = 0; i < shots; i++) {
      this.hud.phase(`Tap to fire the cannon! ${shots - i} shot${shots - i > 1 ? 's' : ''} left`)
      sight.visible = true
      const at = await this.aim(i ? 1.1 : 2.6)
      sight.visible = false
      this.crowd.remove('cannon', Math.ceil(this.crowd.count('cannon') / (shots - i)))
      const ball = new Graphics().circle(0, 0, 4).fill(0xffd23f).circle(-1, -1, 2).fill(0xfff6c2)
      this.scene.root.addChild(ball)
      const a = { x: cannon.x + 17, y: cannon.y - 17 }
      // every shot lands; the tap only chooses where
      const b = at ? { x: Math.max(target.x - 26, Math.min(target.x + 22, at.x)), y: Math.max(target.y - 72, Math.min(target.y - 8, at.y)) } : { x: target.x - 4, y: target.y - 30 }
      cannon.pivot.x = 4
      sound.play('boom')
      await this.clock.tween(0.38, (k) => {
        ball.position.set(lerp(a.x, b.x, k), lerp(a.y, b.y, k) - Math.sin(k * Math.PI) * 30)
        cannon.pivot.x = Math.round(4 * (1 - k))
      })
      ball.destroy()
      this.labels.hit(at && Math.hypot(b.x - target.x + 5, b.y - target.y + 58) < 14 ? 'Bullseye!' : 'Boom!', b)
      this.town.loan = before - Math.round((total * (i + 1)) / shots)
      show()
      void this.clock.tween(0.3, this.scene.shake(target, 4))
    }
    sight.destroy()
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
      sound.play('bite')
      await this.eat(this.crowd.setCount('chowk', this.heads(this.town.chowk)), mouth())
      this.redraw()
    }
    if (a.fromWall > 0) {
      this.hud.phase('The Chowk is empty. They are smashing the Wall!')
      await m.walk({ x: 14, y: 10.2 }, 0.7)
      this.town.wall -= a.fromWall
      sound.play('crash')
      const gone = this.crowd.setCount('wall', this.heads(this.town.wall))
      this.redraw()
      this.labels.pop(`Wall ${rupees(-a.fromWall)}`, iso(15.7, 12, 40), 'loss')
      this.scene.wallParts.forEach((w) => void this.clock.tween(0.5, this.scene.shake(w, 3)))
      await this.eat(gone, mouth())
    }
    if (a.onCard > 0) {
      this.hud.phase('Nothing left. The card comes out.')
      this.town.card += a.onCard
      sound.play('bad')
      this.redraw()
      this.labels.pop(`Credit card debt ${rupees(a.onCard)}`, iso(9, 9, 44), 'loss')
      await this.clock.wait(1.2)
    }
  }

  private async ratWatch(lost: number) {
    this.hud.phase('Something is nibbling at the idle cash.')
    const r = this.scene.person(rat, 20, 10)
    this.scene.look(iso(11, 10))
    sound.play('squeak')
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

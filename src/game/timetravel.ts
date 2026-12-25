import type { Container } from 'pixi.js'
import { sound } from '../audio/sound'
import { spoken } from '../engine/format'
import { addMonths, GUESSES, NOTHING, range, todayMoney, townToday, travel, YEARS, type Guesses, type Habits, type Path, type Start, type WhatIf } from '../engine/future'
import { assets, netWorth } from '../engine/month'
import type { Month, Town } from '../engine/types'
import { guessForm, TimePanel } from '../ui/timepanel'
import { ease, lerp } from './clock'
import type { Game } from './game'
import { iso } from './iso'
import type { Heights } from './scene'

type Voice = 'uncle' | 'aunty' | 'bro' | 'dadi'

export class TimeTravel {
  constructor(private g: Game) {}

  /** Resolves when the player comes back. `keep` is called if they change the guesses. */
  async play(start: Start, month: Month, saved: Guesses | undefined, keep: (g: Guesses, h: Habits) => Promise<void>, defaults: Habits) {
    const { g } = this
    g.stage(start.town, month)
    document.body.classList.add('future')
    sound.setMood('future')
    g.scene.back.weather = 'future'
    g.scene.headroom = 215
    g.scene.fit()
    let guesses = saved ?? GUESSES
    let what: WhatIf = NOTHING
    let base: Path
    let mine: Path
    let year = 0
    let viewChanged = true
    let today = true
    let trip = 0 // cancels an older glide when a new one starts
    let driving = false
    let seen: Town = start.town
    let unit = 1
    let tallest = 1
    const said = new Set<string>()

    const boss = start.town.loan > 0 ? g.monster('emi', { x: 18.6, y: 15.4 }) : undefined
    if (boss) boss.m.alpha = 1
    const tag = boss && g.labels.pin('boss', '', () => ({ x: boss.m.x, y: boss.m.y - 84 * boss.m.scale.y }))

    const changed = () => JSON.stringify({ ...what, joblessYear: 0 }) !== JSON.stringify({ ...NOTHING, joblessYear: 0 })
    const compute = () => {
      base = travel(start, guesses)
      mine = travel(start, guesses, what)
      // One fixed scale for the whole trip, set by the life you have now, so changes show as taller buildings.
      const end = townToday(base.points[YEARS * 12], YEARS * 12, guesses)
      const now = start.town
      tallest = Math.max(1, ...(['sip', 'stocks', 'epf', 'wall', 'vault'] as const).map((k) => Math.max(end[k], now[k])))
      const most = Math.max(assets(end), assets(now), 1)
      unit = Math.max(1, most / 240)
    }

    const paint = (t: Town, crowd: boolean) => {
      const h = (n: number, max: number, low: number) => Math.min(max * 1.25, low + (max - low) * Math.sqrt(n / tallest))
      const heights: Heights = { sip: h(t.sip, 140, 10), stocks: h(t.stocks, 118, 16), epf: h(t.epf, 62, 14), vault: h(t.vault, 60, 12), wall: h(t.wall, 70, 2) }
      g.paint(t, heights, crowd ? Math.max(unit, assets(t) / 420) : null)
      if (boss && tag) {
        const left = t.loan > 0
        const size = 0.35 + 0.65 * Math.min(1, t.loan / start.town.loan)
        boss.m.visible = left
        boss.m.scale.set(size)
        tag.hidden = !left
        tag.innerHTML = `EMI-zilla <b>${spoken(t.loan)}</b><i style="width:${Math.min(100, (t.loan / start.town.loan) * 100)}%"></i>`
      }
    }

    const speak = (key: string, who: Voice, text: string) => {
      if (said.has(key)) return
      said.add(key)
      g.speak(who, text)
    }

    const celebrate = () => { if (!said.has('free')) sound.play('win') }

    const render = async (glide = true) => {
      const me = ++trip
      const path = viewChanged ? mine : base
      const m = year * 12
      const fix = (n: number) => (today ? todayMoney(n, m, guesses) : n)
      const real = townToday(path.points[m], m, guesses)
      const lh = range(start, guesses, viewChanged ? what : NOTHING, m)
      const notes: string[] = []
      if (start.town.loan > 0) {
        const f = path.loanFree
        const b = base.loanFree
        const sooner = f !== null && b !== null && viewChanged ? b - f : 0
        notes.push(f === null ? 'The loan is still alive after 30 years at this EMI.'
          : m >= f ? `Loan-free for ${Math.floor((m - f) / 12) ? `${Math.floor((m - f) / 12)} years` : 'less than a year'}${sooner > 0 ? `, ${sooner} months sooner` : ''}`
            : `Loan ends in ${Math.ceil((f - m) / 12) === 1 ? 'under a year' : `about ${Math.round((f - m) / 12)} years`}${sooner > 0 ? `, ${sooner} months sooner` : ''}`)
      }
      if (path.points[m].card > 0) notes.push(`${spoken(fix(path.points[m].card))} unpaid on the credit card`)
      else if (path.onCard !== null && path.onCard <= m) notes.push('Had to borrow on the credit card along the way')
      else if (path.soldAt !== null && path.soldAt <= m) notes.push('Investments had to be sold to pay bills')
      if (viewChanged && path.shortMonths > base.shortMonths + 2) notes.push(`Not enough cash for the full plan in ${path.shortMonths} of 360 months`)
      if (year && real.chowk > assets(real) * 0.25 && real.chowk > start.salary * 6) notes.push(`${spoken(fix(path.points[m].chowk))} is lying idle at the Chowk`)

      g.panel?.show({
        year, month: year ? addMonths(start.month, m - 1) : start.month,
        worth: fix(netWorth(path.points[m])), usual: fix(netWorth(base.points[m])), low: fix(lh.low), high: fix(lh.high), notes,
      }, { changed: changed(), viewChanged, today })
      g.scene.sky = year >= 15 ? 26 : 0 // by then, obviously, the autos fly

      if (path.loanFree && m >= path.loanFree) celebrate()
      if (path.loanFree && m >= path.loanFree) speak('free', 'uncle', 'No EMI. I am proud. Slightly.')
      if (netWorth(real) >= 1e7 && netWorth(start.town) < 1e7) speak('crore', 'bro', 'CROREPATI, BRO!')
      if (year >= 15) speak('fly', 'dadi', 'Flying autos. Still no change for ₹500.')
      if (path.onCard && m >= path.onCard) speak('card', 'aunty', 'Beta. The card? Really?')

      const from = seen
      const step = (k: number) => {
        if (me !== trip) return
        const mix = Object.fromEntries((Object.keys(real) as (keyof Town)[]).map((key) => [key, Math.round(lerp(from[key], real[key], k))])) as unknown as Town
        seen = mix
        paint(mix, k === 1)
      }
      if (glide) await g.clock.tween(0.4, (k) => step(ease(k)))
      else step(1)
    }

    const drive = async () => {
      if (driving) { driving = false; return }
      driving = true
      g.panel?.driving(true)
      if (year === YEARS) { year = 0; await render() }
      while (driving && year < YEARS) {
        year++
        sound.play('tick')
        await render()
        await g.clock.wait(0.12)
      }
      driving = false
      g.panel?.driving(false)
    }

    await new Promise<void>((leave) => {
      g.panel = new TimePanel({
        year: (y) => { driving = false; if (y !== year) sound.play('tick'); year = y; void render() },
        drive: () => void drive(),
        whatIf: (w) => { what = w; viewChanged = true; said.delete('card'); compute(); void render() },
        view: (v) => { viewChanged = v; void render() },
        money: (t) => { today = t; void render() },
        guesses: async () => {
          driving = false
          const next = await guessForm(guesses, start.habits, { g: GUESSES, h: defaults })
          if (!next) return
          guesses = next.g
          start = { ...start, habits: next.h }
          await keep(next.g, next.h)
          compute()
          void render()
        },
        leave: () => { driving = false; trip++; leave() },
      }, { eating: start.eatingOut > 0, loan: start.town.loan > 0 })
      compute()
      void render(false)
      g.speak('uncle', '30 years? I will be right here.')
    })

    g.panel?.remove()
    g.panel = undefined
    g.scene.sky = 0
    g.scene.headroom = 0
    g.scene.fit()
    if (tag) g.labels.unpin(tag)
    ;(boss?.m as Container | undefined)?.destroy({ children: true })
    document.body.classList.remove('future')
    g.labels.pop('Back to today', iso(9, 9, 30))
  }
}

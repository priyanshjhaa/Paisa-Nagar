import { barLength, playBar, playFx, type Fx, type Mood } from './synth'

const KEY = 'paisa-nagar-sound'
type Part = 'music' | 'effects'

/** Plays sound once the player has touched the page, and remembers what they turned off. */
class Sound {
  on: Record<Part, boolean> = { music: true, effects: true }
  private ctx?: AudioContext
  private bus: Partial<Record<Part, GainNode>> = {}
  private track?: GainNode
  private mood: Mood = 'day'
  private next = 0
  private bar = 0
  private last: Partial<Record<Fx, number>> = {}

  constructor() {
    try {
      const s = JSON.parse(localStorage.getItem(KEY) ?? '{}')
      for (const p of ['music', 'effects'] as const) if (typeof s[p] === 'boolean') this.on[p] = s[p]
    } catch { /* fall back to the defaults */ }
    const wake = () => {
      removeEventListener('pointerdown', wake)
      removeEventListener('keydown', wake)
      this.start()
    }
    addEventListener('pointerdown', wake)
    addEventListener('keydown', wake)
    document.addEventListener('visibilitychange', () => void (document.hidden ? this.ctx?.suspend() : this.ctx?.resume()))
    document.addEventListener('click', (e) => {
      // Phones only allow sound from a finished tap, not from the first touch.
      if (this.ctx && this.ctx.state !== 'running') void this.ctx.resume()
      const b = (e.target as HTMLElement).closest<HTMLElement>('button')
      const part = b?.dataset.audio
      if (part === 'all') this.set(this.silent ? { music: true, effects: true } : { music: false, effects: false })
      else if (part) this.set({ [part]: !this.on[part as Part] })
      else if (b && !b.dataset.slot) this.play('tap')
    })
  }
  get silent() { return !this.on.music && !this.on.effects }

  private start() {
    if (typeof AudioContext === 'undefined') return
    const ctx = (this.ctx = new AudioContext())
    const limit = ctx.createDynamicsCompressor()
    limit.threshold.value = -14
    limit.connect(ctx.destination)
    for (const p of ['music', 'effects'] as const) {
      const g = ctx.createGain()
      g.gain.value = this.on[p] ? this.level(p) : 0
      g.connect(limit)
      this.bus[p] = g
    }
    this.newTrack()
    setInterval(() => {
      if (!this.on.music || ctx.state !== 'running') return
      if (this.next < ctx.currentTime) this.next = ctx.currentTime + 0.05
      while (this.next < ctx.currentTime + 0.6) {
        playBar(ctx, this.track!, this.mood, this.bar++, this.next)
        this.next += barLength(this.mood)
      }
    }, 150)
  }
  /** Music sits well under the effects. */
  private level(p: Part) { return p === 'music' ? 0.42 : 0.7 }

  private newTrack() {
    const { ctx } = this
    if (!ctx) return
    const now = ctx.currentTime
    const old = this.track
    if (old) {
      old.gain.setTargetAtTime(0, now, 0.25)
      setTimeout(() => old.disconnect(), 4000)
    }
    this.track = ctx.createGain()
    this.track.connect(this.bus.music!)
    this.next = now + 0.15
    this.bar = 0
  }
  setMood(m: Mood) {
    if (m === this.mood) return
    this.mood = m
    this.newTrack()
  }
  play(fx: Fx) {
    const { ctx } = this
    if (!ctx || !this.on.effects || ctx.state !== 'running') return
    const now = ctx.currentTime
    if (now - (this.last[fx] ?? -1) < 0.06) return
    this.last[fx] = now
    playFx(ctx, this.bus.effects!, fx, now + 0.01)
  }
  set(change: Partial<Record<Part, boolean>>) {
    Object.assign(this.on, change)
    for (const p of ['music', 'effects'] as const) this.bus[p]?.gain.setTargetAtTime(this.on[p] ? this.level(p) : 0, this.ctx!.currentTime, 0.05)
    try { localStorage.setItem(KEY, JSON.stringify(this.on)) } catch { /* not worth bothering anyone about */ }
    this.label()
  }
  /** Keeps every sound button on the page honest. */
  label(root: ParentNode = document) {
    root.querySelectorAll<HTMLElement>('[data-audio]').forEach((b) => {
      const part = b.dataset.audio
      const on = part === 'all' ? !this.silent : this.on[part as Part]
      if (part === 'all') b.setAttribute('aria-pressed', String(on))
      else b.textContent = `${part === 'music' ? 'Music' : 'Effects'} ${on ? 'on' : 'off'}`
    })
  }
}
export const sound = new Sound()

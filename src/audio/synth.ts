/**
 * Every sound in the town is made here from oscillators and noise, so there are no audio files.
 * These functions only need a context and a time, which lets them be rendered offline and measured.
 */
type Ctx = BaseAudioContext
export type Mood = 'day' | 'night' | 'dream' | 'future'
export type Fx =
  | 'tap' | 'send' | 'back' | 'train' | 'coins' | 'dusk' | 'stomp' | 'roar' | 'bite' | 'boom' | 'crash' | 'bad'
  | 'squeak' | 'morning' | 'paper' | 'omen' | 'win' | 'badge' | 'tick' | 'throw' | 'bonk' | 'ko'

const hush = new WeakMap<Ctx, AudioBuffer>()
function noiseOf(ctx: Ctx) {
  let b = hush.get(ctx)
  if (!b) {
    b = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate)
    const d = b.getChannelData(0)
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
    hush.set(ctx, b)
  }
  return b
}
/** A gain that rises quickly and fades away. */
function env(ctx: Ctx, out: AudioNode, t: number, vol: number, dur: number, attack = 0.005) {
  const g = ctx.createGain()
  g.gain.setValueAtTime(0.0001, t)
  g.gain.exponentialRampToValueAtTime(vol, t + attack)
  g.gain.exponentialRampToValueAtTime(0.0001, t + attack + dur)
  g.connect(out)
  return g
}
function tone(ctx: Ctx, out: AudioNode, t: number, o: { f: number; to?: number; dur: number; vol: number; type?: OscillatorType; attack?: number }) {
  const osc = ctx.createOscillator()
  osc.type = o.type ?? 'sine'
  osc.frequency.setValueAtTime(o.f, t)
  if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, t + o.dur)
  osc.connect(env(ctx, out, t, o.vol, o.dur, o.attack))
  osc.start(t)
  osc.stop(t + o.dur + (o.attack ?? 0.005) + 0.03)
}
function noise(ctx: Ctx, out: AudioNode, t: number, o: { f: number; to?: number; q?: number; dur: number; vol: number; kind?: BiquadFilterType; attack?: number }) {
  const n = ctx.createBufferSource()
  n.buffer = noiseOf(ctx)
  n.loop = true
  const f = ctx.createBiquadFilter()
  f.type = o.kind ?? 'bandpass'
  f.Q.value = o.q ?? 1
  f.frequency.setValueAtTime(o.f, t)
  if (o.to) f.frequency.exponentialRampToValueAtTime(o.to, t + o.dur)
  n.connect(f).connect(env(ctx, out, t, o.vol, o.dur, o.attack))
  n.start(t, Math.random() * 0.5)
  n.stop(t + o.dur + (o.attack ?? 0.005) + 0.03)
}
/** A plucked string with a little buzz, somewhere between a sitar and a toy. */
function pluck(ctx: Ctx, out: AudioNode, t: number, f: number, dur: number, vol: number, buzz = 1) {
  tone(ctx, out, t, { f, dur, vol, type: 'triangle' })
  tone(ctx, out, t, { f: f * 2.003, dur: dur * 0.6, vol: vol * 0.3 * buzz, type: 'sawtooth' })
  tone(ctx, out, t, { f: f * 3.01, dur: dur * 0.3, vol: vol * 0.18 * buzz, type: 'square' })
}
const ge = (ctx: Ctx, out: AudioNode, t: number, vol: number) => tone(ctx, out, t, { f: 130, to: 62, dur: 0.24, vol })
const SA = 196
const hz = (semi: number) => SA * 2 ** (semi / 12)

export function playFx(ctx: Ctx, out: AudioNode, fx: Fx, t: number) {
  const T = (at: number, o: Parameters<typeof tone>[3]) => tone(ctx, out, t + at, o)
  const N = (at: number, o: Parameters<typeof noise>[3]) => noise(ctx, out, t + at, o)
  const P = (at: number, semi: number, dur = 0.4, vol = 0.3) => pluck(ctx, out, t + at, hz(semi), dur, vol)
  switch (fx) {
    case 'tap': T(0, { f: 620, to: 480, dur: 0.05, vol: 0.18, type: 'triangle' }); break
    case 'send': P(0, 12 + [0, 2, 4, 7, 9][Math.floor(Math.random() * 5)], 0.18, 0.2); break
    case 'back': P(0, 5, 0.16, 0.18); break
    case 'tick': T(0, { f: 1100, dur: 0.03, vol: 0.12, type: 'square' }); break
    case 'coins': [0, 0.07, 0.15].forEach((d, i) => T(d, { f: 1500 + i * 320, dur: 0.16, vol: 0.14, type: 'triangle' })); break
    case 'train':
      for (const f of [466, 587, 698]) { T(0, { f, dur: 0.45, vol: 0.09, type: 'square', attack: 0.04 }); T(0.6, { f, dur: 0.8, vol: 0.09, type: 'square', attack: 0.04 }) }
      for (let i = 0; i < 9; i++) N(0.2 + i * (0.13 + i * 0.012), { f: 900, dur: 0.09, vol: 0.2 * (1 - i / 14) })
      break
    case 'dusk': [7, 5, 1, 0].forEach((s, i) => P(i * 0.17, s, 0.7, 0.24)); break
    case 'stomp': T(0, { f: 95, to: 38, dur: 0.22, vol: 0.5 }); N(0, { f: 200, dur: 0.1, vol: 0.2, kind: 'lowpass' }); break
    case 'roar':
      T(0, { f: 150, to: 52, dur: 1, vol: 0.26, type: 'sawtooth', attack: 0.09 }); T(0, { f: 157, to: 47, dur: 1, vol: 0.2, type: 'sawtooth', attack: 0.09 })
      N(0, { f: 700, to: 180, dur: 0.95, vol: 0.4, attack: 0.09 })
      break
    case 'bite': N(0, { f: 1500, to: 500, dur: 0.08, vol: 0.45 }); N(0.12, { f: 1200, to: 400, dur: 0.09, vol: 0.4 }); T(0.12, { f: 170, to: 80, dur: 0.12, vol: 0.28 }); break
    case 'boom': T(0, { f: 160, to: 34, dur: 0.4, vol: 0.6 }); N(0, { f: 1400, to: 120, dur: 0.32, vol: 0.45, kind: 'lowpass' }); break
    case 'crash': for (let i = 0; i < 6; i++) N(i * 0.075, { f: 380 + Math.random() * 900, dur: 0.16, vol: 0.38 }); T(0, { f: 100, to: 36, dur: 0.5, vol: 0.4 }); break
    case 'bad': [3, 2, 1, 0].forEach((s, i) => T(i * 0.2, { f: hz(s), dur: i === 3 ? 0.8 : 0.2, vol: 0.18, type: 'sawtooth' })); break
    case 'throw': N(0, { f: 500, to: 1500, q: 2, dur: 0.16, vol: 0.12, attack: 0.05 }); break
    case 'bonk': T(0, { f: 330 + Math.random() * 90, to: 150, dur: 0.13, vol: 0.34, type: 'triangle' }); N(0, { f: 1300, dur: 0.05, vol: 0.2 }); break
    case 'ko': [0, 4, 7, 12].forEach((s, i) => P(0.05 + i * 0.07, s + 12, 0.4, 0.26)); T(0, { f: 240, to: 60, dur: 0.25, vol: 0.4 }); break
    case 'squeak': [0, 0.13, 0.22].forEach((d) => T(d, { f: 2100, to: 2900, dur: 0.07, vol: 0.12 })); break
    case 'morning': [[0, 660, 880, 0.12], [0.15, 880, 990, 0.12], [0.32, 1175, 740, 0.55]].forEach(([d, f, to, dur]) => T(d, { f, to, dur, vol: 0.13, type: 'sawtooth', attack: 0.02 })); break
    case 'paper': N(0, { f: 3200, to: 900, dur: 0.3, vol: 0.25, attack: 0.08 }); T(0.36, { f: 120, to: 60, dur: 0.14, vol: 0.45 }); N(0.36, { f: 500, dur: 0.06, vol: 0.3 }); break
    case 'omen': P(0, 6, 0.6, 0.3); P(0.14, 0, 1, 0.3); break
    case 'win': [0, 4, 7, 12, 16].forEach((s, i) => P(i * 0.11, s + 12, i === 4 ? 1.2 : 0.4, 0.26)); ge(ctx, out, t + 0.44, 0.5); break
    case 'badge': [12, 16, 19, 24].forEach((s, i) => { P(i * 0.08, s, 0.7, 0.22); T(i * 0.08, { f: hz(s + 12), dur: 0.5, vol: 0.07 }) }); break
  }
}

interface Tune {
  bpm: number
  /** One warm chord per bar, in semitones from SA. The first note is also the bass. */
  chords: number[][]
  /** How often the kalimba plays, from 0 to 1. */
  busy: number
  /** Brushes and a soft heartbeat, or nothing at all. */
  drums: boolean
  lift: number
}
const TUNES: Record<Mood, Tune> = {
  // an unhurried afternoon with chai
  day: { bpm: 74, busy: 0.5, drums: true, lift: 12, chords: [[0, 4, 7, 11, 14], [-3, 0, 4, 7, 11], [-7, -3, 0, 4, 7], [-5, 0, 2, 5, 9]] },
  // the monsters are out, but the lamps are lit
  night: { bpm: 62, busy: 0.36, drums: true, lift: 0, chords: [[-3, 0, 4, 7, 11], [-7, -3, 0, 4, 7], [0, 4, 7, 11], [-5, -1, 2, 5, 9]] },
  // half asleep
  dream: { bpm: 54, busy: 0.42, drums: false, lift: 12, chords: [[0, 4, 7, 11, 18], [2, 6, 9, 14], [-3, 0, 4, 11], [-7, -3, 0, 7, 11]] },
  // a long drive at sunset
  future: { bpm: 82, busy: 0.56, drums: true, lift: 0, chords: [[-7, -3, 0, 4, 7], [-5, -1, 2, 7, 9], [-8, -1, 2, 7], [-3, 0, 4, 7, 11]] },
}
/** Five notes that sit kindly on every chord above. */
const FIVE = [0, 2, 4, 7, 9]
export const barLength = (m: Mood) => (60 / TUNES[m].bpm) * 4

/** A soft room: treble rolled off, and a slow echo that fades into the distance. */
const rooms = new WeakMap<AudioNode, AudioNode>()
function roomOf(ctx: Ctx, out: AudioNode, beat: number) {
  let room = rooms.get(out)
  if (!room) {
    const soft = ctx.createBiquadFilter()
    soft.type = 'lowpass'
    soft.frequency.value = 1800
    soft.Q.value = 0.4
    const echo = ctx.createDelay(2)
    echo.delayTime.value = beat * 0.75
    const again = ctx.createGain()
    again.gain.value = 0.32
    const dark = ctx.createBiquadFilter()
    dark.type = 'lowpass'
    dark.frequency.value = 1100
    soft.connect(out)
    soft.connect(echo).connect(dark).connect(again)
    again.connect(echo)
    again.connect(out)
    rooms.set(out, (room = soft))
  }
  return room
}
/** A thumb piano: round, with a tiny wooden tick at the front. */
function kalimba(ctx: Ctx, out: AudioNode, t: number, f: number, vol: number) {
  tone(ctx, out, t, { f, dur: 1.5, vol, attack: 0.018 })
  tone(ctx, out, t, { f: f * 2, dur: 0.5, vol: vol * 0.16, attack: 0.012 })
  tone(ctx, out, t, { f: f * 5.4, dur: 0.06, vol: vol * 0.05, attack: 0.008 })
}

/** The little tune being hummed: [note or rest] for each of the eight steps in a bar. */
const humming = new Map<Mood, (number | null)[]>()
function hum(mood: Mood, bar: number) {
  const { busy } = TUNES[mood]
  let tune = humming.get(mood)
  // Hold on to a melody for eight bars, long enough to feel familiar.
  if (!tune || bar % 8 === 0) {
    let at = 2 + Math.floor(Math.random() * 3)
    tune = Array.from({ length: 16 }, (_, i) => {
      at = Math.max(0, Math.min(8, at + Math.floor(Math.random() * 3) - 1))
      return Math.random() < (i % 2 ? busy * 0.55 : busy * 1.25) ? at : null
    })
    humming.set(mood, tune)
  }
  return tune.slice((bar % 2) * 8, (bar % 2) * 8 + 8)
}

/** Schedules one bar of music. */
export function playBar(ctx: Ctx, out: AudioNode, mood: Mood, bar: number, t: number) {
  const tune = TUNES[mood]
  const len = barLength(mood)
  const step = len / 8
  // the off-beats arrive a touch late, like someone relaxed is playing
  const when = (i: number) => t + i * step + (i % 2 ? step * 0.2 : 0) + Math.random() * 0.012
  const room = roomOf(ctx, out, len / 4)
  const chord = tune.chords[bar % tune.chords.length]

  // chords swell in like a harmonium in the next room
  chord.forEach((n, i) => {
    const at = t + i * 0.045
    tone(ctx, room, at, { f: hz(n) * 0.9985, dur: len * 0.98, vol: 0.036, type: 'triangle', attack: len * 0.16 })
    tone(ctx, room, at, { f: hz(n) * 1.0015, dur: len * 0.98, vol: 0.036, attack: len * 0.2 })
  })
  tone(ctx, room, t, { f: hz(chord[0] - 12), dur: len * 0.5, vol: 0.15, attack: 0.04 })
  if (tune.drums) tone(ctx, room, when(5), { f: hz(chord[0] - 12), dur: len * 0.22, vol: 0.09, attack: 0.04 })

  // every fourth bar the melody rests and the chords have the room to themselves
  if (bar % 4 !== 3) hum(mood, bar).forEach((d, i) => {
    if (d !== null) kalimba(ctx, room, when(i), hz(FIVE[d % 5] + 12 * Math.floor(d / 5) + tune.lift), 0.1 + Math.random() * 0.035)
  })
  if (tune.drums) {
    for (const i of [0, 4]) tone(ctx, room, when(i), { f: 84, to: 48, dur: 0.2, vol: 0.16, attack: 0.012 })
    for (let i = 0; i < 8; i++) noise(ctx, room, when(i), { f: 1900, q: 0.6, dur: i % 4 === 2 ? 0.16 : 0.06, vol: i % 4 === 2 ? 0.03 : 0.011, attack: 0.02 })
  }
  // crickets, far off
  if (mood === 'night') for (const b of [1, 4.6]) for (let i = 0; i < 3; i++) tone(ctx, out, t + b * step + i * 0.075, { f: 3900, dur: 0.045, vol: 0.006, attack: 0.012 })
}

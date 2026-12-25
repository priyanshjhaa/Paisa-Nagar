/**
 * Every sound in the town is made here from oscillators and noise, so there are no audio files.
 * These functions only need a context and a time, which lets them be rendered offline and measured.
 */
type Ctx = BaseAudioContext
export type Mood = 'day' | 'night' | 'dream' | 'future'
export type Fx =
  | 'tap' | 'send' | 'back' | 'train' | 'coins' | 'dusk' | 'stomp' | 'roar' | 'bite' | 'boom' | 'crash' | 'bad'
  | 'squeak' | 'morning' | 'paper' | 'omen' | 'win' | 'badge' | 'tick'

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
const na = (ctx: Ctx, out: AudioNode, t: number, vol: number) => {
  tone(ctx, out, t, { f: 410, to: 380, dur: 0.09, vol })
  noise(ctx, out, t, { f: 2600, dur: 0.03, vol: vol * 0.6 })
}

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
    case 'squeak': [0, 0.13, 0.22].forEach((d) => T(d, { f: 2100, to: 2900, dur: 0.07, vol: 0.12 })); break
    case 'morning': [[0, 660, 880, 0.12], [0.15, 880, 990, 0.12], [0.32, 1175, 740, 0.55]].forEach(([d, f, to, dur]) => T(d, { f, to, dur, vol: 0.13, type: 'sawtooth', attack: 0.02 })); break
    case 'paper': N(0, { f: 3200, to: 900, dur: 0.3, vol: 0.25, attack: 0.08 }); T(0.36, { f: 120, to: 60, dur: 0.14, vol: 0.45 }); N(0.36, { f: 500, dur: 0.06, vol: 0.3 }); break
    case 'omen': P(0, 6, 0.6, 0.3); P(0.14, 0, 1, 0.3); break
    case 'win': [0, 4, 7, 12, 16].forEach((s, i) => P(i * 0.11, s + 12, i === 4 ? 1.2 : 0.4, 0.26)); ge(ctx, out, t + 0.44, 0.5); break
    case 'badge': [12, 16, 19, 24].forEach((s, i) => { P(i * 0.08, s, 0.7, 0.22); T(i * 0.08, { f: hz(s + 12), dur: 0.5, vol: 0.07 }) }); break
  }
}

interface Tune { bpm: number; scale: number[]; phrases: (number | null)[][]; drums: string; lift: number; soft: boolean; drone: number }
const _ = null
const TUNES: Record<Mood, Tune> = {
  // Bhupali: five cheerful notes, no way to sound sad
  day: { bpm: 104, scale: [0, 2, 4, 7, 9], lift: 12, soft: false, drone: 0.05, drums: 'g.n.g.nn', phrases: [
    [0, _, 1, 2, _, 3, 2, 1], [2, _, 3, 4, 3, _, 2, _], [4, 3, 2, _, 1, 2, 0, _], [3, _, 5, _, 4, 3, 2, _], [0, 1, 2, 3, _, 2, _, 1], [5, _, 4, 3, _, 2, 1, 0]] },
  // Bhairav: the flat second does the lurking
  night: { bpm: 84, scale: [0, 1, 4, 5, 7, 8, 11], lift: 0, soft: false, drone: 0.08, drums: 'g..gn.g.', phrases: [
    [0, _, _, 1, _, 0, _, _], [2, _, 1, _, 0, _, _, _], [4, _, 5, 4, _, _, 2, _], [1, _, 2, _, 1, 0, _, _], [_, _, 4, _, 3, 2, 1, _]] },
  dream: { bpm: 72, scale: [0, 2, 4, 6, 7, 9, 11], lift: 12, soft: true, drone: 0.07, drums: '........', phrases: [
    [0, _, 2, _, 4, _, 6, _], [7, _, 4, _, 3, _, _, _], [2, _, 4, _, 6, _, 4, _], [5, _, 3, _, 1, _, _, _]] },
  future: { bpm: 122, scale: [0, 2, 4, 7, 9], lift: 12, soft: false, drone: 0.04, drums: 'g.nng.n.', phrases: [
    [0, 2, 4, 2, 5, 4, 2, 4], [1, 3, 5, 3, 6, 5, 3, 5], [5, 4, 2, 4, 0, 2, 4, 5], [7, 5, 4, 5, 2, 4, 2, 0]] },
}
export const barLength = (m: Mood) => (60 / TUNES[m].bpm) * 4

/** Schedules one bar of music. Phrases are picked at random so it never quite loops. */
export function playBar(ctx: Ctx, out: AudioNode, mood: Mood, bar: number, t: number) {
  const tune = TUNES[mood]
  const len = barLength(mood)
  const step = len / 8
  // the drone breathes under everything
  for (const [semi, v] of [[-12, 1], [-5, 0.6], [0, 0.5]]) tone(ctx, out, t, { f: hz(semi), dur: len * 1.05, vol: tune.drone * v, type: 'triangle', attack: len * 0.3 })
  // one bar in four is left for the drums, so ears can rest
  const rest = bar % 4 === 3 && !tune.soft && Math.random() < 0.6
  if (!rest) tune.phrases[Math.floor(Math.random() * tune.phrases.length)].forEach((d, i) => {
    if (d === null) return
    const n = tune.scale.length
    const f = hz(tune.scale[d % n] + 12 * Math.floor(d / n) + tune.lift)
    if (tune.soft) tone(ctx, out, t + i * step, { f, dur: 1.5, vol: 0.12, attack: 0.05 })
    else pluck(ctx, out, t + i * step, f, 0.5, 0.15, mood === 'future' ? 1.4 : 0.8)
  })
  ;[...tune.drums].forEach((c, i) => {
    if (c === 'g') ge(ctx, out, t + i * step, 0.3)
    if (c === 'n') na(ctx, out, t + i * step, 0.13)
  })
}

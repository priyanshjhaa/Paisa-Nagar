import { Graphics } from 'pixi.js'

export const TW = 16
export const TH = 8
export interface P { x: number; y: number }

/** Grid position (plus height) to world pixels. x runs down-right, y runs down-left. */
export const iso = (x: number, y: number, z = 0): P => ({ x: (x - y) * TW, y: (x + y) * TH - z })

const warmed = new Map<number, number>()
/** Takes the edge off a colour: a little less loud, a little more candlelight. */
export function warm(c: number) {
  let out = warmed.get(c)
  if (out === undefined) {
    const [r, g, b] = [16, 8, 0].map((s) => (c >> s) & 255)
    const grey = r * 0.3 + g * 0.59 + b * 0.11
    const ch = (v: number, cream: number) => Math.min(255, Math.round((v * 0.82 + grey * 0.18) * 0.87 + cream * 0.13))
    out = (ch(r, 255) << 16) | (ch(g, 232) << 8) | ch(b, 200)
    warmed.set(c, out)
  }
  return out
}

export function quad(g: Graphics, pts: P[], color: number, alpha = 1) {
  return g.poly(pts.flatMap((p) => [p.x, p.y])).fill({ color: warm(color), alpha })
}
export const ground = (g: Graphics, x0: number, y0: number, x1: number, y1: number, color: number, z = 0) =>
  quad(g, [iso(x0, y0, z), iso(x1, y0, z), iso(x1, y1, z), iso(x0, y1, z)], color)

/** Panel on the left-facing wall (y constant). */
export const faceL = (g: Graphics, y: number, u0: number, u1: number, z0: number, z1: number, color: number) =>
  quad(g, [iso(u0, y, z0), iso(u1, y, z0), iso(u1, y, z1), iso(u0, y, z1)], color)
/** Panel on the right-facing wall (x constant). */
export const faceR = (g: Graphics, x: number, u0: number, u1: number, z0: number, z1: number, color: number) =>
  quad(g, [iso(x, u0, z0), iso(x, u1, z0), iso(x, u1, z1), iso(x, u0, z1)], color)

export function shade(c: number, f: number) {
  const ch = (s: number) => Math.min(255, Math.round(((c >> s) & 255) * f))
  return (ch(16) << 16) | (ch(8) << 8) | ch(0)
}

export function box(g: Graphics, x0: number, y0: number, x1: number, y1: number, h: number, color: number, base = 0) {
  faceL(g, y1, x0, x1, base, base + h, shade(color, 0.84))
  faceR(g, x1, y0, y1, base, base + h, shade(color, 0.62))
  ground(g, x0, y0, x1, y1, color, base + h)
  // a doodled outline around the whole block
  const top = base + h
  g.poly([iso(x0, y1, base), iso(x1, y1, base), iso(x1, y0, base), iso(x1, y0, top), iso(x0, y0, top), iso(x0, y1, top)].flatMap((p) => [p.x, p.y])).stroke({ color: 0x5b4030, width: 1, alpha: 0.7 })
}

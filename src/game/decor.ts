import { Graphics } from 'pixi.js'
import { iso, type P } from './iso'

/** Things the laddoo shop sells for the town. Each is drawn around its own feet. */
export const DECOR: Record<string, { at: P; z?: number; draw: () => Graphics }> = {
  lights: {
    at: { x: 9, y: 9 }, z: 22.3,
    draw: () => {
      const g = new Graphics()
      const mid = iso(9, 9)
      const post = (x: number, y: number) => { const p = iso(x, y); return { x: p.x - mid.x, y: p.y - mid.y } }
      const posts = [post(6.9, 11.1), post(6.9, 6.9), post(11.1, 6.9), post(11.1, 11.1)]
      for (const p of posts) g.rect(p.x - 1, p.y - 30, 2, 30).fill(0x6b4630).circle(p.x, p.y - 31, 2).fill(0xffd23f)
      const bulbs = [0xffd23f, 0xe8336d, 0x59c9d6, 0xffa24d]
      posts.forEach((a, i) => {
        const b = posts[(i + 1) % 4]
        const at = (k: number) => ({ x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k - 29 + Math.sin(k * Math.PI) * 9 })
        g.moveTo(at(0).x, at(0).y)
        for (let k = 1; k <= 10; k++) g.lineTo(at(k / 10).x, at(k / 10).y)
        g.stroke({ color: 0x4b3326, width: 1 })
        for (let k = 1; k < 10; k++) { const p = at(k / 10); g.circle(p.x, p.y + 2, 4).fill({ color: bulbs[k % 4], alpha: 0.3 }).circle(p.x, p.y + 2, 2).fill(bulbs[k % 4]) }
      })
      return g
    },
  },
  peacockbird: {
    at: { x: 14.3, y: 17 },
    draw: () => {
      const g = new Graphics()
      for (let i = 0; i <= 8; i++) {
        const a = Math.PI * (1.08 + (i / 8) * 0.84), x = Math.cos(a) * 17, y = Math.sin(a) * 17 - 7
        g.moveTo(0, -7).lineTo(x, y).stroke({ color: 0x2f8f6b, width: 5 })
        g.circle(x, y, 3).fill(0x59c9d6).circle(x, y, 1.5).fill(0x27407a)
      }
      g.rect(-2, -3, 1, 3).rect(2, -3, 1, 3).fill(0x4b3326)
      g.ellipse(0, -7, 5, 5).fill(0x2f6fde).rect(-2, -17, 4, 9).fill(0x2f6fde).circle(0, -18, 3).fill(0x3f86ee)
      g.rect(-1, -24, 2, 3).fill(0x59c9d6).rect(-2, -19, 1, 1).rect(1, -19, 1, 1).fill(0x20101c).rect(-1, -17, 2, 2).fill(0xffd23f)
      return g
    },
  },
  cart: {
    at: { x: 12.7, y: 10.8 },
    draw: () => {
      const g = new Graphics()
      g.rect(-13, -14, 24, 11).fill(0xf6f1e4).stroke({ color: 0x4b3326, width: 1 }).rect(-13, -10, 24, 3).fill(0xe8336d)
      g.rect(-11, -30, 1, 16).rect(8, -30, 1, 16).fill(0x6b4630)
      for (let i = 0; i < 6; i++) g.poly([-15 + i * 4.6, -27, -10.4 + i * 4.6, -27, -11 + i * 4, -34, -14 + i * 4, -34]).fill(i % 2 ? 0xfff6e2 : 0x59c9d6)
      for (const x of [-8, 6]) g.circle(x, -3, 4).fill(0x4b3326).circle(x, -3, 2).fill(0xc9b78f)
      g.rect(-4, -22, 3, 6).fill(0xffd98c).rect(-3, -16, 1, 2).fill(0xb87a4f).rect(1, -22, 3, 6).fill(0xf2a0b5).rect(2, -16, 1, 2).fill(0xb87a4f)
      return g
    },
  },
  fountain: {
    at: { x: 5.7, y: 17.1 },
    draw: () => {
      const g = new Graphics()
      g.ellipse(0, -3, 18, 9).fill(0xb8ab98).stroke({ color: 0x4b3326, width: 1 }).ellipse(0, -5, 15, 7).fill(0x59b8d6).ellipse(-4, -6, 6, 2).fill(0xa8e2ee)
      g.rect(-2, -18, 4, 14).fill(0xcfc6b8).ellipse(0, -18, 8, 3.5).fill(0xe9e0cf).ellipse(0, -19, 6, 2).fill(0x7fd0e4)
      for (const s of [-1, 1]) for (const [x, y] of [[2, -27], [5, -28], [8, -25], [10, -20], [11, -14], [12, -9]]) g.rect(s * x - 1, y, 2, 3).fill(0xdff6fb)
      g.rect(-1, -28, 2, 9).fill(0xdff6fb)
      return g
    },
  },
  statue: {
    at: { x: 17.7, y: 13.9 },
    draw: () => {
      const g = new Graphics()
      g.rect(-14, -7, 28, 8).fill(0xb8ab98).rect(-11, -13, 22, 7).fill(0xe9e0cf).rect(-7, -11, 14, 3).fill(0xffd23f)
      g.circle(0, -28, 16).fill(0xf3b03a).stroke({ color: 0x4b3326, width: 1.5 })
      // lumpy, like the real thing
      for (let i = 0; i < 46; i++) { const a = i * 2.4, r = Math.sqrt(i / 46) * 14; g.circle(Math.cos(a) * r, -28 + Math.sin(a) * r, 1.6).fill([0xffd06b, 0xdf8f22, 0xf9c04f][i % 3]) }
      for (const [x, y] of [[4, -36], [-7, -26], [7, -23]]) g.rect(x, y, 3, 2).fill(0x8a3b1c)
      g.rect(-1, -47, 3, 4).fill(0x6aa257)
      return g
    },
  },
}

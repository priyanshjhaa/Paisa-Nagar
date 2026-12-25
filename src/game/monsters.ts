import { Container, Graphics, Rectangle, Sprite } from 'pixi.js'
import type { BillId } from '../engine/types'
import { scooter } from './sprites'

/** Monsters are drawn around their feet at (0, 0), facing left into town. */
const draw: Record<BillId, () => Container> = {
  rent: () => {
    const g = new Graphics()
    g.rect(-9, -9, 6, 9).rect(4, -9, 6, 9).fill(0x5a2b7d)
    g.ellipse(0, -20, 15, 14).fill(0x8a45b8)
    g.ellipse(-2, -16, 9, 8).fill(0xb67be0)
    g.rect(-15, -12, 30, 5).fill(0xffb52e)
    g.ellipse(0, -36, 11, 9).fill(0x8a45b8)
    g.poly([-10, -41, -14, -51, -5, -44]).poly([10, -41, 14, -51, 5, -44]).fill(0xfff3d6)
    g.rect(-8, -39, 5, 4).rect(1, -39, 5, 4).fill(0xfff6a8)
    g.rect(-7, -38, 2, 3).rect(2, -38, 2, 3).fill(0x20101c)
    g.rect(-7, -32, 12, 3).fill(0x20101c).rect(-6, -34, 2, 3).rect(2, -34, 2, 3).fill(0xffffff)
    // the key to your own flat, held hostage
    g.rect(-24, -28, 3, 16).fill(0xffd23f).circle(-23, -31, 5).fill(0xffd23f).circle(-23, -31, 2).fill(0x5a2b7d)
    g.rect(-21, -16, 4, 2).rect(-21, -20, 4, 2).fill(0xffd23f)
    return g
  },
  delivery: () => {
    const c = new Container()
    for (const [x, y] of [[-24, -4], [-8, 5], [0, -9], [16, 1], [30, -6]]) {
      const s = new Sprite(scooter)
      s.anchor.set(0.5, 1)
      s.scale.x = -1
      s.position.set(x, y)
      c.addChild(s)
    }
    return c
  },
  groceries: () => {
    const g = new Graphics()
    g.rect(-7, -5, 4, 5).rect(4, -5, 4, 5).fill(0x7a1f4a)
    g.ellipse(0, -17, 16, 14).fill(0xc2336f)
    g.ellipse(0, -17, 10, 14).fill(0xd95a8c).ellipse(0, -17, 4, 14).fill(0xe98bb0)
    g.poly([-5, -29, 0, -42, 2, -30]).poly([0, -29, 7, -40, 5, -29]).fill(0x5fbf4a)
    g.poly([-10, -23, -3, -20, -3, -17, -10, -18]).poly([10, -23, 3, -20, 3, -17, 10, -18]).fill(0xffffff)
    g.rect(-6, -20, 2, 3).rect(4, -20, 2, 3).fill(0x20101c)
    g.rect(-5, -12, 10, 3).fill(0x20101c)
    return g
  },
  power: () => {
    const g = new Graphics()
    g.ellipse(0, -26, 11, 12).rect(-11, -26, 22, 18).fill(0xfff27a)
    g.poly([-11, -9, -11, -2, -6, -8, -1, -1, 4, -8, 9, -2, 11, -9]).fill(0xfff27a)
    g.rect(-6, -30, 4, 6).rect(2, -30, 4, 6).fill(0x2a1c5a)
    g.ellipse(0, -18, 3, 4).fill(0x2a1c5a)
    g.poly([14, -40, 7, -30, 12, -30, 8, -20, 20, -33, 14, -33, 18, -40]).fill(0xffa51f)
    return g
  },
  // a shopping bag that has been waiting for you
  other: () => {
    const g = new Graphics()
    g.rect(-8, -5, 4, 5).rect(4, -5, 4, 5).fill(0x7a3b12)
    g.poly([-14, -32, 14, -32, 17, -4, -17, -4]).fill(0xff8a2f).poly([4, -32, 14, -32, 17, -4, 6, -4]).fill(0xd9681a)
    g.rect(-8, -42, 2, 11).rect(5, -42, 2, 11).rect(-8, -43, 15, 2).fill(0x7a3b12)
    g.rect(-10, -26, 6, 6).rect(1, -26, 6, 6).fill(0xffffff).rect(-9, -25, 3, 4).rect(2, -25, 3, 4).fill(0x20101c)
    g.rect(-11, -16, 21, 7).fill(0x20101c)
    for (const x of [-10, -5, 0, 5]) g.poly([x, -16, x + 4, -16, x + 2, -12]).fill(0xffffff)
    return g
  },
  wedding: () => {
    const g = new Graphics()
    // the horse
    g.rect(-9, -9, 3, 9).rect(-4, -9, 3, 9).rect(7, -9, 3, 9).rect(11, -9, 3, 9).fill(0xe6e1f0)
    g.rect(-10, -19, 24, 11).fill(0xffffff).rect(-17, -30, 8, 14).rect(-22, -29, 7, 6).fill(0xffffff)
    g.rect(-20, -28, 2, 2).fill(0x20101c).rect(-4, -20, 13, 9).fill(0xe0218a).rect(-4, -12, 13, 2).fill(0xffd23f)
    // the groom
    g.rect(-1, -33, 8, 14).fill(0xffd23f).rect(0, -40, 6, 7).fill(0xb87a4f).rect(-1, -44, 8, 5).fill(0xe8336d).rect(2, -48, 2, 5).fill(0xffd23f)
    // the band
    for (const [x, c] of [[-31, 0xe8336d], [24, 0x2f6fde], [36, 0xe8336d]] as const) {
      g.rect(x, -14, 7, 9).fill(c).rect(x + 1, -5, 2, 5).rect(x + 4, -5, 2, 5).fill(0xffffff).rect(x + 1, -19, 5, 5).fill(0x8d5a3b)
      g.rect(x, -21, 7, 3).fill(0xffd23f).circle(x - 1, -9, 4).fill(0xffd23f).circle(x - 1, -9, 2).fill(0xb8651b)
    }
    return g
  },
  emi: () => {
    const g = new Graphics()
    g.poly([10, -8, 44, -2, 48, -12, 40, -9, 14, -28]).fill(0x178a6b)
    g.rect(-15, -11, 12, 11).rect(5, -11, 12, 11).fill(0x178a6b)
    g.ellipse(2, -30, 21, 23).fill(0x20b087)
    g.ellipse(-4, -26, 13, 17).fill(0xc9f2a5)
    for (const y of [-38, -32, -26, -20, -14]) g.rect(-15, y, 21, 1).fill(0x8cc97a)
    g.ellipse(-6, -58, 16, 12).fill(0x20b087).rect(-27, -59, 17, 10).fill(0x20b087)
    g.poly([4, -70, 12, -78, 13, -64]).poly([14, -60, 24, -64, 19, -50]).poly([20, -46, 31, -48, 23, -36]).fill(0xff5a3d)
    g.rect(-13, -65, 7, 6).fill(0xfff6a8).rect(-12, -64, 3, 5).fill(0x20101c).rect(-15, -68, 10, 3).fill(0x0f6b52)
    g.rect(-26, -52, 16, 3).fill(0x20101c)
    for (const x of [-25, -21, -17, -13]) g.rect(x, -52, 2, 2).fill(0xffffff)
    // briefcase, naturally
    g.rect(-24, -36, 13, 4).fill(0x20b087).rect(-34, -34, 14, 10).fill(0x7a4a24).rect(-30, -37, 6, 3).fill(0x4d2c12).rect(-28, -30, 2, 3).fill(0xffd23f)
    return g
  },
}

export const makeMonster = (id: BillId) => {
  const c = new Container()
  c.addChild(draw[id]())
  c.eventMode = 'static'
  // roomy enough for a thumb
  c.hitArea = id === 'emi' ? new Rectangle(-40, -84, 92, 90) : id === 'delivery' ? new Rectangle(-40, -34, 86, 48) : new Rectangle(-34, -58, 70, 66)
  c.cursor = 'pointer'
  return c
}

export const LINES: Record<BillId, { arrive: string; leave: string; poke: string[] }> = {
  rent: { arrive: 'First of the month!', leave: 'No, I will not fix the tap.', poke: ['Hands off. I own that hand.', 'No bachelors. No complaints.'] },
  delivery: { arrive: 'Sir, 2 minutes away!', leave: 'Please rate us 5 stars!', poke: ['Sir, location is correct?', 'Extra chutney is ₹20.'] },
  groceries: { arrive: 'Prices went up. Cry.', leave: 'Now go chop my cousins.', poke: ['I have layers. All angry.', 'Try me. You will weep.'] },
  power: { arrive: 'Who left the geyser on?', leave: 'Bzzt. See you next month.', poke: ['AC at 16? Really?', 'Bzzt!'] },
  other: { arrive: 'It was on sale!', leave: 'Return window: closed.', poke: ['Only 2 left in stock!', 'You deserved it. Probably.'] },
  wedding: { arrive: 'Surprise! You are invited!', leave: 'Four functions left!', poke: ['Dance first, talk later!', 'Only 800 people. Intimate.'] },
  emi: { arrive: 'It is the 5th. I am here.', leave: 'Same time next month.', poke: ['That tickled my interest.', 'I live here now.'] },
}

/** Real surprises are rarely weddings. */
export const SURPRISE = { arrive: 'Surprise!', leave: 'Did not see that coming, did you?', poke: ['I was not in the budget.', 'Boo.'] }

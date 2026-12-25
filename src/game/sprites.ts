import { Texture } from 'pixi.js'

function texture(rows: string[], pal: Record<string, string>) {
  const c = document.createElement('canvas')
  c.width = Math.max(...rows.map((r) => r.length))
  c.height = rows.length
  const x = c.getContext('2d')!
  rows.forEach((r, j) => [...r].forEach((ch, i) => {
    if (pal[ch]) { x.fillStyle = pal[ch]; x.fillRect(i, j, 1, 1) }
  }))
  const t = Texture.from(c)
  t.source.scaleMode = 'nearest'
  return t
}

const SKIN = ['#8d5a3b', '#b87a4f', '#6f4328', '#d09a6b']
const CLOTH = ['#e8336d', '#ffc83d', '#2f6fde', '#ffffff', '#8b3fd1', '#ff7a2f', '#19a974', '#f25f5c']
const BODY = {
  shirt: ['.hhh.', '.sss.', 'ccccc', 'scccs', '.ccc.'],
  turban: ['ttttt', '.sss.', 'ccccc', 'scccs', '.ccc.'],
  sari: ['.hhhh', '.sssh', 'ccctc', 'scctc', 'ccctc'],
}
const LEGS = [['.p.p.', '.p.p.'], ['.p.p.', 'p...p']]

/** [standing, striding] frames for each townsperson. */
export const people: [Texture, Texture][] = CLOTH.flatMap((c, i) =>
  (Object.keys(BODY) as (keyof typeof BODY)[]).map((kind, k) => {
    const pal = { h: '#20151c', s: SKIN[(i + k) % 4], c, t: CLOTH[(i + 3) % CLOTH.length], p: kind === 'sari' ? c : '#2b2d52' }
    return LEGS.map((l) => texture([...BODY[kind], ...l], pal)) as [Texture, Texture]
  }))

export const uncle = texture([
  '...ggggg....', '..ggggggg...', '..gssssss...', '..skkskks...', '..ssssss....', '...wwww.....',
  '..vwwwwv....', '.vvwwwwvv...', '.vvwwwwvvs..', '.svwwwwvss..', '..wwwwwwww..', 'bbbbbbbbbbbb',
  'BBBwwBBwwBBB', 'b..ww..ww..b', 'b..kk..kk..b',
], { g: '#e4e6ee', s: '#a86e45', k: '#241a22', w: '#fdfdff', v: '#8a4b2c', b: '#7a4a24', B: '#5a3418' })

const AUNTY = [
  '....hhh.....', '..hhhhhh....', '..hsssss....', '..hskrks.rrr', '...sssss.rrr', '..ppppy..s..',
  '.pppppyypss.', '.ppppyyppp..', '.spppyyppp..', '..ppyyppp...', '..ppyyppp...', '..ppyypppp..',
  '.pppyypppp..', '.pppyypppp..', '..yyyyyyy...',
]
const drape = (p: string, y: string) => texture(AUNTY, { h: '#20151c', s: '#b87a4f', k: '#20151c', r: '#d1462f', p, y })
/** SIP Aunty in each sari the laddoo shop sells. */
export const saris: Record<string, Texture> = {
  pink: drape('#e0218a', '#ffd23f'), peacock: drape('#168a8f', '#f0b93a'), marigold: drape('#f28c1e', '#fff0a8'), bridal: drape('#b3172b', '#ffd76a'),
}
export const aunty = saris.pink

export const bro = texture([
  '..hhhhh...', '.hhhhhhh..', '.hsssssh..', '.kkkkkkk..', '..sssss...', '..sswss...', '.eeeeeee..',
  'eeewewweee', 'eeeeeeeees', 'e.eeeee.ks', 's.eeeee...', '..jjjjj...', '..jj.jj...', '..jj.jj...', '..ww.ww...',
], { h: '#3a2116', s: '#c98d5f', k: '#0d0d1a', w: '#ffffff', e: '#18c77a', j: '#27407a' })

export const rat = texture([
  '..........rr..', '.gggggg..grrg.', 'gggggggggggkg.', 'ggggggggggggpp', 'gggggggggggg..', '.g..g...g..g..',
], { g: '#8c8fa8', r: '#f2a0b5', k: '#12101c', p: '#f2a0b5' })

export const cow = texture([
  '...............h.h', '...............www', '.wwwwwwwwwwwwwwwkw', 'wwwbbwwwwwbbbwwwpp', 'wwbbbwwwwwwbbwww..',
  'k.wwwwwwwwwwwww...', '..wwwwwwwwwwwww...', '..w.w.......w.w...', '..w.w.......w.w...', '..k.k.......k.k...',
], { w: '#fff8ef', b: '#9a5a36', k: '#20151c', h: '#e8a13a', p: '#f2a0b5' })

export const scooter = texture([
  '.....rrr......', '....rrrrr.....', 'ooo..ssk......', 'ooo.rrrr......', 'ooo.rrrrss.k..', 'ooorrrr..skk..',
  'kkkkjjjj..rr..', 'rrrrrjjjrrrr..', '.rrrrrrrrrrrr.', '.kkk......kkk.', '.kwk......kwk.', '.kkk......kkk.',
], { r: '#ff4d3d', s: '#b87a4f', k: '#1a1626', o: '#ffb52e', j: '#27407a', w: '#cfd3e6' })

export const dadi = texture([
  '...gggggg...', '..ggggggggg.', '..gssssssgg.', '..skkskkssg.', '..ssssss..g.', '...sssyy....',
  '..wwwyyyww..', '.wwwwywwwww.', '.wwwwwwwwws.', '.swwwwwwwss.', '..yywwwwyy..', '.wwwwwwwwww.',
  '.wwwwwwwwww.', '.yyyyyyyyyy.',
], { g: '#eceef5', s: '#a86e45', k: '#241a22', w: '#8a2be2', y: '#ffd23f' })

/** A jetpack trooper from the background coin fight, facing right. */
export const trooper = (jacket: string) => texture([
  '......kkkkkk....', '.....kgggggGk...', '....kggggggGGk..', '....kGGGGGGGGkk.', '....kllllllllk..', '....ksslwlwlsk..', '.kkkksssssssk...',
  'kddkkkssssskk...', 'kddkjjkkkkjjk...', 'kDdkjjjyjjjjkkkk', 'kDdkjjjyjjssmmmk', 'kDDkkjjyjjkkkkk.', 'kkkkkbbbbbbk....', '..kaakbbkbbk....', '...kk.kbkkbk....', '.....kkkk.kkkk..',
], { k: '#4b3326', g: '#8ea75f', G: '#6f8a49', l: '#7fc4c9', w: '#fffaf0', s: '#c98d5f', d: '#c9cdbd', D: '#9aa08d', j: jacket, y: '#ffe3a3', m: '#8b8f80', b: '#7b6a52', a: '#ffa94d' })

const CHAPPAL = ['..bbbbb...', '.brrrrrbb.', 'brryrrrrrb', 'bryyyyrrrb', 'brryrrrrrb', '.brrrrrbb.', '..bbbbb...']
/** What Aunty throws. */
export const weapons: Record<string, Texture> = {
  blue: texture(CHAPPAL, { b: '#4b3326', r: '#5b8fb9', y: '#ffd98c' }),
  kolhapuri: texture(CHAPPAL, { b: '#4b2a14', r: '#b9743a', y: '#f3d3a0' }),
  belan: texture(['..bbbbbbbb..', 'bbrrrrrrrrbb', 'yyrwwwrrrryy', 'bbrrrrrrrrbb', '..bbbbbbbb..'], { b: '#4b3326', r: '#d9a066', w: '#f3cf9a', y: '#8a4b2c' }),
  cooker: texture(['....kk.....', '..bbbbbb...', '.bgggggGb..', '.bwggggGbkk', '.bwggggGbkk', '.bgggggGb..', '..bbbbbb...'], { b: '#4b3326', g: '#c3cbd6', G: '#8d97a8', w: '#ffffff', k: '#2b2d3a' }),
  gold: texture(CHAPPAL, { b: '#8a5a08', r: '#f5bd2f', y: '#fff6c9' }),
}

/** A character or thing as an image, for the page rather than the canvas. */
export const portrait = (t: Texture) => (t.source.resource as HTMLCanvasElement).toDataURL()

/** Laddoos and what they buy. Game things only: none of this is money, and none of it changes a fight or a balance. */
export type Kind = 'weapon' | 'sari' | 'decor'
export interface Item { id: string; kind: Kind; name: string; what: string; price: number }
export const SHOP: Item[] = [
  { id: 'blue', kind: 'weapon', name: 'Hawai chappal', what: 'The classic', price: 0 },
  { id: 'kolhapuri', kind: 'weapon', name: 'Kolhapuri', what: 'Handmade pain', price: 200 },
  { id: 'belan', kind: 'weapon', name: 'Belan', what: 'Rolls more than rotis', price: 450 },
  { id: 'cooker', kind: 'weapon', name: 'Pressure cooker', what: 'Three whistles, then this', price: 800 },
  { id: 'gold', kind: 'weapon', name: 'Golden chappal', what: 'For special relatives', price: 1500 },
  { id: 'pink', kind: 'sari', name: 'Rani pink', what: 'Her everyday sari', price: 0 },
  { id: 'peacock', kind: 'sari', name: 'Peacock silk', what: 'Teal with a gold border', price: 250 },
  { id: 'marigold', kind: 'sari', name: 'Marigold', what: 'Bright as Diwali', price: 400 },
  { id: 'bridal', kind: 'sari', name: 'Bridal red', what: 'She wore it once, in 1994', price: 900 },
  { id: 'lights', kind: 'decor', name: 'Festival lights', what: 'Strung around the Chowk', price: 300 },
  { id: 'peacockbird', kind: 'decor', name: 'Peacock', what: 'Judges everyone quietly', price: 350 },
  { id: 'cart', kind: 'decor', name: 'Kulfi cart', what: 'Parked by the main road', price: 500 },
  { id: 'fountain', kind: 'decor', name: 'Fountain', what: 'Finally, a civic amenity', price: 850 },
  { id: 'statue', kind: 'decor', name: 'Giant laddoo', what: 'A monument to your aim', price: 1200 },
]
const item = (id: string) => SHOP.find((i) => i.id === id)

export interface Daily { day: string; streak: number; paid: number }
export interface Purse { laddoos: number; owned: string[]; weapon: string; sari: string; decor: string[]; daily?: Daily }
export const newPurse = (): Purse => ({ laddoos: 0, owned: ['blue', 'pink'], weapon: 'blue', sari: 'pink', decor: [] })

const DAY = /^\d{4}-\d{2}-\d{2}$/
const count = (v: unknown) => (typeof v === 'number' && Number.isSafeInteger(v) && v >= 0 ? v : 0)
/** Reads whatever is stored. Anything odd falls back to the free things, because this must never stop the game. */
export function parsePurse(raw: unknown): Purse {
  const p = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
  const ids = (v: unknown) => (Array.isArray(v) ? v : []).filter((x): x is string => typeof x === 'string' && !!item(x))
  const owned = [...new Set(['blue', 'pink', ...ids(p.owned)])]
  const worn = (v: unknown, kind: Kind, free: string) => (typeof v === 'string' && owned.includes(v) && item(v)!.kind === kind ? v : free)
  const d = p.daily as Record<string, unknown> | undefined
  return {
    laddoos: count(p.laddoos), owned, weapon: worn(p.weapon, 'weapon', 'blue'), sari: worn(p.sari, 'sari', 'pink'),
    decor: [...new Set(ids(p.decor))].filter((x) => owned.includes(x) && item(x)!.kind === 'decor'),
    ...(d && typeof d === 'object' && typeof d.day === 'string' && DAY.test(d.day) ? { daily: { day: d.day, streak: count(d.streak), paid: count(d.paid) } } : {}),
  }
}
/** When a backup is restored nothing already won is lost. */
export const mergePurses = (now: Purse, old: Purse): Purse => ({
  ...old, laddoos: Math.max(now.laddoos, old.laddoos), owned: [...new Set([...now.owned, ...old.owned])],
  daily: !old.daily || (now.daily && now.daily.day >= old.daily.day) ? now.daily : old.daily,
})

/** Puts an owned thing to use. Decorations switch on and off. */
export function use(p: Purse, id: string): Purse {
  const it = item(id)
  if (!it || !p.owned.includes(id)) return p
  if (it.kind === 'decor') return { ...p, decor: p.decor.includes(id) ? p.decor.filter((x) => x !== id) : [...p.decor, id] }
  return { ...p, [it.kind]: id }
}
export function buy(p: Purse, id: string): Purse {
  const it = item(id)
  if (!it || p.owned.includes(id) || p.laddoos < it.price) return p
  return use({ ...p, laddoos: p.laddoos - it.price, owned: [...p.owned, id] }, id)
}
export const earn = (p: Purse, n: number): Purse => ({ ...p, laddoos: p.laddoos + n })

/** Days since 1970 for a calendar day, so clock changes never matter. */
export const dayNumber = (day: string) => Math.round(Date.parse(`${day}T00:00Z`) / 864e5)
/** The streak still alive today: it survives until a whole day is missed. */
export const streakOn = (p: Purse, day: string) => (p.daily && dayNumber(day) - dayNumber(p.daily.day) <= 1 ? p.daily.streak : 0)
export const doneOn = (p: Purse, day: string) => p.daily?.day === day

/**
 * Pays for a finished daily fight. The first one of the day also pays for the streak;
 * later tries that day pay only for beating your score. Turning the clock back pays nothing.
 */
export function finishDaily(p: Purse, day: string, score: number) {
  const last = p.daily
  if (last && dayNumber(day) < dayNumber(last.day)) return { purse: p, gain: 0, bonus: 0, streak: last.streak }
  if (last?.day === day) {
    const gain = Math.max(0, score - last.paid)
    return { purse: { ...earn(p, gain), daily: { ...last, paid: last.paid + gain } }, gain, bonus: 0, streak: last.streak }
  }
  const streak = streakOn(p, day) + 1
  const bonus = 20 * Math.min(streak, 7)
  return { purse: { ...earn(p, score + bonus), daily: { day, streak, paid: score } }, gain: score, bonus, streak }
}

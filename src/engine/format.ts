const inr = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 })
export const rupees = (n: number) => (n < 0 ? '−' : '') + '₹' + inr.format(Math.abs(n))
export const signed = (n: number) => (n > 0 ? '+' : '') + rupees(n)

/** Reads "1,20,000", "₹85k", "1.2 lakh" or "2cr". Blank is zero. Null if it makes no sense. */
export function parseRupees(text: string): number | null {
  const t = text.toLowerCase().replace(/[₹,\s]/g, '')
  if (!t) return 0
  const m = /^(\d+(?:\.\d+)?|\.\d+)(k|l|lakhs?|lacs?|cr|crores?)?$/.exec(t)
  if (!m) return null
  const by = !m[2] ? 1 : m[2] === 'k' ? 1e3 : m[2].startsWith('l') ? 1e5 : 1e7
  const n = Math.round(Number(m[1]) * by)
  return n <= 1e12 ? n : null
}
export const plain = (n: number) => inr.format(n)
export const monthLabel = (key: string) =>
  new Date(Number(key.slice(0, 4)), Number(key.slice(5)) - 1, 1).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })
export const monthKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
/** A calendar day on the player's own clock, like 2026-12-25. */
export const dayKey = (d = new Date()) => `${monthKey(d)}-${String(d.getDate()).padStart(2, '0')}`
export const nextKey = (key: string) => monthKey(new Date(Number(key.slice(0, 4)), Number(key.slice(5)), 1))

/** Big numbers the way people say them: ₹85,000, ₹32.4 lakh, ₹1.84 crore. */
export function spoken(n: number) {
  const a = Math.abs(n)
  const say = (v: number, d: number, word: string) => `${n < 0 ? '−' : ''}₹${Number(v.toFixed(d)).toLocaleString('en-IN')} ${word}`
  if (a >= 9995000) return say(a / 1e7, 2, 'crore')
  return a >= 1e5 ? say(a / 1e5, 1, 'lakh') : rupees(Math.round(n))
}

const inr = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 })
export const rupees = (n: number) => (n < 0 ? '−' : '') + '₹' + inr.format(Math.abs(n))
export const signed = (n: number) => (n > 0 ? '+' : '') + rupees(n)

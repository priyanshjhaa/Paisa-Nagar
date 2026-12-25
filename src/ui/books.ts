import { BILL_TYPES, HOMES, KINDS, newId, townFrom, undoMonth, type Account, type Actuals, type Closed, type Kind, type Save, type UsualBill } from '../engine/books'
import { dayKey, monthKey, monthLabel, parseRupees, plain, rupees, signed } from '../engine/format'
import { assets, netWorth } from '../engine/month'
import { erase, fromBackup, lastBackup, markBackup, toBackup, loadPurse, purseIn, storePurse } from '../engine/store'
import { mergePurses, type Purse } from '../engine/purse'
import type { BillId, Loan, MonthResult } from '../engine/types'
import { esc, open } from './open'

const money = (field: string, value: number, label: string) =>
  `<input class="money" inputmode="decimal" autocomplete="off" data-f="${field}" value="${value ? plain(value) : ''}" placeholder="0" aria-label="${esc(label)}">`
const text = (value: string, label: string) =>
  `<input data-f="name" maxlength="60" autocomplete="off" value="${esc(value)}" placeholder="${esc(label)}" aria-label="${esc(label)}">`
const select = (all: Record<string, string>, value: string, label: string) =>
  `<select data-f="type" aria-label="${label}">${Object.entries(all).map(([k, v]) => `<option value="${k}" ${k === value ? 'selected' : ''}>${v}</option>`).join('')}</select>`
const drop = '<button type="button" class="drop" data-drop aria-label="Remove this row">×</button>'
const kindLabels = Object.fromEntries(Object.entries(KINDS).map(([k, v]) => [k, v.label]))

const accountRow = (a: Account) => `<div class="line acc" data-id="${esc(a.id)}">${text(a.name, 'Name')}${select(kindLabels, a.kind, 'Type')}${money('balance', a.balance, 'Balance')}${drop}</div>`
const loanRow = (l: Loan) => `<div class="line loan" data-id="${esc(l.id)}">${text(l.name, 'Loan name')}${money('balance', l.balance, 'Still owed')}
  <input class="rate" inputmode="decimal" autocomplete="off" data-f="rate" value="${l.rate ? Number((l.rate * 100).toFixed(3)) : ''}" placeholder="%" aria-label="Yearly interest, percent">${money('emi', l.emi, 'EMI')}${drop}</div>`
const billRow = (b: UsualBill) => `<div class="line bill" data-id="${esc(b.id)}">${text(b.name, 'Bill')}${select(BILL_TYPES as Record<string, string>, b.type, 'Type')}${money('amount', b.amount, 'Amount')}${drop}</div>`
const surpriseRow = () => `<div class="line surprise">${text('', 'What was it?')}${money('amount', 0, 'Amount')}${drop}</div>`

const mark = (el: HTMLElement, wrong: boolean) => (wrong ? el.setAttribute('aria-invalid', 'true') : el.removeAttribute('aria-invalid'))

/** Reads fields, marking anything it cannot understand. */
class Reader {
  wrong: HTMLInputElement[] = []
  constructor(private d: HTMLElement) {}
  rows(cls: string) { return [...this.d.querySelectorAll<HTMLElement>(`.line.${cls}`)] }
  field<T extends HTMLInputElement | HTMLSelectElement = HTMLInputElement>(name: string, at: HTMLElement = this.d) { return at.querySelector<T>(`[data-f="${name}"]`)! }
  private check(el: HTMLInputElement, n: number | null) {
    mark(el, n === null)
    if (n === null) this.wrong.push(el)
    return n ?? 0
  }
  amount(el: HTMLInputElement) { return this.check(el, parseRupees(el.value)) }
  money(name: string, at?: HTMLElement) { return this.amount(this.field(name, at)) }
  rate(at: HTMLElement) {
    const el = this.field('rate', at)
    const n = Number(el.value.replace('%', '').trim())
    return this.check(el, Number.isFinite(n) && n >= 0 && n <= 100 ? n : null) / 100
  }
  name(at: HTMLElement, fallback: string) { return this.field('name', at).value.trim() || fallback }
  ok(message = 'Please fix the marked boxes. Amounts can look like 1,20,000 or 85k or 1.2 lakh.') {
    this.d.querySelector('.error')!.textContent = this.wrong.length ? message : ''
    this.wrong[0]?.focus()
    return this.wrong.length === 0
  }
}

/** Tidies amounts on blur, and wires "add" and "remove" buttons. */
function live(d: HTMLElement, add: Record<string, () => string> = {}, changed?: () => void) {
  d.addEventListener('focusout', (e) => {
    const el = e.target as HTMLInputElement
    if (!el.classList?.contains('money')) return
    const n = parseRupees(el.value)
    mark(el, n === null)
    if (n !== null) el.value = n ? plain(n) : ''
  })
  d.addEventListener('input', (e) => {
    mark(e.target as HTMLElement, false)
    if (!d.querySelector('[aria-invalid]')) d.querySelector('.error')!.textContent = ''
    changed?.()
  })
  d.addEventListener('click', (e) => {
    const t = e.target as HTMLElement
    if (t.matches('[data-drop]')) { t.closest('.line')!.remove(); changed?.() }
    const what = t.dataset.add
    if (!what) return
    const rows = d.querySelector(`#${what}`)!
    rows.insertAdjacentHTML('beforeend', add[what]())
    rows.lastElementChild!.querySelector('input')!.focus()
  })
}

const starter = (): Save => ({
  version: 1, nextMonth: monthKey(new Date()), salary: 0, epfContribution: 0, card: 0, loans: [], history: [],
  accounts: ([['Bank account', 'savings'], ['Emergency fund', 'emergency'], ['Mutual funds', 'mutual'], ['Stocks', 'stocks'], ['EPF', 'epf'], ['PPF', 'ppf'], ['Gold', 'gold']] as [string, Kind][])
    .map(([name, kind]) => ({ id: newId(), name, kind, balance: 0 })),
  bills: ([['Rent', 'rent'], ['Groceries', 'groceries'], ['Eating out and delivery', 'delivery'], ['Power, phone, internet', 'power'], ['Everything else', 'other']] as [string, BillId][])
    .map(([name, type]) => ({ id: newId(), name, type, amount: 0 })),
})

/** Shows one part of a long form at a time. Each part must make sense before moving on. */
function wizard(d: HTMLElement) {
  const parts = [...d.querySelectorAll<HTMLElement>('[data-part]')]
  const [back, next] = d.querySelectorAll<HTMLElement>('[data-go]')
  let at = 0
  const show = () => {
    parts.forEach((p, i) => { p.hidden = i !== at })
    d.querySelectorAll('.dots li').forEach((li, i) => { li.className = i < at ? 'past' : i === at ? 'now' : '' })
    d.querySelector<HTMLElement>('[value=cancel]')!.hidden = at > 0
    back.hidden = at === 0
    next.hidden = at === parts.length - 1
    d.querySelector<HTMLElement>('[value=save]')!.hidden = at < parts.length - 1
    d.scrollTop = 0
  }
  back.addEventListener('click', () => { at--; show() })
  next.addEventListener('click', () => {
    const r = new Reader(d)
    for (const el of parts[at].querySelectorAll<HTMLInputElement>('input.money')) r.amount(el)
    parts[at].querySelectorAll<HTMLElement>('.line.loan[data-id]').forEach((row) => r.rate(row))
    if (!r.ok()) return
    at++
    show()
    parts[at].querySelector<HTMLElement>('input.money')?.focus({ preventScroll: true })
  })
  show()
}

/** The setup form. Resolves with the new books, or null if cancelled. */
export async function townHall(current: Save | null): Promise<Save | null> {
  const s = current ?? starter()
  let out: Save | null = null
  await open('form', `
    <h2>${current ? 'Town Hall' : 'Set up your town'}</h2>
    <p>${current ? 'Keep these up to date. Changes apply from the next month you play.' : 'Rough numbers are fine. Skip anything you do not have, and change it later if you like.'}</p>
    ${current ? '' : '<ol class="dots" aria-hidden="true"><li>Earn</li><li>Have</li><li>Owe</li><li>Spend</li></ol>'}
    <section data-part>
    <p class="private">Everything stays in this browser on this device. Use nicknames only: no account numbers, no passwords.</p>
    <h3>Each month you earn</h3>
    <label class="pair"><span>Salary that reaches your bank</span>${money('salary', s.salary, 'Salary that reaches your bank')}</label>
    <label class="pair"><span>EPF added (yours and employer's)</span>${money('epfContribution', s.epfContribution, 'EPF added each month')}</label>
    </section><section data-part><h3>What you have</h3><div id="accounts">${s.accounts.map(accountRow).join('')}</div>
    <button type="button" class="add" data-add="accounts">Add something you own</button>
    </section><section data-part><h3>What you owe</h3>
    <div class="line loan heads" aria-hidden="true"><span>Loan</span><span>Still owed</span><span>Rate %</span><span>EMI</span></div>
    <div id="loans">${s.loans.map(loanRow).join('')}</div>
    <button type="button" class="add" data-add="loans">Add a loan</button>
    <label class="pair"><span>Unpaid credit card balance</span>${money('card', s.card, 'Unpaid credit card balance')}</label>
    </section><section data-part><h3>Usual monthly bills</h3><p class="hint">Leave out EMIs. They come from your loans.</p><div id="bills">${s.bills.map(billRow).join('')}</div>
    <button type="button" class="add" data-add="bills">Add a bill</button>
    ${s.history.length ? '' : `<label class="pair"><span>First month to play</span><input type="month" data-f="month" value="${s.nextMonth}" max="${monthKey(new Date())}"></label>`}
    </section>
    <div class="foot"><p class="error" role="alert"></p><p class="total"></p>
    <div class="choices"><button class="alt" value="cancel">Cancel</button>${current ? '' : '<button type="button" class="alt" data-go="-1">Back</button><button type="button" class="go" data-go="1">Next</button>'}<button class="go" value="save">Save my town</button></div></div>`, {
    init: (d) => {
      if (!current) wizard(d)
      const total = () => {
        const add = (cls: string) => [...d.querySelectorAll<HTMLInputElement>(`.${cls} [data-f=balance]`)].reduce((n, e) => n + (parseRupees(e.value) ?? 0), 0)
        const card = parseRupees(d.querySelector<HTMLInputElement>('[data-f=card]')!.value) ?? 0
        d.querySelector('.total')!.innerHTML = `Net worth <b>${rupees(add('acc') - add('loan') - card)}</b>`
      }
      live(d, {
        accounts: () => accountRow({ id: newId(), name: '', kind: 'other', balance: 0 }),
        loans: () => loanRow({ id: newId(), name: '', balance: 0, rate: 0, emi: 0 }),
        bills: () => billRow({ id: newId(), name: '', type: 'other', amount: 0 }),
      }, total)
      total()
    },
    before: (v, d) => {
      if (v !== 'save') return
      const r = new Reader(d)
      const accounts = r.rows('acc').map((row): Account => {
        const kind = r.field<HTMLSelectElement>('type', row).value as Kind
        return { id: row.dataset.id!, kind, name: r.name(row, KINDS[kind].label), balance: r.money('balance', row) }
      })
      const loans = r.rows('loan').filter((x) => x.dataset.id).map((row): Loan => ({ id: row.dataset.id!, name: r.name(row, 'Loan'), balance: r.money('balance', row), rate: r.rate(row), emi: r.money('emi', row) }))
      const bills = r.rows('bill').map((row): UsualBill => {
        const type = r.field<HTMLSelectElement>('type', row).value as BillId
        return { id: row.dataset.id!, type, name: r.name(row, BILL_TYPES[type]!), amount: r.money('amount', row) }
      })
      const month = d.querySelector<HTMLInputElement>('[data-f=month]')
      const nextMonth = month ? month.value : s.nextMonth
      const next = { ...s, salary: r.money('salary'), epfContribution: r.money('epfContribution'), card: r.money('card'), accounts, loans, bills, nextMonth }
      if (month && (!/^\d{4}-\d\d$/.test(nextMonth) || nextMonth > monthKey(new Date()))) {
        r.wrong.push(month)
        return r.ok('Pick this month or an earlier one to start from.')
      }
      if (!r.ok()) return false
      out = next
    },
  })
  return out
}

/** What really happened this month. Null means go back. */
export async function monthForm(s: Save): Promise<Actuals | null> {
  let out: Actuals | null = null
  await open('form', `
    <h2>${monthLabel(s.nextMonth)}</h2>
    <p>What really happened? Your usual numbers are filled in, so only fix what was different.</p>
    <h3>Came in</h3>
    <label class="pair"><span>Salary and other income</span>${money('salary', s.salary, 'Salary and other income')}</label>
    <label class="pair"><span>EPF added</span>${money('epfContribution', s.epfContribution, 'EPF added')}</label>
    <h3>Went out</h3>
    ${s.bills.map((b, i) => `<label class="pair"><span>${esc(b.name)}</span>${money(`bill${i}`, b.amount, b.name)}</label>`).join('')}
    ${s.loans.some((l) => l.balance > 0) ? `<p class="hint">EMIs of ${rupees(s.loans.filter((l) => l.balance > 0).reduce((n, l) => n + l.emi, 0))} are added for you.</p>` : ''}
    <h3>Any surprises?</h3><div id="surprises"></div>
    <button type="button" class="add" data-add="surprises">Add a surprise</button>
    <div class="foot"><p class="error" role="alert"></p>
    <div class="choices"><button class="alt" value="back">Back</button><button class="go" value="play">Bring in the train</button></div></div>`, {
    init: (d) => live(d, { surprises: surpriseRow }),
    before: (v, d) => {
      if (v !== 'play') return
      const r = new Reader(d)
      const next: Actuals = {
        salary: r.money('salary'), epfContribution: r.money('epfContribution'),
        bills: s.bills.map((b, i) => ({ ...b, amount: r.money(`bill${i}`) })),
        surprises: r.rows('surprise').map((row) => ({ name: r.name(row, 'A surprise'), amount: r.money('amount', row) })),
      }
      if (!r.ok()) return false
      out = next
    },
  })
  return out
}

/** The morning count: what each account really holds now. */
export async function balanceCheck(expected: Account[], r: MonthResult, label: string) {
  let out = { accounts: expected, card: r.closing.card }
  const homes = Object.entries(HOMES).map(([home, h]) => ({ h, list: expected.filter((a) => KINDS[a.kind].home === home) })).filter((x) => x.list.length)
  await open('form', `
    <h2>Check your balances</h2>
    <p>Check each balance at the end of ${label} and type what it really says. The boxes show what the books expect.</p>
    ${homes.map(({ h, list }) => `<h3>${h.name}</h3>${list.map((a) => `<label class="pair"><span>${esc(a.name)}</span>${money(`acc-${esc(a.id)}`, a.balance, a.name)}</label>`).join('')}`).join('')}
    <h3>Credit card</h3><label class="pair"><span>Unpaid balance</span>${money('card', r.closing.card, 'Unpaid card balance')}</label>
    <p class="hint">Changes to investments count as growth. Gaps in your bank or card are printed as "Unexplained".</p>
    <div class="foot"><p class="error" role="alert"></p><div class="choices"><button class="go" value="ok">Print the newspaper</button></div></div>`, {
    init: (d) => live(d),
    before: (_, d) => {
      const x = new Reader(d)
      const accounts = expected.map((a) => ({ ...a, balance: x.money(`acc-${esc(a.id)}`) }))
      const card = x.money('card')
      if (!x.ok()) return false
      out = { accounts, card }
    },
  })
  return out
}

const kept = (h: Closed) => (h.salary > 0 ? `${Math.round(((h.salary - h.spending - h.loanInterest) / h.salary) * 100)}%` : 'n/a')

/** Everything, in plain tables. Resolves with changed books if a month was undone. */
export async function ledgerBook(s: Save): Promise<Save | null> {
  const t = townFrom(s)
  const total = assets(t)
  const share = (n: number) => (total ? `${Math.round((n / total) * 100)}%` : '0%')
  const last = s.history.at(-1)
  const v = await open('ledger', `
    <header><h2>The Ledger</h2><button class="alt" value="back">Back</button></header>
    <dl class="sums"><div><dt>You own</dt><dd>${rupees(total)}</dd></div><div><dt>You owe</dt><dd>${rupees(t.loan + t.card)}</dd></div><div><dt>Net worth</dt><dd>${rupees(netWorth(t))}</dd></div></dl>
    <h3>What you own</h3>
    <div class="scroll"><table><thead><tr><th scope="col">Account</th><th scope="col">Type</th><th scope="col">Lives in</th><th scope="col">Balance</th><th scope="col">Share</th></tr></thead><tbody>
    ${s.accounts.filter((a) => a.balance > 0).sort((a, b) => b.balance - a.balance).map((a) => `<tr><th scope="row">${esc(a.name)}</th><td>${KINDS[a.kind].label}</td><td>${HOMES[KINDS[a.kind].home].name}</td><td>${rupees(a.balance)}</td><td>${share(a.balance)}</td></tr>`).join('') || '<tr><td colspan="5">Nothing yet. Add balances in Town Hall.</td></tr>'}
    </tbody></table></div>
    ${t.loan + t.card > 0 ? `<h3>What you owe</h3><div class="scroll"><table><thead><tr><th scope="col">Loan</th><th scope="col">Rate</th><th scope="col">EMI</th><th scope="col">Still owed</th></tr></thead><tbody>
    ${s.loans.filter((l) => l.balance > 0).map((l) => `<tr><th scope="row">${esc(l.name)}</th><td>${Number((l.rate * 100).toFixed(2))}%</td><td>${rupees(l.emi)}</td><td>${rupees(l.balance)}</td></tr>`).join('')}
    ${s.card ? `<tr><th scope="row">Credit card</th><td></td><td></td><td>${rupees(s.card)}</td></tr>` : ''}</tbody></table></div>` : ''}
    <h3>Month by month</h3>
    ${s.history.length ? s.history.map((h, i) => {
      const prev = s.history[i - 1]
      const adj = prev ? netWorth(h.opening) - netWorth(prev.closing) : 0
      const line = (l: string, n: number) => `<tr><th scope="row">${l}</th><td class="${n < 0 ? 'neg' : ''}">${signed(n)}</td></tr>`
      const a = h.allocation
      return `<details ${h === last ? 'open' : ''}><summary><b>${monthLabel(h.month)}</b><span>${signed(netWorth(h.closing) - netWorth(h.opening))}</span><span>${rupees(netWorth(h.closing))}</span></summary>
        <p class="hint">"${esc(h.headline)}"</p>
        <table>${adj ? line('Edited in Town Hall before this month', adj) : ''}
        <tr><th scope="row">Net worth at the start</th><td>${rupees(netWorth(h.opening))}</td></tr>
        ${line('Salary and other income', h.salary)}${line('EPF added', h.epfContribution)}
        ${h.bills.filter((b) => b.name !== 'EMI-zilla').map((b) => line(esc(b.name) + (b.expected ? '' : ' (surprise)'), -b.amount)).join('')}
        ${h.loanInterest ? line('Loan interest', -h.loanInterest) : ''}${h.growth ? line('Investment and EPF growth', h.growth) : ''}${h.unexplained ? line('Unexplained', h.unexplained) : ''}
        <tr class="total"><th scope="row">Net worth at the end</th><td>${rupees(netWorth(h.closing))}</td></tr></table>
        <p class="hint">Sent to the Wall ${rupees(a.wall)}, SIP ${rupees(a.sip)}, stocks ${rupees(a.stocks)}, extra on loans ${rupees(a.prepay)}. Income not spent: ${kept(h)}.</p></details>`
    }).reverse().join('') + `<div class="undo"><button class="alt" value="undo">Undo ${monthLabel(last!.month)}</button></div>` : '<p>No months yet. Play one and it will be written here.</p>'}`)
  if (v !== 'undo') return null
  const sure = await open('ask', `<h2>Undo ${monthLabel(last!.month)}?</h2><p>Balances go back to how they were before it. That month's record is removed, and so are any Town Hall balance changes made since.</p>
    <div class="choices"><button class="alt" value="no">Keep it</button><button class="go" value="yes">Undo the month</button></div>`)
  return sure === 'yes' ? undoMonth(s) : ledgerBook(s)
}

const day = (iso: string) => new Date(`${iso}T00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })
const today = () => dayKey()
export const backupNote = () => { const b = lastBackup(); return b ? `Last backup: ${day(b)}` : 'Not backed up yet' }

function download(s: Save) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([toBackup(s, loadPurse())], { type: 'application/json' }))
  a.download = `paisa-nagar-${today()}.backup.json`
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
  markBackup(today())
}

/** Backup, restore and erase. Resolves with restored books, 'erased', or null. */
export async function backupRoom(s: Save | null): Promise<Save | 'erased' | null> {
  let restored: Save | null = null
  let won: Purse | null = null
  const v = await open('form small', `
    <h2>Backup</h2>
    <p>Your town lives only in this browser. Clearing browser data deletes it, so keep a backup somewhere safe.</p>
    <p class="hint">Backups are ordinary text files. Anyone who opens one can read your numbers.</p>
    ${s ? `<button type="button" class="go" data-download>Download a backup</button><p class="hint" id="when">${backupNote()}</p>` : ''}
    <label class="file">Restore from a backup file<input type="file" accept=".json,application/json"></label>
    <p class="error" role="alert"></p>
    <div class="choices"><button class="alt" value="back">Back</button>${s ? '<button class="alt danger" value="erase">Erase my town</button>' : ''}</div>
    <button value="restore" hidden></button>`, {
    init: (d) => {
      d.querySelector('[data-download]')?.addEventListener('click', () => { download(s!); d.querySelector('#when')!.textContent = 'Backup saved to your downloads.' })
      d.querySelector<HTMLInputElement>('input[type=file]')!.addEventListener('change', async (e) => {
        const file = (e.target as HTMLInputElement).files?.[0]
        if (!file) return
        try {
          if (file.size > 5e6) throw new Error('That file is too big to be a Paisa Nagar backup.')
          const text = await file.text()
          restored = fromBackup(text)
          won = purseIn(text)
          d.querySelector<HTMLButtonElement>('[value=restore]')!.click()
        } catch (err) { d.querySelector('.error')!.textContent = (err as Error).message }
      })
    },
  })
  if (v === 'restore') {
    const r = restored!
    const sure = await open('ask', `<h2>Restore this town?</h2><p>Net worth ${rupees(netWorth(townFrom(r)))}, ${r.history.length} month${r.history.length === 1 ? '' : 's'} played, ${monthLabel(r.nextMonth)} up next.</p>
      ${s ? '<p>It will replace the town in this browser now.</p>' : ''}<div class="choices"><button class="alt" value="no">Cancel</button><button class="go" value="yes">Restore</button></div>`)
    if (sure !== 'yes') return backupRoom(s)
    if (won) storePurse(mergePurses(loadPurse(), won))
    markBackup(today()) // the file just used is a backup of exactly this town
    return r
  }
  if (v === 'erase') {
    const sure = await open('ask', `<h2>Erase your town?</h2><p>All balances and ${s!.history.length} month${s!.history.length === 1 ? '' : 's'} of history will be deleted from this browser, along with your laddoos and everything from the shop. Only a backup file can bring them back.</p>
      <div class="choices"><button class="go" value="no">Keep my town</button><button class="alt danger" value="yes">Erase everything</button></div>`)
    if (sure !== 'yes') return backupRoom(s)
    erase()
    return 'erased'
  }
  return null
}

export const alertBox = (title: string, body: string) => open('ask', `<h2>${title}</h2><p>${esc(body)}</p><div class="choices"><button class="go" value="ok">OK</button></div>`)

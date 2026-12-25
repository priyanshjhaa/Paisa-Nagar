import { townFrom, type Save } from '../engine/books'
import { monthKey, monthLabel, rupees, signed } from '../engine/format'
import { netWorth } from '../engine/month'
import { PLANS, PREMIUM, type DreamRun, type EventCard, type PlanId, type Setup, type Verdict } from '../engine/dream'
import type { Paper } from '../engine/paper'
import { sound } from '../audio/sound'
import { LEVELS, type Badge } from '../engine/badges'
import { medal } from './badges'
import { backupNote } from './books'
import { esc, open } from './open'

const ledger = (caption: string, first: string, last: string, v: { opening: number; closing: number; ledger: { label: string; amount: number }[] }) => `
  <table>
    <caption>${caption}</caption>
    <tr><th scope="row">${first}</th><td>${rupees(v.opening)}</td></tr>
    ${v.ledger.map((l) => `<tr><th scope="row">${l.label}</th><td class="${l.amount < 0 ? 'neg' : ''}">${signed(l.amount)}</td></tr>`).join('')}
    <tr class="total"><th scope="row">${last}</th><td>${rupees(v.closing)}</td></tr>
  </table>`

const audio = '<div class="audio"><button class="link" data-audio="music"></button><button class="link" data-audio="effects"></button></div>'
const labelled = { init: (d: HTMLDialogElement) => sound.label(d) }

export type Go = 'real' | 'sample' | 'dream' | 'time' | 'hall' | 'ledger' | 'badges' | 'backup'

/** The front gate. What it offers depends on whether you have a town yet. */
export const menu = (s: Save | null) => {
  const top = '<h1 lang="hi">पैसा नगर</h1>'
  if (!s) return open<Go>('intro', `${top}
    <p class="sub">You are the mayor. Your money lives here.</p>
    <ol>
      <li><b>Day</b> The salary train arrives. Send your money to work.</li>
      <li><b>Night</b> Your bills attack. They eat from the Chowk first, then smash the Wall.</li>
      <li><b>Morning</b> The Paisa Times prints everything.</li>
    </ol>
    <button class="go" value="hall">Set up my town</button>
    <button class="alt" value="sample">Try it with made-up numbers</button>
    <div class="two"><button class="alt" value="dream">Dream Town</button><button class="alt" value="time">Time travel</button></div>
    <button class="link" value="backup">Restore a backup</button>
    ${audio}
    <small>Your numbers never leave this browser.</small>`, labelled)
  const early = s.nextMonth > monthKey(new Date())
  return open<Go>('intro', `${top}
    <p class="sub">Net worth ${rupees(netWorth(townFrom(s)))}</p>
    ${early ? `<p>You are all caught up. ${monthLabel(s.nextMonth)} can be played once it begins.</p>` : `<button class="go" value="real">Play ${monthLabel(s.nextMonth)}</button>`}
    <div class="two"><button class="alt" value="dream">Dream Town</button><button class="alt" value="time">Time travel</button></div>
    <div class="two"><button class="alt" value="ledger">Ledger</button><button class="alt" value="badges">Badges</button><button class="alt" value="hall">Town Hall</button></div>
    <button class="link" value="backup">Backup and restore</button>
    <button class="link" value="sample">Demo town</button>
    ${audio}
    <small>${backupNote()}</small>`, labelled)
}

export const newspaper = (p: Paper, month: string, real: boolean, won: Badge[] = []) => open<'again' | 'dream' | 'menu'>('paper', `
  <header><span>${month} edition</span><h1>The Paisa Times</h1><span>Price: one chai</span></header>
  <h2>${esc(p.headline)}</h2>
  <p class="deck">${esc(p.deck)}</p>
  ${won.length ? `<ul class="won">${won.map((b) => `<li>${medal(b)}<span><b>${LEVELS[b.level]} badge: ${b.name}</b>${b.level < 3 ? `Next level: ${b.goal}` : 'Highest level'}</span></li>`).join('')}</ul>` : ''}
  <div class="cols">${p.stories.map((s) => `<article><h3>${esc(s.title)}</h3><p>${esc(s.body)}</p></article>`).join('')}</div>
  ${ledger('The month in exact rupees', 'Net worth at the start', 'Net worth now', p)}
  <div class="choices">${real ? '<button class="go" value="menu">Done</button>' : '<button class="go" value="menu">Main menu</button><button class="alt" value="again">Play this month again</button>'}
  <button class="alt" value="dream">Dream about next year</button></div>`)

export async function dreamSetup(previous: Setup) {
  const setup = { ...previous }
  await open('bed', `
    <h2>Dream Town</h2>
    <p>One year in about a minute, on a copy of your town. Real life usually spreads this much drama over several years.</p>
    <fieldset><legend>Each month, spare money goes to</legend>
      ${(Object.keys(PLANS) as PlanId[]).map((k) => `<label><input type="radio" name="plan" value="${k}" ${k === previous.plan ? 'checked' : ''}><span><b>${PLANS[k].name}</b>${PLANS[k].note}</span></label>`).join('')}
    </fieldset>
    <label class="cover"><input type="checkbox" name="cover" ${previous.insured ? 'checked' : ''}><span><b>Buy health cover</b>${rupees(PREMIUM)} a month</span></label>
    <button class="go" value="sleep">Fall asleep</button>`, { before: (_, d) => {
    setup.plan = d.querySelector<HTMLInputElement>('[name=plan]:checked')!.value as PlanId
    setup.insured = d.querySelector<HTMLInputElement>('[name=cover]')!.checked
  } })
  return setup
}

export const eventCard = (card: EventCard, run: DreamRun, month: string) => open('event', `
  <small>${month}</small>
  <h2>${card.title}</h2>
  <p>${card.body}</p>
  ${card.options.map((o) => `<button value="${o.id}"><b>${o.label}</b><span>${o.note}</span>${o.cost ? `<em>${run.funding(o.cost)}</em>` : ''}</button>`).join('')}`)

export const verdict = (v: Verdict) => open<'same' | 'new' | 'real'>('paper dreamt', `
  <header><span>Printed in your sleep</span><h1>The Dream Times</h1><span>Price: one nap</span></header>
  <h2>${v.headline}</h2>
  <p class="deck">${v.deck}</p>
  <section class="lessons"><h3>${v.fell ? 'What sank you' : 'What cost you'}</h3>
    ${v.lessons.length
      ? `<ol>${v.lessons.map((l) => `<li><b>${l.title}.</b> ${l.body}</li>`).join('')}</ol><p class="fine">Worked out by replaying this exact year with only that one thing changed.</p>`
      : `<p>${v.fell ? 'No single change would have saved this town. It needed several, or a kinder year.' : 'No single different decision would have made a real difference. Well played, Mayor.'}</p>`}
  </section>
  ${ledger('The dream in exact rupees', 'Net worth in January', v.fell ? 'Net worth when it fell' : 'Net worth in December', v)}
  <div class="choices"><button class="go" value="same">Same year, better choices</button>
  <button class="alt" value="new">Dream a new year</button>
  <button class="alt" value="real">Wake up</button></div>`)

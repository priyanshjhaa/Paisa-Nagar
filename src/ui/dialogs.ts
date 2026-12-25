import type { Tally } from '../engine/brawl'
import { ROUNDS, type TWISTS } from '../engine/daily'
import { doneOn, streakOn, type Purse } from '../engine/purse'
import { MONSTERS } from './places'
import type { BillId } from '../engine/types'
import { townFrom, type Save } from '../engine/books'
import { dayKey, monthKey, plain, monthLabel, rupees, signed } from '../engine/format'
import { netWorth } from '../engine/month'
import { PLANS, PREMIUM, type DreamRun, type EventCard, type PlanId, type Setup, type Verdict } from '../engine/dream'
import type { Paper } from '../engine/paper'
import { sound } from '../audio/sound'
import { LEVELS, type Badge } from '../engine/badges'
import { medal } from './badges'
import { backupDue, lastBackup } from '../engine/store'
import { backupNote } from './books'
import { esc, open } from './open'

const ledger = (caption: string, first: string, last: string, v: { opening: number; closing: number; ledger: { label: string; amount: number }[] }) => `
  <table>
    <caption>${caption}</caption>
    <tr><th scope="row">${first}</th><td>${rupees(v.opening)}</td></tr>
    ${v.ledger.map((l) => `<tr><th scope="row">${l.label}</th><td class="${l.amount < 0 ? 'neg' : ''}">${signed(l.amount)}</td></tr>`).join('')}
    <tr class="total"><th scope="row">${last}</th><td>${rupees(v.closing)}</td></tr>
  </table>`

const tile = (value: Go, title: string, note: string, cls = 'alt') => `<button class="${cls} tile" value="${value}"><b>${title}</b><span>${note}</span></button>`
const audio = '<div class="audio"><button class="link" data-audio="music"></button><button class="link" data-audio="effects"></button></div>'
const labelled = { init: (d: HTMLDialogElement) => sound.label(d) }

export type Go = 'real' | 'sample' | 'dream' | 'time' | 'hall' | 'ledger' | 'badges' | 'backup' | 'guide' | 'tour' | 'about' | 'daily' | 'shop'

const days = (n: number) => `${n} day${n === 1 ? '' : 's'}`
const play = (p: Purse) => {
  const today = dayKey(), streak = streakOn(p, today)
  return `<div class="two">${tile('daily', 'Daily fight', doneOn(p, today) ? `Done! Streak: ${days(streak)}` : streak ? `Keep your ${streak}-day streak` : 'One minute, new each day')}${tile('shop', 'Laddoo shop', `You have ${plain(p.laddoos)}`)}</div>`
}

/** The front gate. What it offers depends on whether you have a town yet. */
export const menu = (s: Save | null, p: Purse) => {
  const top = '<h1 lang="hi">पैसा नगर</h1>'
  if (!s) return open<Go>('intro', `${top}
    <p class="sub">Grow your money. Guard it from your bills.</p>
    ${tile('tour', 'Show me how to play', 'A practice month with SIP Aunty, about 2 minutes', 'go')}
    ${tile('hall', 'Use my own money', 'Four short questions, then play your real months')}
    ${play(p)}
    <div class="two">${tile('dream', 'Dream Town', 'A wild year in a minute')}${tile('time', 'Time travel', 'See 30 years ahead')}</div>
    <button class="link" value="guide">Read the guide</button>
    <button class="link" value="backup">Restore a backup</button>
    ${audio}
    <small>Your numbers never leave this browser. <button class="link fine" value="about">Privacy and disclaimer</button></small>`, labelled)
  const early = s.nextMonth > monthKey(new Date())
  return open<Go>('intro', `${top}
    <p class="sub">Net worth ${rupees(netWorth(townFrom(s)))}</p>
    ${early ? `<p>You are all caught up. ${monthLabel(s.nextMonth)} can be played once it begins.</p>` : `${tile('real', `Play ${monthLabel(s.nextMonth)}`, 'Bring in the salary, send it out, meet the bills', 'go')}`}
    ${play(p)}
    <div class="two">${tile('dream', 'Dream Town', 'A wild year in a minute')}${tile('time', 'Time travel', 'See 30 years ahead')}</div>
    ${backupDue(s, lastBackup()) ? `<button class="remind" value="backup"><b>Time for a backup</b><span>${s.history.length} month${s.history.length > 1 ? 's' : ''} of your town ${s.history.length > 1 ? 'live' : 'lives'} only in this browser</span></button>` : ''}
    <div class="two">${tile('ledger', 'Ledger', 'Your past months')}${tile('badges', 'Badges', 'Your good habits')}</div>
    <div class="two">${tile('hall', 'Town Hall', 'Edit your details')}${tile('guide', 'Guide', 'How it all works')}</div>
    <button class="link" value="backup">Backup and restore</button>
    <button class="link" value="tour">Practice month</button>
    ${audio}
    <small>${backupNote()}. <button class="link fine" value="about">Privacy and disclaimer</button></small>`, labelled)
}

/** How the fight went. Laddoos are only points. */
type Night = Tally & { stars: number; record: boolean; top: number }
export const newspaper = (p: Paper, month: string, real: boolean, won: Badge[] = [], night?: Night) => open<'again' | 'dream' | 'menu'>('paper', `
  <header><span>${month} edition</span><h1>The Paisa Times</h1><span>Price: one chai</span></header>
  <h2>${esc(p.headline)}</h2>
  <p class="deck">${esc(p.deck)}</p>
  ${night?.met ? `<div class="fought"><span class="stars" role="img" aria-label="${night.stars} of 3 stars">${'★'.repeat(night.stars)}<i>${'★'.repeat(3 - night.stars)}</i></span><p><b>${night.record ? 'New best night! ' : ''}${night.laddoos} laddoos</b>${night.beaten} of ${night.met} monsters knocked out, best run ${night.best} hits.${night.record ? '' : night.top === night.laddoos ? ' That is the score to beat.' : ` Your best night: ${night.top}.`} Every bill was still paid in full. Your laddoos are waiting in the shop.</p></div>` : ''}
  ${won.length ? `<ul class="won">${won.map((b) => `<li>${medal(b)}<span><b>${LEVELS[b.level]} badge: ${b.name}</b>${b.level < 3 ? `Next level: ${b.goal}` : 'Highest level'}</span></li>`).join('')}</ul>` : ''}
  <div class="cols">${p.stories.map((s) => `<article><h3>${esc(s.title)}</h3><p>${esc(s.body)}</p></article>`).join('')}</div>
  ${ledger('The month in exact rupees', 'Net worth at the start', 'Net worth now', p)}
  <div class="choices">${real ? '<button class="go" value="menu">Done</button>' : '<button class="go" value="menu">Main menu</button><button class="alt" value="again">Play this month again</button>'}
  <button class="alt" value="dream">Dream about next year</button></div>`)

/** The end of the practice month. */
export const learned = (hasTown: boolean) => open<'hall' | 'menu' | 'again'>('ask', `
  <h2>You know how to play!</h2>
  <p>That was a whole month: payday, plan, night, morning. ${hasTown ? 'Your own town works exactly the same way.' : 'With your own numbers it works the same way, one real month at a time.'}</p>
  <div class="choices">${hasTown ? '' : '<button class="go" value="hall">Use my own money</button>'}<button class="${hasTown ? 'go' : 'alt'}" value="menu">Main menu</button><button class="alt" value="again">Practise again</button></div>`)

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

type Stars = Tally & { stars: number }
const starRow = (n: number) => `<span class="stars" role="img" aria-label="${n} of 3 stars">${'★'.repeat(n)}<i>${'★'.repeat(3 - n)}</i></span>`
/** The week ahead: one dot for each day of the streak, up to the biggest bonus. */
const week = (streak: number) => `<ol class="week" aria-label="Streak: ${days(streak)}">${Array.from({ length: 7 }, (_, i) => `<li class="${i < streak ? 'past' : ''}">+${(i + 1) * 20}</li>`).join('')}</ol>`

export const dailyIntro = (twist: (typeof TWISTS)[number], monsters: BillId[], p: Purse, day: string) => open<'fight' | 'menu'>('ask daily', `
  <small>Daily fight</small><h2>${twist.name}</h2>
  <p>${twist.what}</p>
  <p class="hint">Tonight: ${monsters.map((m) => MONSTERS[m].name).join(', ')}.</p>
  ${week(streakOn(p, day))}
  <p class="hint">${doneOn(p, day) ? `You won ${plain(p.daily!.paid)} laddoos today. Beat that score to win the difference.` : 'Finish it each day for a bigger streak bonus. Your real money is never touched.'}</p>
  <div class="choices"><button class="alt" value="menu">Back</button><button class="go" value="fight">Fight!</button></div>`)

export const dailyDone = (t: Stars, won: { gain: number; bonus: number; streak: number }, p: Purse) => open<'again' | 'shop' | 'menu'>('ask daily', `
  ${starRow(t.stars)}<h2>${t.beaten === ROUNDS ? 'Clean sweep!' : t.beaten ? `${t.beaten} of ${ROUNDS} knocked out` : 'They ate all the samosas'}</h2>
  <p>You scored <b>${plain(t.laddoos)}</b>, with ${t.best} hits in a row.</p>
  <p class="purse">${won.gain + won.bonus ? `<b>+${plain(won.gain + won.bonus)}</b> laddoos${won.bonus ? `, ${won.bonus} of them for your streak` : ''}` : 'No new laddoos: your earlier score today still stands'}</p>
  ${week(won.streak)}
  <p class="hint">Streak: ${days(won.streak)}. You now have ${plain(p.laddoos)} laddoos. A new fight arrives tomorrow.</p>
  <div class="choices"><button class="alt" value="again">Try again</button><button class="alt" value="shop">Laddoo shop</button><button class="go" value="menu">Main menu</button></div>`)

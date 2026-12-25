import { sound } from '../audio/sound'
import { buy, SHOP, use, type Item, type Purse } from '../engine/purse'
import { plain } from '../engine/format'
import { open } from './open'

const SHELVES: { kind: Item['kind']; name: string }[] = [
  { kind: 'weapon', name: 'Things to throw' }, { kind: 'sari', name: "SIP Aunty's wardrobe" }, { kind: 'decor', name: 'For the town' },
]

/** The laddoo shop. `changed` gets the purse after every purchase or change of clothes. */
export function shop(start: Purse, art: Record<string, string>, changed: (p: Purse) => void) {
  let p = start
  const card = (i: Item) => {
    const owned = p.owned.includes(i.id)
    const on = i.kind === 'decor' ? p.decor.includes(i.id) : p[i.kind] === i.id
    const short = i.price - p.laddoos
    const act = !owned ? (short > 0 ? `Need ${plain(short)} more` : `Buy for ${plain(i.price)}`) : i.kind === 'decor' ? (on ? 'Put away' : 'Put up') : on ? 'In use' : 'Use this'
    return `<li class="${on ? 'on' : ''}"><span class="pic"><img src="${art[i.id]}" alt=""></span><div><b>${i.name}</b><p>${i.what}</p>
      <button type="button" data-item="${i.id}" aria-label="${i.name}: ${act}" ${(!owned && short > 0) || (owned && on && i.kind !== 'decor') ? 'disabled' : ''}>${act}</button></div></li>`
  }
  const body = () => `<p class="purse"><b>${plain(p.laddoos)}</b> laddoos</p>${SHELVES.map((s) => `<h3>${s.name}</h3><ul class="shelf">${SHOP.filter((i) => i.kind === s.kind).map(card).join('')}</ul>`).join('')}`
  return open('shop', `<header><h2>Laddoo shop</h2><button class="shut" value="close" aria-label="Close the shop">×</button></header>
    <p class="hint">Win laddoos by fighting monsters. Everything here is for show: it never changes a fight or your money.</p>
    <div id="shelves" aria-live="polite">${body()}</div>
    <div class="foot"><button class="go" value="close">Done</button></div>`, {
    init: (d) => d.addEventListener('click', (e) => {
      const id = (e.target as HTMLElement).closest<HTMLElement>('[data-item]')?.dataset.item
      if (!id) return
      const bought = !p.owned.includes(id)
      const next = bought ? buy(p, id) : use(p, id)
      if (next === p) return
      p = next
      changed(p)
      if (bought) sound.play('badge')
      d.querySelector('#shelves')!.innerHTML = body()
      const again = d.querySelector<HTMLButtonElement>(`[data-item="${id}"]`)!
      ;(again.disabled ? d.querySelector<HTMLElement>('.foot .go')! : again).focus({ preventScroll: true })
    }),
  })
}

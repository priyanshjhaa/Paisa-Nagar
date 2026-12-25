import type { Post } from '../game/crowd'
import type { BillId } from '../engine/types'

/** What each building stands for. The town, its info cards and the guide all read from here. */
export const PLACES: Record<Post, { name: string; plain: string; what: string }> = {
  chowk: { name: 'The Chowk', plain: 'Bank balance', what: 'Money you can spend today. Bills are paid from here first. Cash that just sits here slowly buys less as prices rise.' },
  wall: { name: 'The Wall', plain: 'Emergency fund', what: 'Money set aside for bad months. When the Chowk runs out, bills break into the Wall before they reach your credit card.' },
  sip: { name: 'SIP Niwas', plain: 'Mutual funds', what: 'Money you invest bit by bit. It can grow over the years, and it can dip in any month.' },
  stocks: { name: 'Bull Towers', plain: 'Stocks', what: 'Shares you picked yourself. They can jump or fall a lot in a single month.' },
  epf: { name: 'EPF Bhavan', plain: 'Retirement', what: 'EPF, PPF and NPS. EPF is cut from your salary before it reaches you, and it is meant to stay put until you retire.' },
  vault: { name: "Dadi's Tijori", plain: 'Gold and FDs', what: 'Gold, fixed deposits and anything else you own. Slow, steady and guarded by Dadi.' },
  cannon: { name: 'The Cannon', plain: 'Extra loan payment', what: 'Extra money fired at your loan, on top of the EMI. A smaller loan means less interest next month.' },
}

export const MONSTERS: Record<BillId, { name: string; what: string; trick: string }> = {
  rent: { name: 'Rent Rakshas', what: 'Your rent or home costs. Always first in line.', trick: 'It slams the door. Wait for it to open, or use a power.' },
  groceries: { name: 'Angry Onion', what: 'Groceries. Gets angrier when prices rise.', trick: 'It makes your eyes water. Keep hitting to clear them.' },
  delivery: { name: 'Delivery Swarm', what: 'Eating out and ordering in. Small bites, many mouths.', trick: 'It splits into five riders. Tap each one.' },
  power: { name: 'Bijli Bhoot', what: 'Electricity, phone and internet.', trick: 'It cuts the lights. Tap to shine a torch, and look for the eyes.' },
  other: { name: 'Shopping Bag', what: 'Everything else you spend on.', trick: 'It throws sales at you. Say no thanks: buying makes it stronger.' },
  wedding: { name: "Cousin's Baraat", what: 'A surprise nobody planned for. This is what the Wall is for.', trick: 'It showers cash envelopes. Tap them for extra laddoos.' },
  emi: { name: 'EMI-zilla', what: 'Your loan. Comes every month and leaves for good only when the loan is paid off.', trick: 'It charges interest. Stop hitting and it heals.' },
}

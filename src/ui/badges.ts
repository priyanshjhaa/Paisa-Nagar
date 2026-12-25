import { badges, LEVELS, type Badge, type BadgeId } from '../engine/badges'
import type { Save } from '../engine/books'
import { open } from './open'

/** One 11 by 11 picture per badge. */
const ART: Record<BadgeId, string[]> = {
  mayor: ['...........', '.#...#...#.', '.#..###..#.', '.##.###.##.', '.#########.', '.#########.', '.#########.', '...........', '.#########.', '.#########.', '...........'],
  sip: ['.....#.....', '....###....', '...#####...', '..#######..', '.#########.', '..#######..', '..#.###.#..', '..#.###.#..', '..###.###..', '..###.###..', '...........'],
  wall: ['...........', '.##.##.##..', '.##.##.##..', '.#########.', '...........', '.####.####.', '.####.####.', '...........', '.##.###.##.', '.##.###.##.', '...........'],
  card: ['.#.......#.', '.##.....##.', '.#########.', '.#..###..#.', '.#########.', '.#########.', '..#.....#..', '..##...##..', '..#.....#..', '...........', '...........'],
  saver: ['...##.##...', '....###....', '.....#.....', '....###....', '...#####...', '..###.###..', '.###...###.', '.####.####.', '.###...###.', '..#######..', '...........'],
  loan: ['........#..', '.......#.#.', '......#....', '....###....', '..#######..', '.#..######.', '.#.#######.', '.#########.', '.#########.', '..#######..', '....###....'],
  books: ['...........', '.####.####.', '.#..#.#..#.', '.####.####.', '.#..#.#..#.', '.####.####.', '.#..#.#..#.', '.####.####.', '....###....', '...........', '...........'],
}
const METAL = [['#d9d2e0', '#bdb3c8', '#8b8099'], ['#e39a5c', '#a85a24', '#4a2208'], ['#e3e8f2', '#9aa3ba', '#363c55'], ['#ffd23f', '#c98a08', '#5a3403']]

export function medal(b: Badge) {
  const [face, rim, ink] = METAL[b.level]
  const dots = ART[b.id].flatMap((row, y) => [...row].map((c, x) => (c === '#' ? `M${x + 4} ${y + 4}h1v1h-1z` : ''))).join('')
  const disc = (n: number, color: string) => `<path fill="${color}" d="M${5 + n} ${n}H${14 - n}V${1 + n}H${16 - n}V${3 + n}H${18 - n}V${5 + n}H${19 - n}V${14 - n}H${18 - n}V${16 - n}H${16 - n}V${18 - n}H${14 - n}V${19 - n}H${5 + n}V${18 - n}H${3 + n}V${16 - n}H${1 + n}V${14 - n}H${n}V${5 + n}H${1 + n}V${3 + n}H${3 + n}V${1 + n}H${5 + n}z"/>`
  return `<svg class="medal" viewBox="0 0 19 19" shape-rendering="crispEdges" aria-hidden="true">${disc(0, rim)}${disc(1, face)}<path fill="${ink}" d="${dots}"/></svg>`
}

export const cabinet = (s: Save) => {
  // No loan and no cannon fired: that badge would only be a reminder of something you cannot do.
  const all = badges(s.history).filter((b) => b.id !== 'loan' || b.level > 0 || s.loans.length > 0)
  return open('cabinet', `
    <h2>Badges</h2>
    <p>For habits, not luck. A good month on the market earns nothing here.</p>
    <ul>${all.map((b) => `<li>${medal(b)}<div><b>${b.name}</b><span>${LEVELS[b.level]}${b.level === 3 ? '' : `. Next: ${b.goal}`}</span><span class="hint">${b.progress}</span></div></li>`).join('')}</ul>
    <div class="foot"><button class="go" value="close">Close</button></div>`)
}

/** The timing behind the monsters' tricks, apart from any drawing. Seconds everywhere. */

/** Rent shuts the door for the last part of every cycle, but always starts with it open. */
export const DOOR = { cycle: 3, shut: 1.2 }
export const doorShut = (t: number) => t % DOOR.cycle > DOOR.cycle - DOOR.shut

/** Riders in the swarm. Each takes the same number of hits, so the total is rounded up. */
export const RIDERS = 5
export const riderHealth = (full: number) => Math.max(1, Math.ceil(full / RIDERS))

/** EMI-zilla adds interest once you stop paying attention: a point after a pause, then more and more often. */
export const GRACE = 1.3
const points = (idle: number) => (idle <= GRACE ? 0 : 1 + Math.floor((idle - GRACE) / 0.6))
/** Points added as the pause grows from one moment to the next. */
export const interest = (before: number, now: number) => points(now) - points(before)

/** Onion tears dry slowly on their own and quickly with every hit. */
export const dry = (tears: number, dt: number, hits: number) => Math.max(0, tears - dt / 4.5 - hits * 0.2)

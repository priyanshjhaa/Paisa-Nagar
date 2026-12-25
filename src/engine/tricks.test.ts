import { expect, test } from 'vitest'
import { HEALTH } from './brawl'
import { TWISTS } from './daily'
import { DOOR, doorShut, dry, interest, RIDERS, riderHealth } from './tricks'

test('the door starts open and is open more often than not', () => {
  expect(doorShut(0)).toBe(false)
  const shut = Array.from({ length: 3000 }, (_, i) => doorShut(i / 100)).filter(Boolean).length
  expect(shut / 3000).toBeCloseTo(DOOR.shut / DOOR.cycle, 1)
  expect(shut).toBeLessThan(1500)
})
test('riders share the health and nobody has none', () => {
  for (const { mods } of TWISTS) {
    const each = riderHealth(Math.round(HEALTH.delivery * mods.health))
    expect(each).toBeGreaterThanOrEqual(1)
    expect(each * RIDERS).toBeGreaterThanOrEqual(HEALTH.delivery * mods.health - 0.5)
  }
})
test('interest needs a pause and does not depend on the frame rate', () => {
  const after = (secs: number, fps: number) => { let n = 0; for (let i = 1; i <= secs * fps; i++) n += interest((i - 1) / fps, i / fps); return n }
  expect(after(1.2, 60)).toBe(0)
  expect(after(3, 60)).toBe(3)
  expect(after(3, 20)).toBe(3)
})
test('tears always dry, faster with hits', () => {
  expect(dry(1, 5, 0)).toBe(0)
  expect(dry(1, 0.5, 2)).toBeLessThan(dry(1, 0.5, 0))
})

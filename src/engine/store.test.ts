import { expect, it } from 'vitest'
import type { Closed, Save } from './books'
import { backupDue } from './store'

const save = (months: number) => ({ history: Array(months).fill({} as Closed) }) as Save
const now = new Date('2026-12-25T10:00')

it('asks for a backup only when there is something to lose', () => {
  expect(backupDue(save(0), null, now)).toBe(false)
  expect(backupDue(save(1), null, now)).toBe(true)
})
it('asks again after 30 days', () => {
  expect(backupDue(save(3), '2026-12-01', now)).toBe(false)
  expect(backupDue(save(3), '2026-11-20', now)).toBe(true)
  expect(backupDue(save(3), 'nonsense', now)).toBe(true)
})

import { expect, test } from 'vitest'
import { isLocal } from './local'

test('only this computer and home networks may stay on http', () => {
  for (const h of ['localhost', '127.0.0.1', '[::1]', '192.168.1.5', '10.0.0.2', '172.20.0.1', 'my-mac.local']) expect(isLocal(h), h).toBe(true)
  for (const h of ['paisa-nagar.priyanshjhaa17.workers.dev', '172.32.0.1', 'localhost.example.com', '10.0.0.2.example.com']) expect(isLocal(h), h).toBe(false)
})

type Task = { t: number; dur: number; fn: (k: number) => void; done: () => void }

/** Every animation runs off this clock, so the speed button affects all of them. */
export class Clock {
  speed = 1
  private tasks: Task[] = []

  update(dt: number) {
    const now = this.tasks
    this.tasks = []
    const keep: Task[] = []
    for (const k of now) {
      k.t += dt
      const p = k.dur <= 0 ? 1 : Math.min(1, k.t / k.dur)
      k.fn(p)
      if (p >= 1) k.done()
      else keep.push(k)
    }
    this.tasks = keep.concat(this.tasks)
  }
  tween(dur: number, fn: (k: number) => void) {
    return new Promise<void>((done) => this.tasks.push({ t: 0, dur, fn, done }))
  }
  wait(dur: number) {
    return this.tween(dur, () => {})
  }
}
export const ease = (k: number) => (k < 0.5 ? 2 * k * k : 1 - (2 - 2 * k) ** 2 / 2)
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k

export const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)

interface Hooks {
  /** Runs once the dialog is on screen. */
  init?: (d: HTMLDialogElement) => void
  /** Runs before closing. Return false to keep the dialog open. */
  before?: (value: string, d: HTMLDialogElement) => boolean | void
}

/**
 * An open dialog swallows every click outside it, but the sound and guide buttons in the corner stay in
 * plain sight. This finds the one under a click that landed beside the dialog.
 */
const corner = (e: MouseEvent, d: HTMLDialogElement) => {
  const inside = (el: Element) => {
    const r = el.getBoundingClientRect()
    return e.clientX >= r.left && e.clientX < r.right && e.clientY >= r.top && e.clientY < r.bottom
  }
  if (e.target !== d || inside(d)) return
  return [...document.querySelectorAll<HTMLButtonElement>('.speaker')].find(inside)
}

/** Shows a dialog and resolves with the value of the button that closed it. */
export function open<T extends string>(cls: string, html: string, hooks: Hooks = {}) {
  const d = document.createElement('dialog')
  d.className = cls
  d.innerHTML = html
  d.addEventListener('cancel', (e) => e.preventDefault())
  document.body.append(d)
  d.showModal()
  d.scrollTop = 0 // focusing the button would otherwise skip the headline
  hooks.init?.(d)
  d.addEventListener('mousemove', (e) => { d.style.cursor = corner(e, d) ? 'pointer' : '' })
  return new Promise<T>((done) => {
    d.addEventListener('click', (e) => {
      const beside = corner(e, d)
      if (beside) {
        // With the guide open its button closes it; the menu has a guide of its own, with the practice month.
        const own = beside.id === 'guide' && d.querySelector<HTMLButtonElement>(cls === 'guide' ? '[value=close]' : '[value=guide]')
        ;(own || beside).click()
        return
      }
      const b = (e.target as HTMLElement).closest<HTMLButtonElement>('button[value]')
      if (!b || hooks.before?.(b.value, d) === false) return
      d.close()
      d.remove()
      done(b.value as T)
    })
  })
}

export const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)

interface Hooks {
  /** Runs once the dialog is on screen. */
  init?: (d: HTMLDialogElement) => void
  /** Runs before closing. Return false to keep the dialog open. */
  before?: (value: string, d: HTMLDialogElement) => boolean | void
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
  return new Promise<T>((done) => {
    d.addEventListener('click', (e) => {
      const b = (e.target as HTMLElement).closest<HTMLButtonElement>('button[value]')
      if (!b || hooks.before?.(b.value, d) === false) return
      d.close()
      d.remove()
      done(b.value as T)
    })
  })
}

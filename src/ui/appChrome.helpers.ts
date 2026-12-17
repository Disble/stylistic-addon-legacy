import type { AppContext } from './app.types'
import { el, button } from './dom'
import { closeReview } from './appActions'

/** The dialog that asks whether to close the review, with its backdrop. */
export function appendDialog(ctx: AppContext, app: HTMLElement): void {
  const dismiss = function (): void {
    ctx.s.dialog = false
    ctx.render()
  }
  const backdrop = el('div', 'backdrop')
  backdrop.addEventListener('click', dismiss)
  app.appendChild(backdrop)
  const box = el('div', 'dialog')
  box.setAttribute('role', 'dialog')
  box.setAttribute('aria-modal', 'true')
  box.setAttribute('aria-labelledby', 'dialog-title')
  const title = el('h2', 'dialog-title', '¿Cerrar la revisión?')
  title.id = 'dialog-title'
  box.appendChild(title)
  box.appendChild(el('p', 'dialog-text', 'Se borra el historial de tarjetas de este documento y el panel vuelve a empezar.'))
  box.appendChild(el('p', 'dialog-text', 'Tu texto, los cambios marcados y los comentarios de Word no se tocan.'))
  const actions = el('div', 'dialog-actions')
  actions.appendChild(button({ label: 'Cancelar', onClick: dismiss }))
  actions.appendChild(button({ label: 'Cerrar revisión', className: 'btn-primary', onClick: function () { closeReview(ctx) } }))
  box.appendChild(actions)
  app.appendChild(box)
  const first = box.querySelector('button') as HTMLElement | null
  if (first) first.focus()
}
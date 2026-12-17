import type { AppContext } from './app.types'
import { createButton } from './kit/button'
import { createBackdrop, createDialog } from './kit/dialog'
import { closeReview } from './appActions'

/** The dialog that asks whether to close the review, with its backdrop. */
export function appendDialog(ctx: AppContext, app: HTMLElement): void {
  const dismiss = function (): void {
    ctx.s.dialog = false
    ctx.render()
  }
  app.appendChild(createBackdrop({ onClick: dismiss }))
  const box = createDialog({
    title: '¿Cerrar la revisión?',
    paragraphs: ['Se borra el historial de tarjetas de este documento y el panel vuelve a empezar.', 'Tu texto, los cambios marcados y los comentarios de Word no se tocan.'],
    actions: [
      createButton({ label: 'Cancelar', onClick: dismiss }),
      createButton({ label: 'Cerrar revisión', variant: 'primary', onClick: function () { closeReview(ctx) } })
    ]
  })
  app.appendChild(box)
  const first = box.querySelector('button') as HTMLElement | null
  if (first) first.focus()
}
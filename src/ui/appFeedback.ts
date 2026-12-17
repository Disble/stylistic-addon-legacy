import { STATUS_MS, STRIP_FOLD_MS, STRIP_VISIBLE_MS, TOAST_MS } from './app.constants'
import type { AppContext, ToastMessage } from './app.types'

/** Shows a message in the status bar for a few seconds. */
export function showStatus(ctx: AppContext, text: string, type: 'success' | 'error'): void {
  const s = ctx.s
  s.status = { text: text, type: type }
  if (s.statusTimer !== undefined) clearTimeout(s.statusTimer)
  s.statusTimer = window.setTimeout(function () {
    s.status = undefined
    ctx.render()
  }, STATUS_MS)
}

/** Shows a toast, with an optional action, for a few seconds. */
export function showToast(ctx: AppContext, text: string, action?: ToastMessage['action']): void {
  const s = ctx.s
  s.toast = { id: ++s.toastCounter, text: text, action: action }
  if (s.toastTimer !== undefined) clearTimeout(s.toastTimer)
  s.toastTimer = window.setTimeout(function () {
    s.toast = undefined
    ctx.render()
  }, TOAST_MS)
  ctx.render()
}

/** Shows the summary strip, then folds it away. */
export function showStrip(ctx: AppContext, markedCount: number, profile: string | undefined): void {
  const s = ctx.s
  s.strip = { id: ++s.stripCounter, markedCount: markedCount, profile: profile, folding: false }
  if (s.stripTimer !== undefined) clearTimeout(s.stripTimer)
  s.stripTimer = window.setTimeout(function () {
    if (s.strip) s.strip.folding = true
    ctx.render()
    s.stripTimer = window.setTimeout(function () {
      s.strip = undefined
      ctx.render()
    }, STRIP_FOLD_MS)
  }, STRIP_VISIBLE_MS)
}

/** Reports an error from a flow call in the status bar. */
export function fail(ctx: AppContext, error: unknown): void {
  showStatus(ctx, (error ? (error as Error).message : '') || 'Error desconocido', 'error')
  ctx.render()
}

import type { AppState, AppContext } from './app.types'
import { el, button } from './dom'
import { isReviewFinished } from '../domain/results'
import { icon } from './icons'
import { openSettings } from './appSettings'
import { appendDialog } from './appChrome.helpers'

/** The status bar under the screen it belongs to, or nothing when there is no message. */
export function statusBarNode(s: AppState): HTMLElement | undefined {
  if (!s.status) return undefined
  const bar = el('div', 'statusbar statusbar-' + s.status.type, s.status.text)
  bar.setAttribute('role', s.status.type === 'error' ? 'alert' : 'status')
  return bar
}

/** The toast, with its action when it has one. */
export function toastNode(s: AppState): HTMLElement | undefined {
  if (!s.toast) return undefined
  const node = el('div', 'toast')
  node.setAttribute('role', 'status')
  node.appendChild(el('span', undefined, s.toast.text))
  const action = s.toast.action
  if (action) node.appendChild(button({ label: action.label, className: 'btn-small', onClick: action.run }))
  return node
}

/** The footer of the main screen: the review's state on the left, the settings button on the right. */
export function footer(ctx: AppContext): HTMLElement | undefined {
  const s = ctx.s
  if (s.restoring || s.view !== 'main') return undefined
  const bar = el('div', 'footer')
  const left = el('div', 'footer-left')
  if (s.current.phase === 'done' && isReviewFinished(s.current.items, s.resolving)) {
    left.appendChild(el('span', 'footer-finished', 'Revisión terminada'))
    left.appendChild(button({ label: 'Cerrar revisión', className: 'btn-small', onClick: function () { s.dialog = true; ctx.render() } }))
  }
  bar.appendChild(left)
  const gear = button({ ariaLabel: 'Settings', className: 'btn-subtle btn-icon', icon: icon('settings', 20), onClick: function () { openSettings(ctx) } })
  gear.setAttribute('title', 'Settings')
  bar.appendChild(gear)
  return bar
}

/** The toast and the dialog over the screen; returns the toast node so a later patch can replace it. */
export function overlays(ctx: AppContext, app: HTMLElement): HTMLElement | undefined {
  const note = toastNode(ctx.s)
  if (note) app.appendChild(note)
  if (ctx.s.dialog) appendDialog(ctx, app)
  return note
}
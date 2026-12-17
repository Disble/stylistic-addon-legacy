import { el } from './dom'
import { createButton } from './button'
import type { NoticeOptions } from './notice.types'

/** The status bar and the toast: one message, with a button in the toast when it has an action. */
export function createNotice(options: NoticeOptions): HTMLDivElement {
  const bar = options.kind === 'bar'
  const node = el('div', bar ? 'statusbar' + (options.tone ? ' statusbar-' + options.tone : '') : 'toast') as HTMLDivElement
  if (options.role) node.setAttribute('role', options.role)
  if (bar) {
    node.textContent = options.text
    return node
  }
  node.appendChild(el('span', undefined, options.text))
  if (options.action) node.appendChild(createButton({ label: options.action.label, size: 'small', onClick: options.action.run }))
  return node
}

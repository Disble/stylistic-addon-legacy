import { el } from './dom'
import type { BackdropOptions, DialogOptions } from './dialog.types'

/** The dimmed layer behind a dialog; a click on it dismisses the dialog. */
export function createBackdrop(options: BackdropOptions): HTMLDivElement {
  const node = el('div', 'backdrop') as HTMLDivElement
  node.addEventListener('click', options.onClick)
  return node
}

/** A modal dialog: a title, its paragraphs and its buttons. */
export function createDialog(options: DialogOptions): HTMLDivElement {
  const box = el('div', 'dialog') as HTMLDivElement
  box.setAttribute('role', 'dialog')
  box.setAttribute('aria-modal', 'true')
  box.setAttribute('aria-labelledby', 'dialog-title')
  const title = el('h2', 'dialog-title', options.title)
  title.id = 'dialog-title'
  box.appendChild(title)
  for (let i = 0; i < options.paragraphs.length; i++) box.appendChild(el('p', 'dialog-text', options.paragraphs[i]))
  const actions = el('div', 'dialog-actions')
  for (let i = 0; i < options.actions.length; i++) actions.appendChild(options.actions[i] as HTMLElement)
  box.appendChild(actions)
  return box
}

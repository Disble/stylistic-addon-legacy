import { el } from './dom'
import type { TextAreaOptions } from './textarea.types'

/** A native text area that reports its text on every input. */
export function createTextArea(options: TextAreaOptions): HTMLTextAreaElement {
  const node = el('textarea', options.compact ? 'textarea-compact' : 'textarea') as HTMLTextAreaElement
  if (options.id) node.id = options.id
  node.setAttribute('aria-label', options.ariaLabel)
  node.setAttribute('placeholder', options.placeholder)
  node.setAttribute('rows', String(options.rows))
  if (options.maxLength !== undefined) node.setAttribute('maxlength', String(options.maxLength))
  node.value = options.value
  node.addEventListener('input', function () { options.onInput(node.value) })
  return node
}

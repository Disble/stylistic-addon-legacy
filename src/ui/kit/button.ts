import { el } from './dom'
import type { ButtonOptions } from './button.types'
import { buttonClass } from './button.helpers'

/** A native button. A click does not reach the elements around it, so a button inside a clickable area is safe. */
export function createButton(options: ButtonOptions): HTMLButtonElement {
  const node = el('button', buttonClass(options)) as HTMLButtonElement
  node.setAttribute('type', 'button')
  if (options.ariaLabel) node.setAttribute('aria-label', options.ariaLabel)
  if (options.icon) node.appendChild(options.icon)
  if (options.label !== undefined) node.appendChild(el('span', 'btn-label', options.label))
  if (options.disabled) node.disabled = true
  node.addEventListener('click', function (event) {
    event.stopPropagation()
    options.onClick()
  })
  return node
}

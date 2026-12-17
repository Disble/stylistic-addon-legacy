import { el } from './dom'
import type { ChipOptions } from './chip.types'

/** A pill-shaped toggle that shows a label and a count. */
export function createChip(options: ChipOptions): HTMLButtonElement {
  const node = el('button', 'chip' + (options.active ? ' chip-active' : '')) as HTMLButtonElement
  node.setAttribute('type', 'button')
  node.setAttribute('aria-label', options.ariaLabel)
  node.setAttribute('aria-pressed', options.active ? 'true' : 'false')
  node.appendChild(el('span', 'chip-label', options.label))
  node.appendChild(el('span', 'chip-count', String(options.count)))
  node.addEventListener('click', function (event) {
    event.stopPropagation()
    options.onClick()
  })
  return node
}

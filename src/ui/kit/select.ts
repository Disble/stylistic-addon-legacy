import { el } from './dom'
import type { SelectOptions } from './select.types'

/** A native select with the choice matching `value` selected. */
export function createSelect(options: SelectOptions): HTMLSelectElement {
  const node = el('select', 'select') as HTMLSelectElement
  if (options.id) node.id = options.id
  node.setAttribute('aria-label', options.ariaLabel)
  for (let i = 0; i < options.choices.length; i++) {
    const choice = options.choices[i] as (typeof options.choices)[number]
    const option = el('option', undefined, choice.label) as HTMLOptionElement
    option.value = choice.value
    option.selected = choice.value === options.value
    node.appendChild(option)
  }
  node.addEventListener('change', function () { options.onChange(node.value) })
  return node
}

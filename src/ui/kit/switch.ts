import { el } from './dom'
import type { SwitchOptions } from './switch.types'
import { SWITCH_COUNTER } from './switch.constants'

/** A labelled on/off switch: a checkbox drawn as a track and a thumb. Both labels toggle it. */
export function createSwitch(options: SwitchOptions): HTMLDivElement {
  const id = 'switch-' + ++SWITCH_COUNTER.value
  const row = el('div', 'switch-row') as HTMLDivElement
  const input = el('input', 'switch-input') as HTMLInputElement
  input.type = 'checkbox'
  input.id = id
  input.checked = options.checked
  input.addEventListener('change', function () { options.onChange(input.checked) })
  row.appendChild(input)
  const track = el('label', 'switch-track') as HTMLLabelElement
  track.setAttribute('for', id)
  track.setAttribute('aria-hidden', 'true')
  row.appendChild(track)
  const text = el('label', 'switch-label', options.label) as HTMLLabelElement
  text.setAttribute('for', id)
  row.appendChild(text)
  return row
}

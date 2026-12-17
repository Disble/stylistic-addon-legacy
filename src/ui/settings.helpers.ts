import { el } from './dom'
import { SWITCH_COUNTER } from './settings.constants'

/** A labelled on/off switch. */
export function switchRow(label: string, hint: string, checked: boolean, onChange: (on: boolean) => void): HTMLElement {
  const id = 'switch-' + ++SWITCH_COUNTER.value
  const field = el('div', 'field')
  const row = el('div', 'switch-row')
  const input = el('input', 'switch-input') as HTMLInputElement
  input.type = 'checkbox'
  input.id = id
  input.checked = checked
  input.addEventListener('change', function () { onChange(input.checked) })
  row.appendChild(input)
  const track = el('label', 'switch-track') as HTMLLabelElement
  track.setAttribute('for', id)
  track.setAttribute('aria-hidden', 'true')
  row.appendChild(track)
  const text = el('label', 'switch-label', label) as HTMLLabelElement
  text.setAttribute('for', id)
  row.appendChild(text)
  field.appendChild(row)
  field.appendChild(el('p', 'field-hint', hint))
  return field
}
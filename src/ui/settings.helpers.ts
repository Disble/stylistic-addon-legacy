import { el } from './kit/dom'
import { createSwitch } from './kit/switch'

/** A settings field holding one switch, with the hint that explains it under it. */
export function switchField(label: string, hint: string, checked: boolean, onChange: (on: boolean) => void): HTMLElement {
  const field = el('div', 'field')
  field.appendChild(createSwitch({ label: label, checked: checked, onChange: onChange }))
  field.appendChild(el('p', 'field-hint', hint))
  return field
}

/** A settings field that starts with the label of the control that follows; `title` makes the label a heading. */
export function fieldWithLabel(text: string, controlId: string, title: boolean): HTMLElement {
  const field = el('div', 'field')
  const label = el('label', title ? 'field-label field-title' : 'field-label', text) as HTMLLabelElement
  label.setAttribute('for', controlId)
  field.appendChild(label)
  return field
}

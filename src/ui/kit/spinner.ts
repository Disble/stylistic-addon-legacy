import { el } from './dom'
import type { SpinnerOptions } from './spinner.types'

/** A CSS-only spinner: a rotating border, animated in spinner.css. */
export function createSpinner(options: SpinnerOptions = {}): HTMLSpanElement {
  return el('span', options.size === 'small' ? 'spinner spinner-small' : 'spinner') as HTMLSpanElement
}

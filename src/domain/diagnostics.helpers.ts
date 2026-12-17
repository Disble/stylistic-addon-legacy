import { APPLY_FAILURE_UNKNOWN_LABEL } from './diagnostics.constants'

/** A value cut to the report's label length. */
export function label(value: string, maxLength: number): string {
  const trimmed = (value || '').replace(/^\s+|\s+$/g, '')
  return trimmed === '' ? APPLY_FAILURE_UNKNOWN_LABEL : trimmed.slice(0, maxLength)
}
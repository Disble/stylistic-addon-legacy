import type { Suggestion } from './suggestion.types'
import { AMBIGUOUS_MESSAGE } from './address.constants'
import { REASON_TEXT, UNKNOWN_APPLY_MESSAGE } from './failure.constants'
import type { FailureCause } from './failure.types'

/** The bold line of a failed card: not found, or could not be applied. */
export function failureHeadline(suggestion: Pick<Suggestion, 'anchor'>, reason: string | undefined): string {
  return (reason === 'not-found' ? 'No encontrado: "' : 'No se pudo aplicar: "') + suggestion.anchor + '"'
}

/** The grey line under it: nothing for not-found, the fixed text of the reason, else the adapter's own message. */
export function failureDetail(reason: string | undefined, message: string | undefined): string | undefined {
  if (reason === 'not-found') return undefined
  const fixed = reason !== undefined ? REASON_TEXT[reason] : undefined
  return fixed !== undefined ? fixed : message || undefined
}

/** Maps what `apply` rejected with onto a reason and message; the names are the ones word.ts and lib/ throw. */
export function describeApplyError(error: unknown): { reason: FailureCause; message: string } {
  const name = error ? (error as Error).name : ''
  const message = (error ? (error as Error).message : '') || UNKNOWN_APPLY_MESSAGE
  if (name === 'TargetNotFound') return { reason: 'not-found', message: message }
  if (name === 'AmbiguousTarget') return { reason: 'ambiguous', message: AMBIGUOUS_MESSAGE }
  return { reason: 'command-error', message: message }
}
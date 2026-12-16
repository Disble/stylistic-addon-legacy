import type { Suggestion } from './suggestion'
import { AMBIGUOUS_MESSAGE, CONFLICT_MESSAGE, UNSUPPORTED_PARAGRAPH_EDIT_MESSAGE } from './address'

export const PARAGRAPH_CHANGED_MESSAGE = 'El párrafo cambió. Vuelve a analizarlo.'
export const UNKNOWN_APPLY_MESSAGE = 'Error desconocido al aplicar sugerencia'

/** Why a suggestion did not reach the document: the addressing reasons, plus the ones found while applying. */
export type FailureCause = 'not-found' | 'ambiguous' | 'conflict' | 'unsupported-paragraph-edit' | 'paragraph-changed' | 'command-error'

/** The fixed detail line of the main add-in's failed card, per reason (ResultSuggestionCard.constants). */
const REASON_TEXT: { [reason: string]: string } = {
  'paragraph-changed': PARAGRAPH_CHANGED_MESSAGE,
  conflict: CONFLICT_MESSAGE,
  ambiguous: AMBIGUOUS_MESSAGE,
  'unsupported-paragraph-edit': UNSUPPORTED_PARAGRAPH_EDIT_MESSAGE
}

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

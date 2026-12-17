import { CONFLICT_MESSAGE, AMBIGUOUS_MESSAGE, UNSUPPORTED_PARAGRAPH_EDIT_MESSAGE } from './address.constants'

/** Said when the paragraph changed between the analysis and the marking. */
export const PARAGRAPH_CHANGED_MESSAGE = 'El párrafo cambió. Vuelve a analizarlo.'

/** Said when applying failed without a message. */
export const UNKNOWN_APPLY_MESSAGE = 'Error desconocido al aplicar sugerencia'

/** The fixed detail line of the main add-in's failed card, per reason (ResultSuggestionCard.constants). */
export const REASON_TEXT: { [reason: string]: string } = {
  'paragraph-changed': PARAGRAPH_CHANGED_MESSAGE,
  conflict: CONFLICT_MESSAGE,
  ambiguous: AMBIGUOUS_MESSAGE,
  'unsupported-paragraph-edit': UNSUPPORTED_PARAGRAPH_EDIT_MESSAGE
}
import type { AnalysisText } from './analysisText.types'
import type { Suggestion } from './suggestion.types'
import type { AddressingResult, Placement, Failure, Span } from './address.types'
import { findAnchorSpan, failureOf, paragraphIndexOf, conflictsWith, placementOf } from './address.helpers'
import { UNSUPPORTED_PARAGRAPH_EDIT_MESSAGE, CONFLICT_MESSAGE } from './address.constants'

/**
 * Places each suggestion at one exact span of one paragraph's own text, or refuses it. Suggestions
 * are judged in the order received; a conflict is decided only against suggestions already placed.
 */
export function addressSuggestions(analysis: AnalysisText, suggestions: Suggestion[]): AddressingResult {
  const placed: Placement[] = []
  const failures: Failure[] = []
  const taken: Span[] = []

  for (let i = 0; i < suggestions.length; i++) {
    const suggestion = suggestions[i] as Suggestion
    const found = findAnchorSpan(suggestion, analysis.text)
    if ('reason' in found) {
      failures.push(failureOf(suggestion, found))
      continue
    }
    const paragraph = paragraphIndexOf(analysis, found)
    if (paragraph < 0) {
      failures.push({ suggestionId: suggestion.id, reason: 'unsupported-paragraph-edit', message: UNSUPPORTED_PARAGRAPH_EDIT_MESSAGE })
      continue
    }
    if (conflictsWith(taken, found)) {
      failures.push({ suggestionId: suggestion.id, reason: 'conflict', message: CONFLICT_MESSAGE })
      continue
    }
    taken.push(found)
    placed.push(placementOf(analysis, suggestion, found, paragraph))
  }

  return { placed: placed, failures: failures }
}
import type { Suggestion } from './suggestion.types'
import type { Subtype } from './subtype.types'
import { startsWith, endsWith } from './subtype.helpers'

/**
 * How a suggestion is applied. The backend encodes typography as markdown in `suggestedText`
 * (`**anchor**`, `*anchor*`), honoured only when the inner text equals the anchor; anything else
 * is a literal replacement, and an empty one deletes.
 */
export function resolveSubtype(suggestion: Suggestion): Subtype {
  if (suggestion.type === 'comment-only') {
    return { kind: 'comment' }
  }
  const text = suggestion.suggestedText === undefined ? '' : suggestion.suggestedText
  if (text.length > 0) {
    if (startsWith(text, '**') && endsWith(text, '**') && text.length > 4) {
      if (text.slice(2, -2) === suggestion.anchor) {
        return { kind: 'bold' }
      }
    } else if (
      startsWith(text, '*') && endsWith(text, '*') && !startsWith(text, '**') && !endsWith(text, '**') && text.length > 2
    ) {
      if (text.slice(1, -1) === suggestion.anchor) {
        return { kind: 'italic' }
      }
    }
  }
  return { kind: 'replace', text: text }
}
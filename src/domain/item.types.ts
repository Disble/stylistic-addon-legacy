import type { Suggestion } from './suggestion.types'
import type { Target } from './target.types'

/** Where one suggestion stands in the review. */
type ItemStatus = 'pending' | 'marked' | 'failed' | 'accepted' | 'rejected' | 'closed'

/** One card of the review: a suggestion, where it went in the document and how it ended. */
export interface Item {
  suggestion: Suggestion
  status: ItemStatus
  /** Why it failed: an addressing reason, `paragraph-changed`, or what `apply` rejected with (see domain/failure). */
  reason?: string
  /** The failure's own message, shown when the reason has no fixed text. */
  message?: string
  /** Whether a not-found was a missing context or a missing anchor. */
  stage?: 'context' | 'anchor'
  target?: Target
  tag: string
}

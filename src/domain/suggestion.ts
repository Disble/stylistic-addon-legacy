/** Supported editorial severity levels. */
export type SuggestionSeverity = 'high' | 'medium' | 'low'

/** How a suggestion is materialized in Word. */
export type SuggestionType = 'track-change' | 'comment-only'

/** A single editorial suggestion received from the analysis backend. */
export interface Suggestion {
  /** Unique identifier issued by the analysis backend. */
  id: string
  /** Paragraph-level context used to locate the suggestion in the document. */
  context: string
  /** Exact substring within `context` targeted by the suggestion. */
  anchor: string
  /**
   * Replacement text for a track-change; empty string deletes; `*anchor*` / `**anchor**` mean italic / bold.
   * Never present on a comment-only suggestion.
   */
  suggestedText?: string
  /** Human-readable reason for the suggestion. */
  justification: string
  /** Editorial category label. */
  category: string
  severity: SuggestionSeverity
  type: SuggestionType
}

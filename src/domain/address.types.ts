/** Where a suggestion applies: a span of one paragraph's own text. */
export interface Placement {
  suggestionId: string
  /** Zero-based index of the document paragraph. */
  paragraph: number
  /** Offset of the target inside the paragraph's own text. */
  offset: number
  /** What the document holds there (the document's slice, not the anchor). */
  targetText: string
  /** How many matches of `targetText` start before `offset` in the paragraph, counted without overlap from its start. */
  occurrence: number
  /** How many matches of `targetText` the whole paragraph holds, counted the same way. */
  occurrences: number
}

/** Why a suggestion could not be placed. */
type FailureReason = 'command-error' | 'not-found' | 'ambiguous' | 'unsupported-paragraph-edit' | 'conflict'

/** A suggestion that could not be placed, and why. */
export interface Failure {
  suggestionId: string
  reason: FailureReason
  message: string
  /** For not-found: whether the context or the anchor was missing. */
  stage?: 'context' | 'anchor'
}

/** The suggestions placed and the ones refused. */
export interface AddressingResult {
  placed: Placement[]
  failures: Failure[]
}

/** A half-open span `[start, end)` of a text. */
export interface Span {
  start: number
  end: number
}

/** Why a span could not be found. */
export interface Refusal {
  reason: FailureReason
  message: string
  stage?: 'context' | 'anchor'
}
import type { AnalysisText } from './analysisText'
import type { Suggestion } from './suggestion'

export const EMPTY_ANCHOR_MESSAGE = 'Insert-only suggestions require anchor text'
export const NOT_FOUND_MESSAGE = 'Anchor no encontrado en el contexto'
export const AMBIGUOUS_MESSAGE = 'El texto aparece varias veces en el párrafo.'
export const CONFLICT_MESSAGE = 'En conflicto con otra sugerencia del mismo texto.'
export const UNSUPPORTED_PARAGRAPH_EDIT_MESSAGE = 'Los cambios entre párrafos aún no se pueden aplicar.'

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

export type FailureReason = 'command-error' | 'not-found' | 'ambiguous' | 'unsupported-paragraph-edit' | 'conflict'

export interface Failure {
  suggestionId: string
  reason: FailureReason
  message: string
  /** For not-found: whether the context or the anchor was missing. */
  stage?: 'context' | 'anchor'
}

export interface AddressingResult {
  placed: Placement[]
  failures: Failure[]
}

/** A half-open span `[start, end)` of a text. */
interface Span {
  start: number
  end: number
}

interface Refusal {
  reason: FailureReason
  message: string
  stage?: 'context' | 'anchor'
}

/** Start offsets of every occurrence of `needle` in `haystack`, overlapping ones included. */
function occurrencesOf(needle: string, haystack: string): number[] {
  const starts: number[] = []
  if (needle.length === 0) {
    return starts
  }
  let index = haystack.indexOf(needle)
  while (index >= 0) {
    starts.push(index)
    index = haystack.indexOf(needle, index + 1)
  }
  return starts
}

/** Removes whitespace only, keeping the original index of each kept character. */
function withoutWhitespace(text: string): { text: string; indices: number[] } {
  const indices: number[] = []
  let stripped = ''
  for (let index = 0; index < text.length; index++) {
    const char = text.charAt(index)
    if (/\s/.test(char)) {
      continue
    }
    stripped += char
    indices.push(index)
  }
  return { text: stripped, indices: indices }
}

/** Finds `needle` in `haystack` exactly, or else ignoring whitespace, and returns every match as a span. */
function locateText(needle: string, haystack: string): Span[] {
  const spans: Span[] = []
  const exact = occurrencesOf(needle, haystack)
  if (exact.length > 0) {
    for (let i = 0; i < exact.length; i++) {
      const start = exact[i] as number
      spans.push({ start: start, end: start + needle.length })
    }
    return spans
  }
  const strippedNeedle = withoutWhitespace(needle).text
  const strippedHaystack = withoutWhitespace(haystack)
  const loose = occurrencesOf(strippedNeedle, strippedHaystack.text)
  for (let i = 0; i < loose.length; i++) {
    const start = loose[i] as number
    spans.push({
      start: strippedHaystack.indices[start] as number,
      end: (strippedHaystack.indices[start + strippedNeedle.length - 1] as number) + 1,
    })
  }
  return spans
}

function intersects(left: Span, right: Span): boolean {
  return left.start < right.end && right.start < left.end
}

function contains(outer: Span, inner: Span): boolean {
  return outer.start <= inner.start && inner.end <= outer.end
}

/** The one span of `text` the suggestion's anchor names inside its context, or why it cannot be placed. */
function findAnchorSpan(suggestion: Suggestion, text: string): Span | Refusal {
  if (suggestion.anchor.length === 0) {
    return { reason: 'command-error', message: EMPTY_ANCHOR_MESSAGE }
  }
  if (suggestion.type === 'track-change' && /[\n\r]/.test(suggestion.suggestedText === undefined ? '' : suggestion.suggestedText)) {
    return { reason: 'unsupported-paragraph-edit', message: UNSUPPORTED_PARAGRAPH_EDIT_MESSAGE }
  }

  const contexts = locateText(suggestion.context, text)
  if (contexts.length !== 1) {
    return contexts.length === 0
      ? { reason: 'not-found', message: NOT_FOUND_MESSAGE, stage: 'context' }
      : { reason: 'ambiguous', message: AMBIGUOUS_MESSAGE }
  }
  const context = contexts[0] as Span
  const anchors = locateText(suggestion.anchor, text.slice(context.start, context.end))
  if (anchors.length !== 1) {
    return anchors.length === 0
      ? { reason: 'not-found', message: NOT_FOUND_MESSAGE, stage: 'anchor' }
      : { reason: 'ambiguous', message: AMBIGUOUS_MESSAGE }
  }
  const anchor = anchors[0] as Span
  return { start: context.start + anchor.start, end: context.start + anchor.end }
}

/** Matches of `needle` in `text` counted without overlap from the start, and how many start before `offset`. */
function countOccurrences(needle: string, text: string, offset: number): { before: number; total: number } {
  let before = 0
  let total = 0
  let from = 0
  let index = text.indexOf(needle, from)
  while (index >= 0) {
    if (index < offset) {
      before++
    }
    total++
    from = index + needle.length
    index = text.indexOf(needle, from)
  }
  return { before: before, total: total }
}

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
      const failure: Failure = { suggestionId: suggestion.id, reason: found.reason, message: found.message }
      if (found.stage) {
        failure.stage = found.stage
      }
      failures.push(failure)
      continue
    }

    let paragraph = -1
    for (let p = 0; p < analysis.paragraphs.length; p++) {
      if (contains(analysis.paragraphs[p] as Span, found)) {
        paragraph = p
        break
      }
    }
    if (paragraph < 0) {
      failures.push({ suggestionId: suggestion.id, reason: 'unsupported-paragraph-edit', message: UNSUPPORTED_PARAGRAPH_EDIT_MESSAGE })
      continue
    }

    let conflict = false
    for (let t = 0; t < taken.length; t++) {
      if (intersects(taken[t] as Span, found)) {
        conflict = true
        break
      }
    }
    if (conflict) {
      failures.push({ suggestionId: suggestion.id, reason: 'conflict', message: CONFLICT_MESSAGE })
      continue
    }

    taken.push(found)
    const span = analysis.paragraphs[paragraph] as Span
    const offset = found.start - span.start
    const targetText = analysis.text.slice(found.start, found.end)
    const counts = countOccurrences(targetText, analysis.text.slice(span.start, span.end), offset)
    placed.push({
      suggestionId: suggestion.id,
      paragraph: paragraph,
      offset: offset,
      targetText: targetText,
      occurrence: counts.before,
      occurrences: counts.total,
    })
  }

  return { placed: placed, failures: failures }
}

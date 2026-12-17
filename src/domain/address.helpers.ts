import type { Suggestion } from './suggestion.types'
import type { AnalysisText } from './analysisText.types'
import type { Span, Refusal, Failure, Placement } from './address.types'
import { EMPTY_ANCHOR_MESSAGE, UNSUPPORTED_PARAGRAPH_EDIT_MESSAGE, NOT_FOUND_MESSAGE, AMBIGUOUS_MESSAGE } from './address.constants'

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

/** Whether two spans share any text. */
function intersects(left: Span, right: Span): boolean {
  return left.start < right.end && right.start < left.end
}

/** Whether `outer` holds all of `inner`. */
function contains(outer: Span, inner: Span): boolean {
  return outer.start <= inner.start && inner.end <= outer.end
}

/** The one span of `text` the suggestion's anchor names inside its context, or why it cannot be placed. */
export function findAnchorSpan(suggestion: Suggestion, text: string): Span | Refusal {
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

/** What a refused suggestion reports. */
export function failureOf(suggestion: Suggestion, refusal: Refusal): Failure {
  const failure: Failure = { suggestionId: suggestion.id, reason: refusal.reason, message: refusal.message }
  if (refusal.stage) {
    failure.stage = refusal.stage
  }
  return failure
}

/** The index of the paragraph whose text holds `span`, or -1 when it crosses paragraphs. */
export function paragraphIndexOf(analysis: AnalysisText, span: Span): number {
  for (let p = 0; p < analysis.paragraphs.length; p++) {
    if (contains(analysis.paragraphs[p] as Span, span)) {
      return p
    }
  }
  return -1
}

/** Whether `span` overlaps one already given to another suggestion. */
export function conflictsWith(taken: Span[], span: Span): boolean {
  for (let t = 0; t < taken.length; t++) {
    if (intersects(taken[t] as Span, span)) {
      return true
    }
  }
  return false
}

/** Where the span sits: its paragraph, its offset in it, and which occurrence of its text it is. */
export function placementOf(analysis: AnalysisText, suggestion: Suggestion, found: Span, paragraph: number): Placement {
  const span = analysis.paragraphs[paragraph] as Span
  const offset = found.start - span.start
  const targetText = analysis.text.slice(found.start, found.end)
  const counts = countOccurrences(targetText, analysis.text.slice(span.start, span.end), offset)
  return {
    suggestionId: suggestion.id,
    paragraph: paragraph,
    offset: offset,
    targetText: targetText,
    occurrence: counts.before,
    occurrences: counts.total,
  }
}
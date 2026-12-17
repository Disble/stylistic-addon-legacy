import type { LedgerEntry, LedgerReview, RecordedAnalysis } from './ledger.types'

/** The entries with one suggestion's review replaced. */
export function withReview(entries: LedgerEntry[], suggestionId: string, review: LedgerReview): LedgerEntry[] {
  const out: LedgerEntry[] = []
  for (let i = 0; i < entries.length; i++) {
    const entry = entries[i] as LedgerEntry
    if (entry.suggestion.id !== suggestionId) {
      out.push(entry)
      continue
    }
    const copy: LedgerEntry = { analysisId: entry.analysisId, recordedAt: entry.recordedAt, isSelection: entry.isSelection, suggestion: entry.suggestion, review: review }
    if (entry.tracked !== undefined) copy.tracked = entry.tracked
    if (entry.target) copy.target = entry.target
    out.push(copy)
  }
  return out
}

/** The review a recorded suggestion starts with: pending, or the failure it already has. */
function initialReview(item: RecordedAnalysis['suggestions'][number]): LedgerReview {
  if (!item.failure) return { kind: 'pending' }
  if (item.failure.stage) return { kind: 'apply-failed', reason: item.failure.reason, message: item.failure.message, stage: item.failure.stage }
  return { kind: 'apply-failed', reason: item.failure.reason, message: item.failure.message }
}

/** The entry one suggestion of a completed analysis becomes. */
export function entryOf(analysis: RecordedAnalysis, item: RecordedAnalysis['suggestions'][number]): LedgerEntry {
  const entry: LedgerEntry = {
    analysisId: analysis.analysisId,
    recordedAt: analysis.recordedAt,
    isSelection: analysis.isSelection,
    suggestion: item.suggestion,
    review: initialReview(item)
  }
  if (!item.failure) {
    entry.tracked = analysis.tracked
    if (item.target) entry.target = item.target
  }
  return entry
}

/**
 * Settles one entry against Word: a suggestion whose control is gone was resolved, either by the interrupted request
 * or outside this pane. A change Word tracked itself has no control, so it is left as it is.
 */
export function reconcileReview(entry: LedgerEntry, presentInWord: boolean): LedgerReview {
  const review = entry.review
  if (review.kind === 'pending') {
    return presentInWord || entry.tracked ? review : { kind: 'closed', status: 'resolved-outside-stylistic' }
  }
  if (review.kind === 'resolution-requested') {
    return presentInWord || entry.tracked ? { kind: 'pending' } : { kind: 'resolved', action: review.action }
  }
  return review
}

/** Whether a stored value has the shape of a ledger entry. */
export function isEntry(value: unknown): value is LedgerEntry {
  const entry = value as LedgerEntry | null
  return (
    !!entry &&
    typeof entry.analysisId === 'string' &&
    !!entry.suggestion &&
    typeof entry.suggestion.id === 'string' &&
    typeof entry.suggestion.context === 'string' &&
    typeof entry.suggestion.anchor === 'string' &&
    !!entry.review &&
    typeof entry.review.kind === 'string'
  )
}

/** Whether the entry still needs the author or Word to settle it. */
export function isOpenReview(entry: LedgerEntry): boolean {
  return entry.review.kind === 'pending' || entry.review.kind === 'resolution-requested'
}

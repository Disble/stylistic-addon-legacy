// The review ledger of the main add-in (domain/review/ReviewLedger), ported to plain functions over plain values:
// what the document remembers of the author's review, so the pane can show it again when it is reopened. Word
// stays the source of truth for what is pending; the ledger remembers what Word cannot (each suggestion's content
// and the outcome of each review) and `reconcile` settles it against the controls still in the document.
import type { Suggestion } from './suggestion'

/** Version of the stored format. A ledger with another version is never read nor overwritten. */
export const LEDGER_SCHEMA_VERSION = 1

export type LedgerAction = 'accept' | 'reject'

/**
 * Why a suggestion left the review without this pane changing Word for it. The main add-in has three more
 * (identity-lost, ambiguous-location, mixed-group) that come from its wrapper metadata, which has no equivalent here.
 */
export type LedgerClosedStatus = 'cc-not-found' | 'resolved-outside-stylistic'

/**
 * Where one suggestion stands in the author's review.
 * pending: marked in Word, waiting for the author. apply-failed: it never reached Word. resolution-requested: the
 * author decided but Word has not confirmed it. resolved: Word confirmed. closed: processed without a Word change.
 */
export type LedgerReview =
  | { kind: 'pending' }
  | { kind: 'apply-failed'; reason: string; message: string; stage?: 'context' | 'anchor' }
  | { kind: 'resolution-requested'; action: LedgerAction }
  | { kind: 'resolved'; action: LedgerAction }
  | { kind: 'closed'; status: LedgerClosedStatus }

/** Where a marked change sits, kept so a restored card can still be found in Word. */
export interface LedgerTarget {
  paragraph: number
  text: string
  occurrence: number
  occurrences?: number
}

export interface LedgerEntry {
  analysisId: string
  recordedAt: string
  isSelection: boolean
  suggestion: Suggestion
  review: LedgerReview
  /** Whether Word tracked this change itself (Track Changes was on): there is no control to find it by. */
  tracked?: boolean
  target?: LedgerTarget
}

export interface LedgerSnapshot {
  schemaVersion: number
  /** Oldest first. */
  entries: LedgerEntry[]
}

export interface RecordedFailure {
  reason: string
  message: string
  stage?: 'context' | 'anchor'
}

export interface RecordedAnalysis {
  analysisId: string
  isSelection: boolean
  recordedAt: string
  tracked: boolean
  /** Every suggestion shown to the author, marked or not, in display order. */
  suggestions: { suggestion: Suggestion; target?: LedgerTarget; failure?: RecordedFailure }[]
}

export interface DiscardedEntry {
  index: number
  entry: LedgerEntry
}

export type LedgerLoad =
  | { status: 'absent' }
  | { status: 'loaded'; snapshot: LedgerSnapshot }
  | { status: 'unsupported'; schemaVersion: number }
  | { status: 'unreadable'; reason: string }

export function emptySnapshot(): LedgerSnapshot {
  return { schemaVersion: LEDGER_SCHEMA_VERSION, entries: [] }
}

/** Whether the entry still needs the author or Word to settle it. */
export function isOpenReview(entry: LedgerEntry): boolean {
  return entry.review.kind === 'pending' || entry.review.kind === 'resolution-requested'
}

export function hasPendingSuggestions(entries: LedgerEntry[]): boolean {
  for (let i = 0; i < entries.length; i++) if (isOpenReview(entries[i] as LedgerEntry)) return true
  return false
}

function withReview(entries: LedgerEntry[], suggestionId: string, review: LedgerReview): LedgerEntry[] {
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

/**
 * Records a completed analysis. Open entries of earlier analyses stay, since their marks are still in Word; their
 * settled entries are dropped (recordAnalysis).
 */
export function recordAnalysis(entries: LedgerEntry[], analysis: RecordedAnalysis): LedgerEntry[] {
  const recorded: { [id: string]: boolean } = {}
  for (let i = 0; i < analysis.suggestions.length; i++) recorded[(analysis.suggestions[i] as { suggestion: Suggestion }).suggestion.id] = true
  const out: LedgerEntry[] = []
  for (let i = 0; i < entries.length; i++) {
    const entry = entries[i] as LedgerEntry
    if (isOpenReview(entry) && !recorded[entry.suggestion.id]) out.push(entry)
  }
  for (let i = 0; i < analysis.suggestions.length; i++) {
    const item = analysis.suggestions[i] as RecordedAnalysis['suggestions'][number]
    const entry: LedgerEntry = {
      analysisId: analysis.analysisId,
      recordedAt: analysis.recordedAt,
      isSelection: analysis.isSelection,
      suggestion: item.suggestion,
      review: item.failure
        ? item.failure.stage
          ? { kind: 'apply-failed', reason: item.failure.reason, message: item.failure.message, stage: item.failure.stage }
          : { kind: 'apply-failed', reason: item.failure.reason, message: item.failure.message }
        : { kind: 'pending' }
    }
    if (!item.failure) {
      entry.tracked = analysis.tracked
      if (item.target) entry.target = item.target
    }
    out.push(entry)
  }
  return out
}

/** The author's click, recorded before Word is asked to resolve it. */
export function recordResolutionRequest(entries: LedgerEntry[], suggestionId: string, action: LedgerAction): LedgerEntry[] {
  return withReview(entries, suggestionId, { kind: 'resolution-requested', action: action })
}

export type ResolutionOutcome = 'accepted' | 'rejected' | 'cc-not-found' | 'error'

/**
 * The review record after an accept or reject attempt: a confirmed one is resolved; a missing control closes the
 * card; any other error may have changed Word, so it stays resolution-requested and the next reconcile decides.
 */
export function recordResolution(entries: LedgerEntry[], suggestionId: string, action: LedgerAction, outcome: ResolutionOutcome): LedgerEntry[] {
  switch (outcome) {
    case 'accepted':
    case 'rejected':
      return withReview(entries, suggestionId, { kind: 'resolved', action: action })
    case 'cc-not-found':
      return withReview(entries, suggestionId, { kind: 'closed', status: 'cc-not-found' })
    default:
      return withReview(entries, suggestionId, { kind: 'resolution-requested', action: action })
  }
}

/**
 * Removes the not-applied entries the author discarded. Only apply failures can be discarded: every other entry
 * still has marks in Word or a history the author has not closed.
 */
export function discard(entries: LedgerEntry[], suggestionIds: string[]): { entries: LedgerEntry[]; discarded: DiscardedEntry[] } {
  const wanted: { [id: string]: boolean } = {}
  for (let i = 0; i < suggestionIds.length; i++) wanted[suggestionIds[i] as string] = true
  const kept: LedgerEntry[] = []
  const discarded: DiscardedEntry[] = []
  for (let i = 0; i < entries.length; i++) {
    const entry = entries[i] as LedgerEntry
    if (entry.review.kind === 'apply-failed' && wanted[entry.suggestion.id]) discarded.push({ index: i, entry: entry })
    else kept.push(entry)
  }
  return { entries: discarded.length > 0 ? kept : entries, discarded: discarded }
}

/** Puts discarded entries back, unchanged, at the positions they held; one whose suggestion is already there is skipped. */
export function reinstate(entries: LedgerEntry[], discarded: DiscardedEntry[]): LedgerEntry[] {
  const present: { [id: string]: boolean } = {}
  for (let i = 0; i < entries.length; i++) present[(entries[i] as LedgerEntry).suggestion.id] = true
  const missing = discarded
    .filter(function (d) {
      return !present[d.entry.suggestion.id]
    })
    .sort(function (a, b) {
      return a.index - b.index
    })
  if (missing.length === 0) return entries
  const out = entries.slice()
  for (let i = 0; i < missing.length; i++) {
    const d = missing[i] as DiscardedEntry
    out.splice(Math.min(d.index, out.length), 0, d.entry)
  }
  return out
}

/**
 * Settles one entry against Word: a suggestion whose control is gone was resolved, either by the interrupted request
 * or outside this pane. A change Word tracked itself has no control, so it is left as it is.
 */
function reconcileReview(entry: LedgerEntry, presentInWord: boolean): LedgerReview {
  const review = entry.review
  if (review.kind === 'pending') {
    return presentInWord || entry.tracked ? review : { kind: 'closed', status: 'resolved-outside-stylistic' }
  }
  if (review.kind === 'resolution-requested') {
    return presentInWord || entry.tracked ? { kind: 'pending' } : { kind: 'resolved', action: review.action }
  }
  return review
}

/** Settles the open entries against the suggestion ids whose control is still in Word. Word wins every disagreement. */
export function reconcile(entries: LedgerEntry[], idsPresentInWord: { [id: string]: boolean }): { entries: LedgerEntry[]; changed: boolean } {
  let changed = false
  const out: LedgerEntry[] = []
  for (let i = 0; i < entries.length; i++) {
    const entry = entries[i] as LedgerEntry
    const review = reconcileReview(entry, !!idsPresentInWord[entry.suggestion.id])
    if (review === entry.review) {
      out.push(entry)
    } else {
      changed = true
      out.push(withReview([entry], entry.suggestion.id, review)[0] as LedgerEntry)
    }
  }
  return { entries: changed ? out : entries, changed: changed }
}

function isEntry(value: unknown): value is LedgerEntry {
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

/** Reads the stored text. Another schema version and unreadable text are reported, never repaired. */
export function parseLedger(text: string | undefined): LedgerLoad {
  if (text === undefined || text === '') return { status: 'absent' }
  let parsed: { schemaVersion?: unknown; entries?: unknown }
  try {
    parsed = JSON.parse(text)
  } catch (error) {
    return { status: 'unreadable', reason: (error as Error).message }
  }
  if (!parsed || typeof parsed !== 'object') return { status: 'unreadable', reason: 'not an object' }
  if (parsed.schemaVersion !== LEDGER_SCHEMA_VERSION) {
    return { status: 'unsupported', schemaVersion: typeof parsed.schemaVersion === 'number' ? parsed.schemaVersion : -1 }
  }
  const entries = parsed.entries
  if (!(entries instanceof Array)) return { status: 'unreadable', reason: 'entries is not a list' }
  for (let i = 0; i < entries.length; i++) if (!isEntry(entries[i])) return { status: 'unreadable', reason: 'entry ' + i + ' is malformed' }
  return { status: 'loaded', snapshot: { schemaVersion: LEDGER_SCHEMA_VERSION, entries: entries as LedgerEntry[] } }
}

export function serializeLedger(entries: LedgerEntry[]): string {
  return JSON.stringify({ schemaVersion: LEDGER_SCHEMA_VERSION, entries: entries })
}

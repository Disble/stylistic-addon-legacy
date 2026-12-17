import type { Suggestion } from './suggestion.types'

/** What the author did with a suggestion. */
export type LedgerAction = 'accept' | 'reject'

/**
 * Why a suggestion left the review without this pane changing Word for it. The main add-in has three more
 * (identity-lost, ambiguous-location, mixed-group) that come from its wrapper metadata, which has no equivalent here.
 */
type LedgerClosedStatus = 'cc-not-found' | 'resolved-outside-stylistic'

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
interface LedgerTarget {
  paragraph: number
  text: string
  occurrence: number
  occurrences?: number
}

/** One suggestion of a recorded analysis and where its review stands. */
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

/** The ledger as stored: its version and entries. */
interface LedgerSnapshot {
  schemaVersion: number
  /** Oldest first. */
  entries: LedgerEntry[]
}

/** Why a suggestion did not reach the document. */
interface RecordedFailure {
  reason: string
  message: string
  stage?: 'context' | 'anchor'
}

/** A completed analysis as the ledger records it. */
export interface RecordedAnalysis {
  analysisId: string
  isSelection: boolean
  recordedAt: string
  tracked: boolean
  /** Every suggestion shown to the author, marked or not, in display order. */
  suggestions: { suggestion: Suggestion; target?: LedgerTarget; failure?: RecordedFailure }[]
}

/** An entry taken out of the ledger and where it was. */
export interface DiscardedEntry {
  index: number
  entry: LedgerEntry
}

/** What reading the stored ledger gave. */
export type LedgerLoad =
  | { status: 'absent' }
  | { status: 'loaded'; snapshot: LedgerSnapshot }
  | { status: 'unsupported'; schemaVersion: number }
  | { status: 'unreadable'; reason: string }

/** How an accept or reject attempt ended. */
export type ResolutionOutcome = 'accepted' | 'rejected' | 'cc-not-found' | 'error'
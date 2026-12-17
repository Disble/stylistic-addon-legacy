// The review ledger of the main add-in (domain/review/ReviewLedger), ported to plain functions over plain values:
// what the document remembers of the author's review, so the pane can show it again when it is reopened. Word
// stays the source of truth for what is pending; the ledger remembers what Word cannot (each suggestion's content
// and the outcome of each review) and `reconcile` settles it against the controls still in the document.
import type { Suggestion } from './suggestion.types'
import type { LedgerEntry, RecordedAnalysis, LedgerAction, ResolutionOutcome, DiscardedEntry, LedgerLoad } from './ledger.types'
import { LEDGER_SCHEMA_VERSION } from './ledger.constants'
import { entryOf, withReview, reconcileReview, isEntry, isOpenReview } from './ledger.helpers'

/** Whether any entry still waits for the author. */
export function hasPendingSuggestions(entries: LedgerEntry[]): boolean {
  for (let i = 0; i < entries.length; i++) if (isOpenReview(entries[i] as LedgerEntry)) return true
  return false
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
  for (let i = 0; i < analysis.suggestions.length; i++) out.push(entryOf(analysis, analysis.suggestions[i] as RecordedAnalysis['suggestions'][number]))
  return out
}

/** The author's click, recorded before Word is asked to resolve it. */
export function recordResolutionRequest(entries: LedgerEntry[], suggestionId: string, action: LedgerAction): LedgerEntry[] {
  return withReview(entries, suggestionId, { kind: 'resolution-requested', action: action })
}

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

/** The ledger as the text stored in the document. */
export function serializeLedger(entries: LedgerEntry[]): string {
  return JSON.stringify({ schemaVersion: LEDGER_SCHEMA_VERSION, entries: entries })
}
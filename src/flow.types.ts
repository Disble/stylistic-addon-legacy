import type { Suggestion } from './domain/suggestion.types'
import type { Item } from './domain/item.types'
import type { Hub } from './hub.types'
import type { DiagnosticsContext } from './domain/diagnostics.types'
import type { Target, Change } from './domain/target.types'
import type { Meta } from '../lib/revise.types'
import type { AnalysisProfileId } from './domain/hubWire.types'

/** Where the flow stands. */
type Phase = 'idle' | 'checking' | 'not-ready' | 'analyzing' | 'marking' | 'done' | 'error'

/** What the flow publishes to the screen. */
export interface FlowState {
  phase: Phase
  message?: string
  progress?: { pass: string; section: string }
  /** For an error: `query` when the same run can be asked for again without resending the text. */
  retry?: 'query'
  /** Whether Track Changes was on when the changes were marked. */
  tracked?: boolean
  /** Whether the analysis covers the selection and not the whole document. */
  selection?: boolean
  /** How the hub's style profile stands after this analysis, when it said. */
  profile?: string
  /** How many chunks of this analysis came back with an error. */
  chunkErrors?: number
  /** Set when this analysis has just been marked (not when a review is shown again): the screen announces it once. */
  fresh?: boolean
  /** While marking: the suggestion Word is about to receive and how many there are to mark. */
  marking?: { current: Suggestion; total: number }
  items: Item[]
}

/** What the flow needs from the outside. */
export interface Ports {
  hub: Hub
  readDocument(): Promise<{ text: string; indented: boolean }[]>
  /** The user's two switches, read when they are needed so a change in the settings applies at once. */
  settings(): { insertWordComments: boolean; reportApplyFailures: boolean }
  /** The add-in and Word versions an apply-failure report carries. */
  diagnostics(): DiagnosticsContext
  /** The body paragraphs a non-blank selection touches, or undefined when nothing is selected. */
  readSelection(): Promise<{ first: number; count: number } | undefined>
  /** What the document remembers of the review: the stored text, and the ids of the controls still in it. */
  ledger: { load(): Promise<string | undefined>; save(text: string): Promise<void>; tags(): Promise<string[]> }
  documentId(): Promise<string>
  documentTitle(): string | undefined
  isTrackingOn(): Promise<boolean>
  apply(target: Target, change: Change, meta: Meta, tracked: boolean): Promise<void>
  resolveChange(tag: string, action: 'accept' | 'reject'): Promise<void>
  reveal(tag: string, target: Target): Promise<void>
  wait(ms: number): Promise<void>
  now(): Date
  onState(state: FlowState): void
}

/** What the screen can ask of the flow. */
export interface Flow {
  analyze(genre: AnalysisProfileId): Promise<void>
  /** Shows again the review the document remembers, settled against what Word still holds. Resolves true when there was one. */
  restore(): Promise<boolean>
  /** Forgets the review the document remembers. */
  clearLedger(): Promise<void>
  /** Takes not-applied suggestions out of the review; the result puts them back. */
  discardFailed(suggestionIds: string[]): () => void
  /** Asks the hub again for the run whose poll failed, and marks its suggestions against the text sent. */
  retryQuery(): Promise<void>
  cancel(): Promise<void>
  /** Accepts or rejects a marked change; `comment` is the author's feedback, sent to the hub and kept nowhere else. */
  resolve(suggestionId: string, action: 'accept' | 'reject', comment?: string): Promise<void>
  reveal(suggestionId: string): Promise<void>
}

/** What the flow keeps beside its state and adds to what it publishes. */
export interface PublishContext {
  marking: FlowState['marking']
  selection: boolean
  profile: string | undefined
  chunkErrors: number
  fresh: boolean
}
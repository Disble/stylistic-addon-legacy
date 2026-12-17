import type { FlowState } from '../flow.types'
import type { Filter } from '../domain/results.types'
import type { CardHandlers } from './card.types'

/** What the results screen draws. */
export interface ResultsModel {
  state: FlowState
  filter: Filter
  resolving: { [id: string]: boolean }
  navigationNotes: { [id: string]: string }
  resolutionNotes: { [id: string]: string }
  feedbackOpen: { [id: string]: boolean }
  feedbackComments: { [id: string]: string }
  strip?: { id: number; markedCount: number; profile: string | undefined; folding: boolean }
  /** The strip's entrance already ran in an earlier draw: show it still instead of fading it in again. */
  stripPlayed?: boolean
  /** Word has been busy with resolutions for a while. */
  wordSlow: boolean
  trackedNotice: string
}

/** What the results screen reports back. */
export interface ResultsHandlers extends CardHandlers {
  onFilter(filter: Filter): void
  onDiscardAll(): void
}
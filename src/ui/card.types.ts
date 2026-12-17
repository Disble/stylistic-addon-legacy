import type { FlowState } from '../flow.types'
import type { Item } from '../domain/item.types'

/** What a card draws. */
export interface CardView {
  state: FlowState
  item: Item
  /** Word has not confirmed the resolution yet. */
  resolving: boolean
  navigationNote?: string
  resolutionNote?: string
  feedbackOpen: boolean
  feedbackComment: string
}

/** What a card reports back. */
export interface CardHandlers {
  onNavigate(id: string): void
  onResolve(id: string, action: 'accept' | 'reject'): void
  onToggleFeedback(id: string): void
  onFeedbackInput(id: string, text: string): void
  onDiscard(id: string): void
}
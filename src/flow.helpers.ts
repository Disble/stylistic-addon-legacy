import type { LedgerEntry } from './domain/ledger.types'
import type { Item } from './domain/item.types'
import type { Suggestion } from './domain/suggestion.types'
import { RESOLVED_OUTSIDE_NOTE } from './flow.constants'
import type { FlowState, PublishContext } from './flow.types'

/** Whether the entry still waits for the author. */
export function isOpen(entry: LedgerEntry): boolean {
  return entry.review.kind === 'pending' || entry.review.kind === 'resolution-requested'
}

/** The card a ledger entry stands for: the one the review had when it was last seen. */
export function itemOf(entry: LedgerEntry): Item {
  const item: Item = { suggestion: entry.suggestion, status: 'marked', tag: tagOf(entry.suggestion) }
  if (entry.target) item.target = entry.target
  const review = entry.review
  switch (review.kind) {
    case 'apply-failed':
      item.status = 'failed'
      item.reason = review.reason
      item.message = review.message
      if (review.stage) item.stage = review.stage
      break
    case 'resolved':
      item.status = review.action === 'accept' ? 'accepted' : 'rejected'
      break
    case 'closed':
      item.status = 'closed'
      if (review.status === 'resolved-outside-stylistic') item.message = RESOLVED_OUTSIDE_NOTE
      break
    default:
      break
  }
  return item
}

/** The tag of the control that holds a suggestion's change. */
export function tagOf(suggestion: Suggestion): string {
  return 'stylistic:' + (suggestion.type === 'comment-only' ? 'comment-only' : 'track-change') + ':' + suggestion.id
}

/** A copy of the item the screen can keep: later changes to the flow's own item never reach it. */
function copyItem(item: Item): Item {
  const copy: Item = { suggestion: item.suggestion, status: item.status, tag: item.tag }
  if (item.reason !== undefined) copy.reason = item.reason
  if (item.message !== undefined) copy.message = item.message
  if (item.stage !== undefined) copy.stage = item.stage
  if (item.target) copy.target = item.target
  return copy
}

/** The fields only a finished or marking review carries. */
function reviewFields(state: FlowState, context: PublishContext): Partial<FlowState> {
  const fields: Partial<FlowState> = {}
  if (state.phase !== 'done' && state.phase !== 'marking') return fields
  if (context.profile) fields.profile = context.profile
  if (context.chunkErrors > 0) fields.chunkErrors = context.chunkErrors
  if (context.fresh && state.phase === 'done') fields.fresh = true
  return fields
}

/** The state the screen receives: a copy, with what the flow keeps on the side added. */
export function snapshotOf(state: FlowState, context: PublishContext): FlowState {
  const copy: FlowState = { phase: state.phase, items: state.items.map(copyItem) }
  if (state.message !== undefined) copy.message = state.message
  if (state.progress) copy.progress = state.progress
  if (state.retry) copy.retry = state.retry
  if (state.phase === 'marking' && context.marking) copy.marking = context.marking
  if (context.selection) copy.selection = true
  if (state.tracked !== undefined) copy.tracked = state.tracked
  return { ...copy, ...reviewFields(state, context) }
}
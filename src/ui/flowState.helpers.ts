import { enterLocating, recordMarking, recordProgress } from '../domain/waiting'
import type { WaitingState } from '../domain/waiting.types'
import type { FlowState } from '../flow.types'

/** Whether the flow is working and the pane shows the waiting screen. */
export function isWaiting(state: FlowState): boolean {
  return state.phase === 'analyzing' || state.phase === 'marking'
}

/** The ids of the suggestions that did not reach the document. */
export function failedIds(items: FlowState['items']): string[] {
  const ids: string[] = []
  for (let i = 0; i < items.length; i++) {
    const item = items[i] as FlowState['items'][number]
    if (item.status === 'failed') ids.push(item.suggestion.id)
  }
  return ids
}

/** Whether a marked change still waits for the author to accept or reject it. */
export function hasPending(items: FlowState['items']): boolean {
  for (let i = 0; i < items.length; i++) if ((items[i] as { status: string }).status === 'marked') return true
  return false
}

/** How many suggestions reached the document. */
export function countMarked(items: FlowState['items']): number {
  let marked = 0
  for (let i = 0; i < items.length; i++) if ((items[i] as { status: string }).status !== 'failed') marked++
  return marked
}

/** The waiting state after a marking step: the suggestion Word is on, or the move to locating. */
function advanceMarking(waiting: WaitingState, next: FlowState): WaitingState {
  if (next.marking) {
    const same = !!waiting.marking && waiting.marking.current.id === next.marking.current.id
    return same ? waiting : recordMarking(waiting, next.marking.current, next.marking.total)
  }
  return waiting.stage === 'analyzing' ? enterLocating(waiting) : waiting
}

/** The waiting state after the flow published `next` while the waiting screen is up. */
export function advanceWaiting(waiting: WaitingState, next: FlowState, nowMs: number): WaitingState {
  let advanced = waiting
  if (next.phase === 'analyzing') advanced = recordProgress(advanced, next.progress, nowMs)
  if (next.phase === 'marking') advanced = advanceMarking(advanced, next)
  return { ...advanced, profile: next.profile }
}

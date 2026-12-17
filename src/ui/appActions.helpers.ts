import type { AppContext } from './app.types'
import type { FlowState } from '../flow.types'
import { advanceWaiting, countMarked, isWaiting } from './flowState.helpers'
import { beginWaiting } from '../domain/waiting'
import { showStrip, showStatus, showToast } from './appFeedback'
import { applyStatusMessage } from '../domain/results'
import { NEW_REVIEW_MESSAGE, WORD_SLOW_MS } from './app.constants'

/** What the pane does when a review has just been marked: the strip, the status and the notice of a new review. */
function announceFresh(ctx: AppContext, next: FlowState): void {
  const s = ctx.s
  s.freshHandled = true
  s.filter = 'all'
  const marked = countMarked(next.items)
  showStrip(ctx, marked, next.profile)
  showStatus(ctx, applyStatusMessage(next.items, !!next.selection), marked > 0 ? 'success' : 'error')
  if (s.hadReview) showToast(ctx, NEW_REVIEW_MESSAGE)
  s.hadReview = false
}

/** Marks one card as being resolved and starts the timer that says Word is slow. */
export function beginResolution(ctx: AppContext, id: string): string {
  const s = ctx.s
  s.resolving[id] = true
  s.resolvingCount++
  delete s.resolutionNotes[id]
  delete s.navigationNotes[id]
  const comment = (s.feedbackComments[id] || '').replace(/^\s+|\s+$/g, '')
  delete s.feedbackOpen[id]
  delete s.feedbackComments[id]
  if (s.wordSlowTimer === undefined) {
    s.wordSlowTimer = window.setTimeout(function () {
      s.wordSlow = s.resolvingCount > 0
      ctx.render()
    }, WORD_SLOW_MS)
  }
  return comment
}

/** Notes why a resolution did not go through. */
export function noteResolutionFailure(ctx: AppContext, id: string, error: unknown): void {
  const name = error ? (error as Error).name : ''
  ctx.s.resolutionNotes[id] = name === 'TargetNotFound' ? '(aplicación falló)' : '(no se pudo resolver; reintentá)'
  if (name !== 'TargetNotFound') showStatus(ctx, (error ? (error as Error).message : '') || 'Error desconocido al resolver sugerencia', 'error')
}

/** Clears the card's resolving mark and, with the last one, the slow-Word timer. */
export function endResolution(ctx: AppContext, id: string): void {
  const s = ctx.s
  delete s.resolving[id]
  s.resolvingCount--
  if (s.resolvingCount === 0) {
    if (s.wordSlowTimer !== undefined) clearTimeout(s.wordSlowTimer)
    s.wordSlowTimer = undefined
    s.wordSlow = false
  }
  ctx.render()
}

/** Takes in the state the flow published and redraws. */
export function onState(ctx: AppContext, next: FlowState): void {
  const s = ctx.s
  const wasWaiting = isWaiting(s.current)
  s.current = next
  if (!isWaiting(next) || !wasWaiting) s.waitingScreen = undefined
  if (isWaiting(next)) {
    if (!wasWaiting) {
      s.waiting = beginWaiting()
      s.askingCancel = false
      s.cancelling = false
      s.waitingSignature = ''
    }
    s.waiting = advanceWaiting(s.waiting, next, Date.now())
  }
  if (next.phase !== 'done') s.freshHandled = false
  if (next.phase === 'done' && next.fresh && !s.freshHandled) announceFresh(ctx, next)
  ctx.render()
}

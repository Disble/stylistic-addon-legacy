import type { AppContext } from './app.types'
import type { Flow } from '../flow.types'
import { failedIds, isWaiting } from './flowState.helpers'
import { fail, showToast, showStatus } from './appFeedback'
import { discardToastMessage } from '../domain/results'
import { REVIEW_CLOSED_MESSAGE } from './app.constants'
import { onState, beginResolution, noteResolutionFailure, endResolution } from './appActions.helpers'

/** The flow, built on first use: a pane without a token fails here, not when it opens. */
export function getFlow(ctx: AppContext): Flow {
  const s = ctx.s
  if (!s.flow) {
    s.flow = ctx.env.createFlow(function (next) {
      onState(ctx, next)
    })
  }
  return s.flow
}

/** Starts an analysis with the profile the user chose. */
export function analyze(ctx: AppContext): void {
  const s = ctx.s
  if (s.current.phase === 'checking' || isWaiting(s.current)) return
  s.heroNote = undefined
  s.hadReview = s.current.items.length > 0
  for (const id in s.resolving) delete s.resolving[id]
  s.queue = s.queue.then(function () {
    try {
      return getFlow(ctx).analyze(ctx.env.prefs.profile())
    } catch (error) {
      onState(ctx, { phase: 'error', message: (error as Error).message, items: [] })
      return undefined
    }
  })
}

/** Asks the hub again for the run whose poll failed. */
export function retryQuery(ctx: AppContext): void {
  getFlow(ctx).retryQuery().then(undefined, function (error) {
    fail(ctx, error)
  })
}

/** Accepts or rejects one card; resolutions run one after another. */
export function resolve(ctx: AppContext, id: string, action: 'accept' | 'reject'): void {
  const s = ctx.s
  if (s.resolving[id]) return
  const comment = beginResolution(ctx, id)
  ctx.render()
  s.queue = s.queue
    .then(function () {
      return getFlow(ctx).resolve(id, action, comment || undefined).then(undefined, function (error: unknown) {
        noteResolutionFailure(ctx, id, error)
      })
    })
    .then(function () {
      endResolution(ctx, id)
    })
}

/** Takes the cards out of the review and offers to put them back. */
export function discard(ctx: AppContext, ids: string[]): void {
  if (ids.length === 0) return
  const undo = getFlow(ctx).discardFailed(ids)
  showToast(ctx, discardToastMessage(ids.length), {
    label: 'Deshacer',
    run: function () {
      undo()
      ctx.s.toast = undefined
      ctx.render()
    }
  })
}

/** Takes every card that did not reach the document out of the review. */
export function discardFailed(ctx: AppContext): void {
  discard(ctx, failedIds(ctx.s.current.items))
}

/** Forgets the review the document remembers and returns to the idle screen. */
export function closeReview(ctx: AppContext): void {
  ctx.s.dialog = false
  getFlow(ctx).clearLedger().then(function () {
    ctx.s.heroNote = REVIEW_CLOSED_MESSAGE
    ctx.render()
  }, function (error) {
    fail(ctx, error)
  })
  ctx.render()
}

/** Cancels the analysis after the user confirmed. */
export function confirmCancel(ctx: AppContext): void {
  const s = ctx.s
  s.cancelling = true
  ctx.render()
  getFlow(ctx).cancel().then(function () {
    s.cancelling = false
    s.askingCancel = false
    showStatus(ctx, 'Análisis cancelado en backend.', 'success')
    ctx.render()
  }, function (error: unknown) {
    s.cancelling = false
    s.askingCancel = false
    showStatus(ctx, 'No se pudo cancelar el análisis: ' + ((error ? (error as Error).message : '') || 'error desconocido'), 'error')
    ctx.render()
  })
}
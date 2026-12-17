import type { AppContext } from './app.types'
import { fitBody } from './appDraw'
import { isWaiting } from './flowState.helpers'
import { deriveWaitingView } from '../domain/waiting'
import { getFlow } from './appActions'

/** The dialog traps the keyboard: Esc closes it. */
export function watchKeyboard(ctx: AppContext): void {
  document.addEventListener('keydown', function (event) {
    if (event.keyCode === 27 && ctx.s.dialog) {
      ctx.s.dialog = false
      ctx.render()
    }
  })
}

/** The waiting screen is patched when what it shows changes; the quill and the page move by css alone. */
export function watchWaiting(ctx: AppContext): void {
  const s = ctx.s
  window.setInterval(function () {
    if (!isWaiting(s.current) || s.view !== 'main') return
    const signature = JSON.stringify(deriveWaitingView(s.waiting, Date.now())) + s.askingCancel + s.cancelling
    if (signature !== s.waitingSignature) ctx.render()
  }, 400)
  window.addEventListener('resize', function () {
    fitBody(ctx)
    if (s.waitingScreen) s.waitingScreen.fit()
  })
}

/** Redraws when the selection changes, unless the pane is busy or Word only repeated itself. */
export function watchSelection(ctx: AppContext): void {
  const s = ctx.s
  ctx.env.watchSelection(function (text) {
    // Word reports selection events that change nothing; redrawing for them would replay the entrance animations.
    const changed = text !== s.lastSelectionText
    s.lastSelectionText = text
    s.selection = text.replace(/\s/g, '') === '' ? undefined : { count: text.length, text: text }
    if (!s.restoring && s.view === 'main' && !isWaiting(s.current) && changed) ctx.render()
  })
}

/** Shows again the review the document remembers, then lets the pane be used. */
export function restoreReview(ctx: AppContext): void {
  let ready: Promise<boolean>
  try {
    ready = getFlow(ctx).restore()
  } catch {
    ready = Promise.resolve(false)
  }
  ready.then(undefined, function () { return false }).then(function () {
    ctx.s.restoring = false
    ctx.render()
  })
}
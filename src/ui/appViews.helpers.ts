import type { AppContext } from './app.types'
import { renderResults } from './results'
import type { ResultsHandlers } from './results.types'
import type { Filter } from '../domain/results.types'
import { confirmCancel, getFlow, resolve, discard, discardFailed, analyze, retryQuery } from './appActions'
import { NAVIGATION_NOTE, TRACKED_NOTICE } from './app.constants'
import { statusBarNode } from './appChrome'
import { renderSettings } from './settings'
import { hasPending, isWaiting } from './flowState.helpers'
import { saveSettings, clearMemory } from './appSettings'
import { idleHero, errorHero, analyzeButton, selectionPreview } from './hero'
import { createWaitingScreen, instructionsExcerpt, motionOf } from './waiting'
import type { WaitingProps } from './waiting.types'
import { deriveWaitingView } from '../domain/waiting'

/** What the waiting screen is given: the view at this moment and the choices it reports back. */
export function waitingProps(ctx: AppContext): WaitingProps {
  const s = ctx.s
  const view = deriveWaitingView(s.waiting, Date.now())
  s.waitingSignature = JSON.stringify(view) + s.askingCancel + s.cancelling
  return {
    view: view,
    documentTitle: ctx.env.documentTitle(),
    instructionsExcerpt: instructionsExcerpt(s.savedInstructions),
    stage: s.waiting.stage,
    motion: motionOf(s.waiting),
    askingCancel: s.askingCancel,
    cancelling: s.cancelling,
    onAskCancel: function () { s.askingCancel = true; ctx.render() },
    onKeepWaiting: function () { s.askingCancel = false; ctx.render() },
    onConfirmCancel: function () { confirmCancel(ctx) }
  }
}

/** What the results screen reports back. */
function resultsHandlers(ctx: AppContext): ResultsHandlers {
  const s = ctx.s
  return {
    onFilter: function (next: Filter): void { s.filter = next; ctx.render() },
    onNavigate: function (id: string): void {
      delete s.navigationNotes[id]
      getFlow(ctx).reveal(id).then(undefined, function () {
        s.navigationNotes[id] = NAVIGATION_NOTE
        ctx.render()
      })
    },
    onResolve: function (id, action) { resolve(ctx, id, action) },
    onToggleFeedback: function (id: string): void {
      if (s.feedbackOpen[id]) delete s.feedbackOpen[id]
      else s.feedbackOpen[id] = true
      ctx.render()
    },
    onFeedbackInput: function (id: string, text: string): void { s.feedbackComments[id] = text },
    onDiscard: function (id: string): void { discard(ctx, [id]) },
    onDiscardAll: function (): void { discardFailed(ctx) }
  }
}

/** The settings screen, under its status bar. */
export function settingsView(ctx: AppContext, node: HTMLElement): void {
  const s = ctx.s
  const bar = statusBarNode(s)
  if (bar) node.appendChild(bar)
  node.appendChild(
    renderSettings({
      draft: s.draft,
      saved: s.saved,
      maxLength: s.maxLength,
      saving: s.saving,
      error: s.saveError,
      memory: { step: s.memoryStep, hasPending: hasPending(s.current.items), hasReview: s.current.items.length > 0 },
      onBack: function () { s.view = 'main'; ctx.render() },
      onSave: function () { saveSettings(ctx) },
      onClearAsk: function () { s.memoryStep = 'confirming'; ctx.render() },
      onClearCancel: function () { s.memoryStep = 'idle'; ctx.render() },
      onClearConfirm: function () { clearMemory(ctx) }
    })
  )
}

/** The idle screen: the analyse button, with the selection and a note if there is one. */
function idleView(ctx: AppContext, node: HTMLElement): void {
  const s = ctx.s
  node.appendChild(idleHero({ note: s.heroNote, selection: s.selection, busy: s.current.phase === 'checking', onAnalyze: function () { analyze(ctx) } }))
}

/** The screen for a hub that is not ready or an analysis that failed, with the retry that fits. */
function errorView(ctx: AppContext, node: HTMLElement): void {
  const s = ctx.s
  const state = s.current
  node.appendChild(
    errorHero({
      message: state.message || (state.phase === 'not-ready' ? 'Stylistic Hub no está listo.' : 'Error desconocido'),
      retryQuery: state.retry === 'query',
      selection: s.selection,
      onRetry: state.retry === 'query' ? function () { retryQuery(ctx) } : function () { analyze(ctx) }
    })
  )
}

/** The waiting screen, built once and patched afterwards. */
function waitingView(ctx: AppContext, node: HTMLElement): void {
  const s = ctx.s
  if (!s.waitingScreen) s.waitingScreen = createWaitingScreen()
  s.waitingScreen.update(waitingProps(ctx))
  node.appendChild(s.waitingScreen.node)
}

/** The screen of the main view for the flow's phase. */
export function phaseView(ctx: AppContext, node: HTMLElement): void {
  const state = ctx.s.current
  if (state.phase === 'idle' || state.phase === 'checking') idleView(ctx, node)
  else if (state.phase === 'not-ready' || state.phase === 'error') errorView(ctx, node)
  else if (isWaiting(state)) waitingView(ctx, node)
  else resultsView(ctx, node)
}

/** The results: the analyse button, the selection preview and the list of cards. */
function resultsView(ctx: AppContext, node: HTMLElement): void {
  const s = ctx.s
  const stripPlayed = !!s.strip && s.stripPlayedId === s.strip.id
  if (s.strip) s.stripPlayedId = s.strip.id
  node.appendChild(analyzeButton(false, function () { analyze(ctx) }))
  if (s.selection) node.appendChild(selectionPreview(s.selection.count, s.selection.text))
  node.appendChild(
    renderResults(
      {
        state: s.current,
        filter: s.filter,
        resolving: s.resolving,
        navigationNotes: s.navigationNotes,
        resolutionNotes: s.resolutionNotes,
        feedbackOpen: s.feedbackOpen,
        feedbackComments: s.feedbackComments,
        strip: s.strip,
        stripPlayed: stripPlayed,
        wordSlow: s.wordSlow,
        trackedNotice: TRACKED_NOTICE
      },
      resultsHandlers(ctx)
    )
  )
}
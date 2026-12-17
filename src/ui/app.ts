// The task pane: state, wiring and the frame (body, footer, toast, status bar, dialog). Redrawn from the flow's
// state on every change; the pieces it draws are in this folder.
import { isReviewFinished, applyStatusMessage, discardToastMessage } from '../domain/results'
import type { Filter } from '../domain/results'
import { normalizeInstructions, saveFailureMessage, SETTINGS_SAVED_MESSAGE, CORRECTION_INSTRUCTIONS_MAX_LENGTH } from '../domain/preferences'
import type { LocalPreferences, SettingsValues } from '../domain/preferences'
import { beginWaiting, deriveWaitingView, enterLocating, recordMarking, recordProgress } from '../domain/waiting'
import type { WaitingState } from '../domain/waiting'
import type { Flow, FlowState } from '../flow'
import type { Hub } from '../hub'
import { button, clear, el } from './dom'
import { icon } from './icons'
import { errorHero, idleHero, restoringSkeleton, analyzeButton, selectionPreview } from './hero'
import { renderResults } from './results'
import type { ResultsModel } from './results'
import { renderSettings } from './settings'
import type { MemoryStep } from './settings'
import { createWaitingScreen, instructionsExcerpt, motionOf } from './waiting'
import type { WaitingProps, WaitingScreen } from './waiting'

const TRACKED_NOTICE =
  'Este documento tiene activado el control de cambios, así que los cambios quedan como tuyos en Word. Acéptalos o recházalos desde la pestaña Revisar.'
const NAVIGATION_NOTE = '(no se pudo ubicar la sugerencia de forma segura)'
const NEW_REVIEW_MESSAGE = 'Empezó una revisión nueva. La anterior se cerró y su historial ya no se guarda.'
const REVIEW_CLOSED_MESSAGE = 'Revisión cerrada.'
const STRIP_VISIBLE_MS = 5000
const STRIP_FOLD_MS = 500
const STATUS_MS = 4000
const TOAST_MS = 6000
const WORD_SLOW_MS = 10000

export interface AppEnv {
  /** Builds the flow; throws when the pane has no token. `onState` receives every state it publishes. */
  createFlow(onState: (state: FlowState) => void): Flow
  hub(): Hub
  prefs: LocalPreferences
  documentTitle(): string | undefined
  /** Calls back with the selected text whenever it changes; never throws. */
  watchSelection(callback: (text: string) => void): void
}

function copyValues(values: SettingsValues): SettingsValues {
  return { correctionInstructions: values.correctionInstructions, profile: values.profile, reportApplyFailures: values.reportApplyFailures, insertWordComments: values.insertWordComments }
}

export function mountApp(root: HTMLElement, env: AppEnv): void {
  let flow: Flow | undefined
  let current: FlowState = { phase: 'idle', items: [] }
  let view: 'main' | 'settings' = 'main'
  let restoring = true
  let filter: Filter = 'all'
  const resolving: { [id: string]: boolean } = {}
  let resolvingCount = 0
  const navigationNotes: { [id: string]: string } = {}
  const resolutionNotes: { [id: string]: string } = {}
  const feedbackOpen: { [id: string]: boolean } = {}
  const feedbackComments: { [id: string]: string } = {}
  let queue: Promise<void> = Promise.resolve()
  let wordSlow = false
  let wordSlowTimer: number | undefined
  let strip: ResultsModel['strip']
  let stripCounter = 0
  let stripPlayedId = 0
  let stripTimer: number | undefined
  let status: { text: string; type: 'success' | 'error' } | undefined
  let statusTimer: number | undefined
  let toast: { id: number; text: string; action?: { label: string; run: () => void } } | undefined
  let toastCounter = 0
  let toastTimer: number | undefined
  let dialog = false
  let heroNote: string | undefined
  let selection: { count: number; text: string } | undefined
  let waiting: WaitingState = beginWaiting()
  let waitingSignature = ''
  let askingCancel = false
  let cancelling = false
  let hadReview = false
  let freshHandled = false
  let savedInstructions: string | null = null
  let waitingScreen: WaitingScreen | undefined
  let lastSelectionText: string | undefined
  /** The nodes of the last full draw, so a waiting screen that stays can be patched without redrawing the frame. */
  let drawn: { app: HTMLElement; view: HTMLElement; status: typeof status; statusNode?: HTMLElement; toast: typeof toast; toastNode?: HTMLElement } | undefined

  let saved: SettingsValues = { correctionInstructions: null, profile: env.prefs.profile(), reportApplyFailures: env.prefs.reportApplyFailures(), insertWordComments: env.prefs.insertWordComments() }
  let draft: SettingsValues = copyValues(saved)
  let maxLength = CORRECTION_INSTRUCTIONS_MAX_LENGTH
  let saving = false
  let saveError = ''
  let memoryStep: MemoryStep = 'idle'

  function getFlow(): Flow {
    if (!flow) flow = env.createFlow(onState)
    return flow
  }

  function showStatus(text: string, type: 'success' | 'error'): void {
    status = { text: text, type: type }
    if (statusTimer !== undefined) clearTimeout(statusTimer)
    statusTimer = window.setTimeout(function () {
      status = undefined
      render()
    }, STATUS_MS)
  }

  function showToast(text: string, action?: { label: string; run: () => void }): void {
    toast = { id: ++toastCounter, text: text, action: action }
    if (toastTimer !== undefined) clearTimeout(toastTimer)
    toastTimer = window.setTimeout(function () {
      toast = undefined
      render()
    }, TOAST_MS)
    render()
  }

  function showStrip(markedCount: number, profile: string | undefined): void {
    strip = { id: ++stripCounter, markedCount: markedCount, profile: profile, folding: false }
    if (stripTimer !== undefined) clearTimeout(stripTimer)
    stripTimer = window.setTimeout(function () {
      if (strip) strip.folding = true
      render()
      stripTimer = window.setTimeout(function () {
        strip = undefined
        render()
      }, STRIP_FOLD_MS)
    }, STRIP_VISIBLE_MS)
  }

  function fail(error: unknown): void {
    showStatus((error ? (error as Error).message : '') || 'Error desconocido', 'error')
    render()
  }

  function onState(next: FlowState): void {
    const wasWaiting = isWaiting(current)
    current = next
    const now = Date.now()
    if (!isWaiting(next) || !wasWaiting) waitingScreen = undefined
    if (isWaiting(next)) {
      if (!wasWaiting) {
        waiting = beginWaiting()
        askingCancel = false
        cancelling = false
        waitingSignature = ''
      }
      if (next.phase === 'analyzing') waiting = recordProgress(waiting, next.progress, now)
      if (next.phase === 'marking') {
        if (next.marking) {
          if (!waiting.marking || waiting.marking.current.id !== next.marking.current.id) waiting = recordMarking(waiting, next.marking.current, next.marking.total)
        } else if (waiting.stage === 'analyzing') waiting = enterLocating(waiting)
      }
      waiting = { ...waiting, profile: next.profile }
    }
    if (next.phase !== 'done') freshHandled = false
    if (next.phase === 'done' && next.fresh && !freshHandled) {
      freshHandled = true
      filter = 'all'
      let marked = 0
      for (let i = 0; i < next.items.length; i++) if ((next.items[i] as { status: string }).status !== 'failed') marked++
      showStrip(marked, next.profile)
      const text = applyStatusMessage(next.items, !!next.selection)
      showStatus(text, marked > 0 ? 'success' : 'error')
      if (hadReview) showToast(NEW_REVIEW_MESSAGE)
      hadReview = false
    }
    render()
  }

  function isWaiting(state: FlowState): boolean {
    return state.phase === 'analyzing' || state.phase === 'marking'
  }

  function analyze(): void {
    if (current.phase === 'checking' || isWaiting(current)) return
    heroNote = undefined
    hadReview = current.items.length > 0
    for (const id in resolving) delete resolving[id]
    queue = queue.then(function () {
      try {
        return getFlow().analyze(env.prefs.profile())
      } catch (error) {
        onState({ phase: 'error', message: (error as Error).message, items: [] })
        return undefined
      }
    })
  }

  function retryQuery(): void {
    getFlow().retryQuery().then(undefined, fail)
  }

  function resolve(id: string, action: 'accept' | 'reject'): void {
    if (resolving[id]) return
    resolving[id] = true
    resolvingCount++
    delete resolutionNotes[id]
    delete navigationNotes[id]
    const comment = (feedbackComments[id] || '').replace(/^\s+|\s+$/g, '')
    delete feedbackOpen[id]
    delete feedbackComments[id]
    if (wordSlowTimer === undefined) {
      wordSlowTimer = window.setTimeout(function () {
        wordSlow = resolvingCount > 0
        render()
      }, WORD_SLOW_MS)
    }
    render()
    queue = queue.then(function () {
      return getFlow().resolve(id, action, comment || undefined).then(undefined, function (error: unknown) {
        const name = error ? (error as Error).name : ''
        resolutionNotes[id] = name === 'TargetNotFound' ? '(aplicación falló)' : '(no se pudo resolver; reintentá)'
        if (name !== 'TargetNotFound') showStatus((error ? (error as Error).message : '') || 'Error desconocido al resolver sugerencia', 'error')
      })
    }).then(function () {
      delete resolving[id]
      resolvingCount--
      if (resolvingCount === 0) {
        if (wordSlowTimer !== undefined) clearTimeout(wordSlowTimer)
        wordSlowTimer = undefined
        wordSlow = false
      }
      render()
    })
  }

  function discard(ids: string[]): void {
    if (ids.length === 0) return
    const undo = getFlow().discardFailed(ids)
    showToast(discardToastMessage(ids.length), {
      label: 'Deshacer',
      run: function () {
        undo()
        toast = undefined
        render()
      }
    })
  }

  function failedIds(): string[] {
    const ids: string[] = []
    for (let i = 0; i < current.items.length; i++) {
      const item = current.items[i] as FlowState['items'][number]
      if (item.status === 'failed') ids.push(item.suggestion.id)
    }
    return ids
  }

  function openSettings(): void {
    view = 'settings'
    saved = { correctionInstructions: savedInstructions, profile: env.prefs.profile(), reportApplyFailures: env.prefs.reportApplyFailures(), insertWordComments: env.prefs.insertWordComments() }
    draft = copyValues(saved)
    saveError = ''
    memoryStep = 'idle'
    render()
    loadPreferences(true)
  }

  function loadPreferences(refreshDraft: boolean): void {
    let hub: Hub
    try {
      hub = env.hub()
    } catch (error) {
      return
    }
    hub.preferences().then(function (preferences) {
      savedInstructions = preferences.correctionInstructions
      maxLength = preferences.correctionInstructionsMaxLength || CORRECTION_INSTRUCTIONS_MAX_LENGTH
      if (refreshDraft && view === 'settings') {
        const untouched = normalizeInstructions(draft.correctionInstructions) === normalizeInstructions(saved.correctionInstructions)
        saved.correctionInstructions = savedInstructions
        if (untouched) draft.correctionInstructions = savedInstructions
        render()
      }
    }, function () {
      // The instructions field stays empty: a failed load says nothing (main add-in).
    })
  }

  function save(): void {
    if (saving) return
    saving = true
    saveError = ''
    render()
    const changed = normalizeInstructions(draft.correctionInstructions) !== normalizeInstructions(saved.correctionInstructions)
    let request: Promise<string | null>
    try {
      request = changed ? env.hub().savePreferences(normalizeInstructions(draft.correctionInstructions)).then(function (result) { return result.correctionInstructions }) : Promise.resolve(saved.correctionInstructions)
    } catch (error) {
      request = Promise.reject(error)
    }
    request.then(function (instructions) {
      env.prefs.save({ profile: draft.profile, reportApplyFailures: draft.reportApplyFailures, insertWordComments: draft.insertWordComments })
      savedInstructions = instructions
      saved = copyValues(draft)
      saved.correctionInstructions = instructions
      draft = copyValues(saved)
      saving = false
      showStatus(SETTINGS_SAVED_MESSAGE, 'success')
      render()
    }, function (error: unknown) {
      saving = false
      saveError = saveFailureMessage(error)
      render()
    })
  }

  function clearMemory(): void {
    memoryStep = 'clearing'
    render()
    getFlow().clearLedger().then(function () {
      memoryStep = 'cleared'
      render()
    }, function () {
      memoryStep = 'failed'
      render()
    })
  }

  function closeReview(): void {
    dialog = false
    getFlow().clearLedger().then(function () {
      heroNote = REVIEW_CLOSED_MESSAGE
      render()
    }, fail)
    render()
  }

  const handlers = {
    onFilter: function (next: Filter): void { filter = next; render() },
    onNavigate: function (id: string): void {
      delete navigationNotes[id]
      getFlow().reveal(id).then(undefined, function () {
        navigationNotes[id] = NAVIGATION_NOTE
        render()
      })
    },
    onResolve: resolve,
    onToggleFeedback: function (id: string): void {
      if (feedbackOpen[id]) delete feedbackOpen[id]
      else feedbackOpen[id] = true
      render()
    },
    onFeedbackInput: function (id: string, text: string): void { feedbackComments[id] = text },
    onDiscard: function (id: string): void { discard([id]) },
    onDiscardAll: function (): void { discard(failedIds()) }
  }

  function statusBarNode(): HTMLElement | undefined {
    if (!status) return undefined
    const bar = el('div', 'statusbar statusbar-' + status.type, status.text)
    bar.setAttribute('role', status.type === 'error' ? 'alert' : 'status')
    return bar
  }

  function confirmCancel(): void {
    cancelling = true
    render()
    getFlow().cancel().then(function () {
      cancelling = false
      askingCancel = false
      showStatus('Análisis cancelado en backend.', 'success')
      render()
    }, function (error: unknown) {
      cancelling = false
      askingCancel = false
      showStatus('No se pudo cancelar el análisis: ' + ((error ? (error as Error).message : '') || 'error desconocido'), 'error')
      render()
    })
  }

  function waitingProps(): WaitingProps {
    const waitingView = deriveWaitingView(waiting, Date.now())
    waitingSignature = JSON.stringify(waitingView) + askingCancel + cancelling
    return {
      view: waitingView,
      documentTitle: env.documentTitle(),
      instructionsExcerpt: instructionsExcerpt(savedInstructions),
      stage: waiting.stage,
      motion: motionOf(waiting),
      askingCancel: askingCancel,
      cancelling: cancelling,
      onAskCancel: function () { askingCancel = true; render() },
      onKeepWaiting: function () { askingCancel = false; render() },
      onConfirmCancel: confirmCancel
    }
  }

  function body(): HTMLElement {
    const node = el('div', 'view')
    if (restoring) {
      node.appendChild(restoringSkeleton())
      return node
    }
    if (view === 'settings') {
      const bar = statusBarNode()
      if (bar) node.appendChild(bar)
      node.appendChild(
        renderSettings({
          draft: draft,
          saved: saved,
          maxLength: maxLength,
          saving: saving,
          error: saveError,
          memory: { step: memoryStep, hasPending: hasPending(), hasReview: current.items.length > 0 },
          onBack: function () { view = 'main'; render() },
          onSave: save,
          onClearAsk: function () { memoryStep = 'confirming'; render() },
          onClearCancel: function () { memoryStep = 'idle'; render() },
          onClearConfirm: clearMemory
        })
      )
      return node
    }
    const state = current
    if (state.phase === 'idle' || state.phase === 'checking') {
      node.appendChild(idleHero({ note: heroNote, selection: selection, busy: state.phase === 'checking', onAnalyze: analyze }))
    } else if (state.phase === 'not-ready' || state.phase === 'error') {
      node.appendChild(
        errorHero({
          message: state.message || (state.phase === 'not-ready' ? 'Stylistic Hub no está listo.' : 'Error desconocido'),
          retryQuery: state.retry === 'query',
          selection: selection,
          onRetry: state.retry === 'query' ? retryQuery : analyze
        })
      )
    } else if (isWaiting(state)) {
      if (!waitingScreen) waitingScreen = createWaitingScreen()
      waitingScreen.update(waitingProps())
      node.appendChild(waitingScreen.node)
    } else {
      const stripPlayed = !!strip && stripPlayedId === strip.id
      if (strip) stripPlayedId = strip.id
      node.appendChild(analyzeButton(false, analyze))
      if (selection) node.appendChild(selectionPreview(selection.count, selection.text))
      node.appendChild(
        renderResults(
          {
            state: state,
            filter: filter,
            resolving: resolving,
            navigationNotes: navigationNotes,
            resolutionNotes: resolutionNotes,
            feedbackOpen: feedbackOpen,
            feedbackComments: feedbackComments,
            strip: strip,
            stripPlayed: stripPlayed,
            wordSlow: wordSlow,
            trackedNotice: TRACKED_NOTICE
          },
          handlers
        )
      )
    }
    // The main add-in puts its status bar after the screen it belongs to.
    const bar = statusBarNode()
    if (bar) node.appendChild(bar)
    return node
  }

  function hasPending(): boolean {
    for (let i = 0; i < current.items.length; i++) if ((current.items[i] as { status: string }).status === 'marked') return true
    return false
  }

  function footer(): HTMLElement | undefined {
    if (restoring || view !== 'main') return undefined
    const bar = el('div', 'footer')
    const left = el('div', 'footer-left')
    if (current.phase === 'done' && isReviewFinished(current.items, resolving)) {
      left.appendChild(el('span', 'footer-finished', 'Revisión terminada'))
      left.appendChild(button({ label: 'Cerrar revisión', className: 'btn-small', onClick: function () { dialog = true; render() } }))
    }
    bar.appendChild(left)
    const gear = button({ ariaLabel: 'Settings', className: 'btn-subtle btn-icon', icon: icon('settings', 20), onClick: openSettings })
    gear.setAttribute('title', 'Settings')
    bar.appendChild(gear)
    return bar
  }

  function toastNode(): HTMLElement | undefined {
    if (!toast) return undefined
    const node = el('div', 'toast')
    node.setAttribute('role', 'status')
    node.appendChild(el('span', undefined, toast.text))
    const action = toast.action
    if (action) node.appendChild(button({ label: action.label, className: 'btn-small', onClick: action.run }))
    return node
  }

  function overlays(app: HTMLElement): HTMLElement | undefined {
    const note = toastNode()
    if (note) app.appendChild(note)
    if (dialog) {
      const backdrop = el('div', 'backdrop')
      backdrop.addEventListener('click', function () { dialog = false; render() })
      app.appendChild(backdrop)
      const box = el('div', 'dialog')
      box.setAttribute('role', 'dialog')
      box.setAttribute('aria-modal', 'true')
      box.setAttribute('aria-labelledby', 'dialog-title')
      const title = el('h2', 'dialog-title', '¿Cerrar la revisión?')
      title.id = 'dialog-title'
      box.appendChild(title)
      box.appendChild(el('p', 'dialog-text', 'Se borra el historial de tarjetas de este documento y el panel vuelve a empezar.'))
      box.appendChild(el('p', 'dialog-text', 'Tu texto, los cambios marcados y los comentarios de Word no se tocan.'))
      const actions = el('div', 'dialog-actions')
      actions.appendChild(button({ label: 'Cancelar', onClick: function () { dialog = false; render() } }))
      actions.appendChild(button({ label: 'Cerrar revisión', className: 'btn-primary', onClick: closeReview }))
      box.appendChild(actions)
      app.appendChild(box)
      const first = box.querySelector('button') as HTMLElement | null
      if (first) first.focus()
    }
    return note
  }

  /**
   * While the waiting screen stays on screen it is patched in place and the frame is left alone: a css animation
   * restarts when its element is put back in the document, so redrawing the screen would freeze the motion. Only the
   * status bar and the toast, which can change meanwhile, are swapped.
   */
  function patchWaiting(): boolean {
    const d = drawn
    if (!d || !waitingScreen || !isWaiting(current) || view !== 'main' || restoring || dialog || !root.contains(waitingScreen.node)) return false
    waitingScreen.update(waitingProps())
    if (d.status !== status) {
      if (d.statusNode && d.statusNode.parentNode) d.statusNode.parentNode.removeChild(d.statusNode)
      d.statusNode = statusBarNode()
      if (d.statusNode) d.view.appendChild(d.statusNode)
      d.status = status
    }
    if (d.toast !== toast) {
      if (d.toastNode && d.toastNode.parentNode) d.toastNode.parentNode.removeChild(d.toastNode)
      d.toastNode = toastNode()
      if (d.toastNode) d.app.appendChild(d.toastNode)
      d.toast = toast
    }
    return true
  }

  /**
   * Trident does not size a scrolling flex child from its parent, so the body gets an explicit height: the pane
   * minus the footer. The settings body (under its fixed header) gets one too.
   */
  function fitBody(): void {
    const content = root.querySelector('.app-body') as HTMLElement | null
    if (!content) return
    const foot = root.querySelector('.footer') as HTMLElement | null
    // The app container's own inner height (the footer is fully visible within it), less the footer's outer height.
    // The body is border-box, so its 20 px top padding is inside the height.
    const app = root.querySelector('.app') as HTMLElement | null
    const total = app ? app.clientHeight : 0
    const height = Math.floor(total) - (foot ? Math.ceil(foot.getBoundingClientRect().height) : 0)
    if (height <= 0) return
    content.style.height = height + 'px'
    content.style.flex = '0 0 auto'
    const sb = content.querySelector('.settings-body') as HTMLElement | null
    const head = content.querySelector('.settings-head') as HTMLElement | null
    if (sb && head) sb.style.height = Math.max(0, height - 20 - head.offsetHeight) + 'px'
    // Results: what sits above the list (button, selection chip, chips) and below it (status bar) stays out of the
    // scroll, so the list gets whatever height is left.
    const list = content.querySelector('.results-scroll') as HTMLElement | null
    if (list) {
      const bodyTop = content.getBoundingClientRect().top
      const listTop = list.getBoundingClientRect().top
      let below = 0
      for (let n = list.parentNode && (list.parentNode as HTMLElement).nextSibling; n; n = n.nextSibling) {
        if (n.nodeType === 1) below += Math.ceil((n as HTMLElement).getBoundingClientRect().height) + 8
      }
      list.style.height = Math.max(0, Math.floor(height - (listTop - bodyTop) - below)) + 'px'
    }
  }

  function render(): void {
    if (patchWaiting()) return
    const old = root.querySelector('.app-body') as HTMLElement | null
    const oldList = root.querySelector('.results-scroll') as HTMLElement | null
    const scroll = old ? old.scrollTop : 0
    const listScroll = oldList ? oldList.scrollTop : 0
    clear(root)
    const app = el('div', 'app')
    const viewNode = body()
    // Settings and results keep a fixed top part; only their own list scrolls, so the body itself does not.
    const split = view === 'settings' ? ' app-body-settings' : viewNode.querySelector('.results-scroll') ? ' app-body-split' : ''
    const content = el('div', 'app-body' + split)
    content.appendChild(viewNode)
    app.appendChild(content)
    const foot = footer()
    if (foot) app.appendChild(foot)
    const toastShown = overlays(app)
    root.appendChild(app)
    if (split) {
      // The body is fixed: only the list inside it scrolls. Trident can still scroll an overflow:hidden box to reveal
      // a focused field, which pushes the header out of view, so any such scroll is undone.
      content.addEventListener('scroll', function () { if (content.scrollTop !== 0) content.scrollTop = 0 })
    } else {
      content.scrollTop = scroll
    }
    fitBody()
    const list = viewNode.querySelector('.results-scroll') as HTMLElement | null
    if (list) list.scrollTop = listScroll
    const statusShown = viewNode.querySelector('.statusbar') as HTMLElement | null
    drawn = { app: app, view: viewNode, status: status, statusNode: statusShown || undefined, toast: toast, toastNode: toastShown }
    // The stage is measured once it is in the document.
    if (waitingScreen && root.contains(waitingScreen.node)) waitingScreen.fit()
  }

  // The dialog traps the keyboard: Esc closes it.
  document.addEventListener('keydown', function (event) {
    if (event.keyCode === 27 && dialog) {
      dialog = false
      render()
    }
  })

  // The waiting screen is patched when what it shows changes; the quill and the page move by css alone.
  window.setInterval(function () {
    if (!isWaiting(current) || view !== 'main') return
    const signature = JSON.stringify(deriveWaitingView(waiting, Date.now())) + askingCancel + cancelling
    if (signature !== waitingSignature) render()
  }, 400)
  window.addEventListener('resize', function () {
    fitBody()
    if (waitingScreen) waitingScreen.fit()
  })

  env.watchSelection(function (text) {
    // Word reports selection events that change nothing; redrawing for them would replay the entrance animations.
    const changed = text !== lastSelectionText
    lastSelectionText = text
    selection = text.replace(/\s/g, '') === '' ? undefined : { count: text.length, text: text }
    if (!restoring && view === 'main' && !isWaiting(current) && changed) render()
  })

  render()
  let ready: Promise<boolean>
  try {
    ready = getFlow().restore()
  } catch (error) {
    ready = Promise.resolve(false)
  }
  ready.then(undefined, function () { return false }).then(function () {
    restoring = false
    render()
  })
  loadPreferences(false)
}

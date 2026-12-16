// The analysis flow of the pane. Every dependency comes in through `Ports`, so it runs under test with fakes;
// there is no DOM here. Stages: check the hub, read the document, send it, poll, place the suggestions, mark them.
import { addressSuggestions } from './domain/address'
import { buildAnalysisText } from './domain/analysisText'
import { splitText } from './domain/chunker'
import { collectSuggestions, describeFailures, describeNoSuggestionsReason, HUB_NOT_READY_MESSAGE, userMessage } from './domain/analysis'
import { buildStylisticCommentContent } from './domain/comment'
import { buildApplyFailureBody } from './domain/diagnostics'
import type { DiagnosticsContext } from './domain/diagnostics'
import { discard, parseLedger, reconcile, recordAnalysis, recordResolution, recordResolutionRequest, reinstate, serializeLedger } from './domain/ledger'
import type { DiscardedEntry, LedgerEntry } from './domain/ledger'
import { describeApplyError, PARAGRAPH_CHANGED_MESSAGE } from './domain/failure'
import { resolveSubtype } from './domain/subtype'
import type { Suggestion } from './domain/suggestion'
import type { AnalysisProfileId, Hub, HubAnalysis } from './hub'
import type { Change, Target } from './word'
import type { Meta } from '../lib/revise'

export const EMPTY_DOCUMENT_MESSAGE = 'El documento está vacío. Escribe algo primero.'
export const POLL_FAILED_MESSAGE = 'La consulta del análisis falló localmente: {message}. Reintentá la consulta.'
export const RETRY_FAILED_MESSAGE = 'La consulta volvió a fallar localmente: {message}. Puedes reintentar otra vez.'
export const TRACKED_MESSAGE =
  'El documento tiene activado el control de cambios: acepta o rechaza este cambio desde la pestaña Revisar de Word.'
const POLL_INTERVAL_MS = 1000
const AUTHOR = 'Stylistic'

export type Phase = 'idle' | 'checking' | 'not-ready' | 'analyzing' | 'marking' | 'done' | 'error'
export const RESOLVED_OUTSIDE_NOTE = 'Resuelta fuera de Stylistic.'

export type ItemStatus = 'pending' | 'marked' | 'failed' | 'accepted' | 'rejected' | 'closed'

export interface Item {
  suggestion: Suggestion
  status: ItemStatus
  /** Why it failed: an addressing reason, `paragraph-changed`, or what `apply` rejected with (see domain/failure). */
  reason?: string
  /** The failure's own message, shown when the reason has no fixed text. */
  message?: string
  /** Whether a not-found was a missing context or a missing anchor. */
  stage?: 'context' | 'anchor'
  target?: Target
  tag: string
}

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

/** Whether the pane may accept or reject this item itself. */
export function canResolve(state: FlowState, item: Item): boolean {
  return !state.tracked && item.status === 'marked'
}

function isOpen(entry: LedgerEntry): boolean {
  return entry.review.kind === 'pending' || entry.review.kind === 'resolution-requested'
}

/** The card a ledger entry stands for: the one the review had when it was last seen. */
function itemOf(entry: LedgerEntry): Item {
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

function tagOf(suggestion: Suggestion): string {
  return 'stylistic:' + (suggestion.type === 'comment-only' ? 'comment-only' : 'track-change') + ':' + suggestion.id
}

export function createFlow(ports: Ports): Flow {
  let state: FlowState = { phase: 'idle', items: [] }
  let analysisId: string | undefined
  let selection = false
  let profile: string | undefined
  let chunkErrors = 0
  let fresh = false
  /** The user cancelled while the changes were being marked: the ones already in the document stay. */
  let stopMarking = false
  let marking: { current: Suggestion; total: number } | undefined
  let ledger: LedgerEntry[] = []
  let ledgerBlocked = false
  /** What a retried query needs of the run it asks for: the text that was sent and where it sat. */
  let retained: { id: string; paragraphs: string[]; analysis: ReturnType<typeof buildAnalysisText>; offset: number; documentId: string } | undefined

  function publish(next: FlowState): void {
    state = next
    const items: Item[] = []
    for (let i = 0; i < state.items.length; i++) {
      const item = state.items[i] as Item
      const copy: Item = { suggestion: item.suggestion, status: item.status, tag: item.tag }
      if (item.reason !== undefined) copy.reason = item.reason
      if (item.message !== undefined) copy.message = item.message
      if (item.stage !== undefined) copy.stage = item.stage
      if (item.target) copy.target = item.target
      items.push(copy)
    }
    const copy: FlowState = { phase: state.phase, items: items }
    if (state.message !== undefined) copy.message = state.message
    if (state.progress) copy.progress = state.progress
    if (state.retry) copy.retry = state.retry
    if (state.phase === 'marking' && marking) copy.marking = marking
    if (selection) copy.selection = true
    if (state.phase === 'done' || state.phase === 'marking') {
      if (profile) copy.profile = profile
      if (chunkErrors > 0) copy.chunkErrors = chunkErrors
      if (fresh && state.phase === 'done') copy.fresh = true
    }
    if (state.tracked !== undefined) copy.tracked = state.tracked
    ports.onState(copy)
  }

  /** Writes the ledger back; the review is still usable when this fails, so it never rejects. */
  function persist(): Promise<void> {
    if (ledgerBlocked) return Promise.resolve()
    return ports.ledger.save(serializeLedger(ledger)).then(undefined, function () {
      // A ledger that cannot be written only costs the restore on reopening.
    })
  }

  function find(suggestionId: string): Item | undefined {
    for (let i = 0; i < state.items.length; i++) {
      if ((state.items[i] as Item).suggestion.id === suggestionId) return state.items[i]
    }
    return undefined
  }

  /** Polls until the analysis stops running. */
  function settle(snapshot: HubAnalysis): Promise<HubAnalysis> {
    if (snapshot.status !== 'running') return Promise.resolve(snapshot)
    publish({ phase: 'analyzing', items: [], progress: snapshot.progress || undefined })
    return ports
      .wait(POLL_INTERVAL_MS)
      .then(function () {
        return ports.hub.poll(snapshot.id)
      })
      .then(settle)
  }

  /** Records the finished analysis in the ledger: what the document will show again when it is reopened. */
  function remember(id: string, items: Item[], tracked: boolean): Promise<void> {
    ledger = recordAnalysis(ledger, {
      analysisId: id,
      isSelection: selection,
      recordedAt: ports.now().toISOString(),
      tracked: tracked,
      suggestions: items.map(function (item) {
        const entry: { suggestion: Suggestion; target?: Item['target']; failure?: { reason: string; message: string; stage?: 'context' | 'anchor' } } = { suggestion: item.suggestion }
        if (item.status === 'failed') {
          entry.failure = { reason: item.reason || 'command-error', message: item.message || '' }
          if (item.stage) entry.failure.stage = item.stage
        } else if (item.target) {
          entry.target = item.target
        }
        return entry
      })
    })
    return persist()
  }

  /** `offset` is the document index of the first paragraph that was analysed: placements count from it. */
  /** Tells the hub's diagnostics log about the suggestions that did not reach the document, if the user lets it. */
  function reportFailures(documentId: string, items: Item[], appliedBefore: { [id: string]: string[] }): void {
    if (!ports.settings().reportApplyFailures) return
    const context = ports.diagnostics()
    for (let i = 0; i < items.length; i++) {
      const item = items[i] as Item
      if (item.status !== 'failed') continue
      const body = buildApplyFailureBody(
        { suggestionId: item.suggestion.id, reason: item.reason || '', stage: item.stage, message: item.message || '', appliedBefore: appliedBefore[item.suggestion.id] },
        documentId,
        context
      )
      if (body) void ports.hub.reportApplyFailure(body)
    }
  }

  /** `offset` is the document index of the first paragraph that was analysed: placements count from it. */
  function mark(
    paragraphs: string[],
    analysis: ReturnType<typeof buildAnalysisText>,
    offset: number,
    documentId: string,
    result: HubAnalysis
  ): Promise<void> {
    const appliedBefore: { [id: string]: string[] } = {}
    const applied: string[] = []
    const suggestions: Suggestion[] = collectSuggestions(result.chunks)
    profile = result.profile
    chunkErrors = describeFailures(result.chunks).length
    fresh = true
    const items: Item[] = []
    const byId: { [id: string]: Item } = {}
    for (let i = 0; i < suggestions.length; i++) {
      const suggestion = suggestions[i] as Suggestion
      const item: Item = { suggestion: suggestion, status: 'pending', tag: tagOf(suggestion) }
      items.push(item)
      byId[suggestion.id] = item
    }
    const addressed = addressSuggestions(analysis, suggestions)
    for (let f = 0; f < addressed.failures.length; f++) {
      const failure = addressed.failures[f] as (typeof addressed.failures)[number]
      const item = byId[failure.suggestionId] as Item
      item.status = 'failed'
      item.reason = failure.reason
      item.message = failure.message
      if (failure.stage) item.stage = failure.stage
    }
    const work: { item: Item; paragraph: number; offset: number }[] = []
    for (let p = 0; p < addressed.placed.length; p++) {
      const placement = addressed.placed[p] as (typeof addressed.placed)[number]
      const item = byId[placement.suggestionId] as Item
      item.target = {
        paragraph: placement.paragraph + offset,
        text: placement.targetText,
        occurrence: placement.occurrence,
        occurrences: placement.occurrences
      }
      work.push({ item: item, paragraph: placement.paragraph + offset, offset: placement.offset })
    }
    work.sort(function (a, b) {
      return a.paragraph !== b.paragraph ? a.paragraph - b.paragraph : b.offset - a.offset
    })
    marking = undefined
    state = { phase: 'marking', items: items }
    publish(state)
    if (work.length === 0) {
      publish({ phase: 'done', items: items })
      reportFailures(documentId, items, appliedBefore)
      return remember(result.id, items, false)
    }

    return ports.isTrackingOn().then(function (tracked) {
      state.tracked = tracked
      publish(state)
      return ports.readDocument().then(function (now) {
        let chain: Promise<void> = Promise.resolve()
        work.forEach(function (entry) {
          chain = chain.then(function () {
            if (stopMarking) return
            const item = entry.item
            marking = { current: item.suggestion, total: work.length }
            publish(state)
            const current = now[entry.paragraph]
            if (!current || current.text !== paragraphs[entry.paragraph]) {
              item.status = 'failed'
              item.reason = 'paragraph-changed'
              item.message = PARAGRAPH_CHANGED_MESSAGE
              appliedBefore[item.suggestion.id] = applied.slice()
              publish(state)
              return
            }
            const subtype = resolveSubtype(item.suggestion)
            const change: Change = {
              kind: subtype.kind,
              tag: item.tag
            }
            if (ports.settings().insertWordComments) change.comment = buildStylisticCommentContent(item.suggestion.category, item.suggestion.justification)
            if (subtype.kind === 'replace') change.text = subtype.text
            const meta: Meta = { author: AUTHOR, date: ports.now().toISOString() }
            return ports.apply(item.target as Target, change, meta, tracked).then(
              function () {
                item.status = 'marked'
                applied.push(item.suggestion.id)
                publish(state)
              },
              function (error: Error) {
                item.status = 'failed'
                const described = describeApplyError(error)
                item.reason = described.reason
                item.message = described.message
                appliedBefore[item.suggestion.id] = applied.slice()
                publish(state)
              }
            )
          })
        })
        return chain.then(function () {
          if (stopMarking) {
            for (let i = items.length - 1; i >= 0; i--) if ((items[i] as Item).status === 'pending') items.splice(i, 1)
            state.items = items
          }
          state.phase = 'done'
          publish(state)
          reportFailures(documentId, items, appliedBefore)
          return remember(result.id, items, !!state.tracked)
        })
      })
    })
  }

  /** Polls the run to its end, then marks it. A failing poll keeps the run so its query can be retried. */
  function conclude(kept: NonNullable<typeof retained>, snapshot: HubAnalysis, failedMessage: string): Promise<void> {
    return settle(snapshot).then(
      function (result) {
        if (result.status === 'canceled') {
          publish({ phase: 'idle', items: [] })
          return
        }
        // As the main add-in does: an analysis that gave suggestions is marked even when a chunk failed;
        // one that gave none says why (the chunks' causes) or that nothing was found.
        if (collectSuggestions(result.chunks).length === 0 && describeFailures(result.chunks).length > 0) {
          publish({ phase: 'error', message: describeNoSuggestionsReason(describeFailures(result.chunks)), items: [] })
          return
        }
        return mark(kept.paragraphs, kept.analysis, kept.offset, kept.documentId, result)
      },
      function (error: unknown) {
        publish({ phase: 'error', message: failedMessage.replace('{message}', userMessage(error)), retry: 'query', items: [] })
      }
    )
  }

  function run(genre: AnalysisProfileId): Promise<void> {
    return ports.readDocument().then(function (source) {
      return ports.readSelection().then(function (scope) {
        return analyse(genre, source, scope)
      })
    })
  }

  /** Sends the analysed text (the whole body or the selection's paragraphs) and follows the run to its end. */
  function analyse(
    genre: AnalysisProfileId,
    source: { text: string; indented: boolean }[],
    scope: { first: number; count: number } | undefined
  ): Promise<void> {
    selection = !!scope
    const offset = scope ? scope.first : 0
    const analysis = buildAnalysisText(scope ? source.slice(scope.first, scope.first + scope.count) : source)
    const chunks = splitText(analysis.text)
    if (chunks.length === 0) {
      publish({ phase: 'error', message: EMPTY_DOCUMENT_MESSAGE, items: [] })
      return Promise.resolve()
    }
    const paragraphs: string[] = []
    for (let i = 0; i < source.length; i++) paragraphs.push((source[i] as { text: string }).text)
    return ports.documentId().then(function (documentId) {
      const body: { genre: AnalysisProfileId; title?: string; chunks: { id: string; text: string }[] } = { genre: genre, chunks: chunks }
      const title = ports.documentTitle()
      if (title !== undefined) body.title = title
      publish({ phase: 'analyzing', items: [] })
      return ports.hub
        .start(documentId, body)
        .then(undefined, function (error: unknown) {
          throw new Error('No se pudo iniciar el análisis: ' + (userMessage(error).replace(/^\s+|\s+$/g, '') || 'error desconocido'))
        })
        .then(function (started) {
          analysisId = started.id
          retained = { id: started.id, paragraphs: paragraphs, analysis: analysis, offset: offset, documentId: documentId }
          return conclude(retained, started, POLL_FAILED_MESSAGE)
        })
    })
  }

  return {
    analyze: function (genre) {
      analysisId = undefined
      retained = undefined
      selection = false
      stopMarking = false
      publish({ phase: 'checking', items: [] })
      return ports.hub
        .status()
        .then(function (status) {
          if (!status.ready) {
            publish({ phase: 'not-ready', message: status.reason || HUB_NOT_READY_MESSAGE, items: [] })
            return
          }
          return run(genre)
        })
        .then(undefined, function (error: unknown) {
          publish({ phase: 'error', message: userMessage(error) || 'Error desconocido', items: [] })
        })
    },
    restore: function () {
      return ports.ledger.load().then(function (text) {
        const loaded = parseLedger(text)
        // A ledger of another version or one that cannot be read is never overwritten: the review starts empty.
        if (loaded.status === 'unsupported' || loaded.status === 'unreadable') ledgerBlocked = true
        if (loaded.status !== 'loaded') return false
        return ports.ledger.tags().then(function (tags) {
          const present: { [id: string]: boolean } = {}
          for (let i = 0; i < tags.length; i++) {
            const m = /^stylistic:(?:track-change|comment-only):(.+)$/.exec(tags[i] as string)
            if (m) present[m[1] as string] = true
          }
          const settled = reconcile(loaded.snapshot.entries, present)
          ledger = settled.entries
          if (ledger.length === 0) return false
          if (settled.changed) void persist()
          const items = ledger.map(itemOf)
          let tracked = false
          for (let i = 0; i < ledger.length; i++) if ((ledger[i] as LedgerEntry).tracked && isOpen(ledger[i] as LedgerEntry)) tracked = true
          selection = (ledger[ledger.length - 1] as LedgerEntry).isSelection
          profile = undefined
          chunkErrors = 0
          fresh = false
          publish({ phase: 'done', items: items, tracked: tracked })
          return true
        })
      }, function () {
        return false
      })
    },
    clearLedger: function () {
      ledger = []
      selection = false
      fresh = false
      publish({ phase: 'idle', items: [] })
      return persist()
    },
    discardFailed: function (ids) {
      const result = discard(ledger, ids)
      ledger = result.entries
      const dropped: DiscardedEntry[] = result.discarded
      const gone: { [id: string]: boolean } = {}
      for (let i = 0; i < dropped.length; i++) gone[(dropped[i] as DiscardedEntry).entry.suggestion.id] = true
      const before = state.items.slice()
      publish({ ...state, items: state.items.filter(function (item) { return !gone[item.suggestion.id] }) })
      void persist()
      return function () {
        ledger = reinstate(ledger, dropped)
        const now: { [id: string]: boolean } = {}
        for (let i = 0; i < state.items.length; i++) now[(state.items[i] as Item).suggestion.id] = true
        publish({ ...state, items: before.filter(function (item) { return gone[item.suggestion.id] || now[item.suggestion.id] }) })
        void persist()
      }
    },
    retryQuery: function () {
      const kept = retained
      if (!kept) return Promise.resolve()
      publish({ phase: 'analyzing', items: [] })
      return ports.hub
        .poll(kept.id)
        .then(function (snapshot) {
          return conclude(kept, snapshot, RETRY_FAILED_MESSAGE)
        }, function (error: unknown) {
          publish({ phase: 'error', message: RETRY_FAILED_MESSAGE.replace('{message}', userMessage(error)), retry: 'query', items: [] })
        })
        .then(undefined, function (error: unknown) {
          publish({ phase: 'error', message: userMessage(error) || 'Error desconocido', items: [] })
        })
    },
    cancel: function () {
      if (state.phase === 'marking') {
        stopMarking = true
        return Promise.resolve()
      }
      if (!analysisId) return Promise.resolve()
      return ports.hub.cancel(analysisId)
    },
    resolve: function (suggestionId, action, comment) {
      if (state.tracked) return Promise.reject(new Error(TRACKED_MESSAGE))
      const item = find(suggestionId)
      if (!item || !canResolve(state, item)) return Promise.reject(new Error('Este cambio ya no se puede aceptar ni rechazar desde el panel.'))
      ledger = recordResolutionRequest(ledger, suggestionId, action)
      return persist().then(function () {
        return ports.resolveChange(item.tag, action)
      }).then(function () {
        item.status = action === 'accept' ? 'accepted' : 'rejected'
        publish(state)
        ledger = recordResolution(ledger, suggestionId, action, action === 'accept' ? 'accepted' : 'rejected')
        void persist()
        return ports.hub.feedback(suggestionId, action, comment).then(undefined, function () {
          // Feedback never undoes a resolved change.
        })
      })
    },
    reveal: function (suggestionId) {
      const item = find(suggestionId)
      if (!item || !item.target) return Promise.resolve()
      // With Track Changes on there is no tagged control, and Word's search skips the text it now shows as
      // deleted: a replacement is found by its new text (its first hit in the paragraph).
      const subtype = resolveSubtype(item.suggestion)
      if (state.tracked && item.status === 'marked' && subtype.kind === 'replace' && subtype.text) {
        return ports.reveal(item.tag, { paragraph: item.target.paragraph, text: subtype.text, occurrence: 0 })
      }
      return ports.reveal(item.tag, item.target)
    }
  }
}

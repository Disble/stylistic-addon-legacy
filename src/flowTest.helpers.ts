import type { FlowState, Ports } from './flow.types'
import type { HubAnalysis } from './hub.types'
import type { ApplyFailureBody, HubChunk, HubSuggestion } from './domain/hubWire.types'
import { PARAGRAPHS } from './flowTest.constants'
import type { Setup } from './flowTest.types'

/** Builds a suggestion for the tests. */
export function suggestion(id: string, context: string, anchor: string, suggestedText?: string): HubSuggestion {
  const base: HubSuggestion = {
    id: id,
    context: context,
    anchor: anchor,
    justification: 'Porque sí',
    category: 'estilo',
    severity: 'low',
    type: suggestedText === undefined ? 'comment-only' : 'track-change'
  }
  if (suggestedText !== undefined) base.suggestedText = suggestedText
  return base
}

/** Builds a hub analysis with a status. */
export function analysis(status: HubAnalysis['status'], chunks: HubChunk[], progress: HubAnalysis['progress'] = null): HubAnalysis {
  return { id: 'a1', documentId: 'd', status: status, chunks: chunks, progress: progress, profile: 'pending' }
}

/** A completed analysis with the suggestions. */
export function done(suggestions: HubSuggestion[]): HubAnalysis {
  return analysis('completed', [{ id: '0', status: 'completed', suggestions: suggestions, dropped: 0 }])
}

/** Two suggestions in the first paragraph. */
export function twoSuggestions(): HubSuggestion[] {
  return [
    suggestion('s1', 'El perro corre rápido', 'perro', 'gato'),
    suggestion('s2', 'y muy rápido.', 'rápido', 'veloz')
  ]
}

/** Builds a flow with fake ports. */
export function setup(overrides: Partial<Ports> = {}, result: HubAnalysis = done(twoSuggestions()), docs: string[][] = [PARAGRAPHS]): Setup {
  const states: FlowState[] = []
  const calls: string[] = []
  const applied: Setup['applied'] = []
  const waits: number[] = []
  const reports: ApplyFailureBody[] = []
  const ledger: Setup['ledger'] = { text: undefined, tags: [], saved: [] }
  const switches = { insertWordComments: true, reportApplyFailures: true }
  let reads = 0
  const ports: Ports = {
    hub: {
      status: function () {
        calls.push('status')
        return Promise.resolve({ ready: true, version: '1.3.0' })
      },
      start: function () {
        calls.push('start')
        return Promise.resolve(result)
      },
      poll: function () {
        calls.push('poll')
        return Promise.resolve(result)
      },
      cancel: function () {
        calls.push('cancel')
        return Promise.resolve()
      },
      feedback: function (id, action, comment) {
        calls.push('feedback ' + id + ' ' + action + (comment !== undefined ? ' ' + comment : ''))
        return Promise.resolve()
      },
      preferences: function () {
        return Promise.resolve({ correctionInstructions: null, correctionInstructionsMaxLength: 4000 })
      },
      savePreferences: function () {
        return Promise.resolve({ correctionInstructions: null, correctionInstructionsMaxLength: 4000 })
      },
      reportApplyFailure: function (body) {
        reports.push(body)
        return Promise.resolve()
      }
    },
    readDocument: function () {
      const texts = docs[Math.min(reads, docs.length - 1)] as string[]
      reads++
      return Promise.resolve(texts.map(function (text) { return { text: text, indented: false } }))
    },
    settings: function () {
      return switches
    },
    diagnostics: function () {
      return { addinVersion: '0.1.0', platform: 'PC', version: '16.0' }
    },
    ledger: {
      load: function () {
        return Promise.resolve(ledger.text)
      },
      save: function (text) {
        ledger.saved.push(text)
        ledger.text = text
        return Promise.resolve()
      },
      tags: function () {
        return Promise.resolve(ledger.tags)
      }
    },
    readSelection: function () {
      return Promise.resolve(undefined)
    },
    documentId: function () {
      return Promise.resolve('11111111-1111-4111-8111-111111111111')
    },
    documentTitle: function () {
      return 'Libro'
    },
    isTrackingOn: function () {
      calls.push('isTrackingOn')
      return Promise.resolve(false)
    },
    apply: function (target, change, meta, tracked) {
      applied.push({ target: target, change: change, meta: meta, tracked: tracked })
      return Promise.resolve()
    },
    resolveChange: function (tag, action) {
      calls.push('resolveChange ' + tag + ' ' + action)
      return Promise.resolve()
    },
    reveal: function (tag, target) {
      calls.push('reveal ' + tag + ' ' + target.text + '#' + target.occurrence)
      return Promise.resolve()
    },
    wait: function (ms) {
      waits.push(ms)
      return Promise.resolve()
    },
    now: function () {
      return new Date('2026-12-16T12:00:00Z')
    },
    onState: function (state) {
      states.push(state)
    }
  }
  for (const key in overrides) (ports as unknown as Record<string, unknown>)[key] = (overrides as Record<string, unknown>)[key]
  return { ports: ports, states: states, calls: calls, applied: applied, waits: waits, reports: reports, ledger: ledger, switches: switches }
}

/** The last state the flow published. */
export function last(s: Setup): FlowState {
  return s.states[s.states.length - 1] as FlowState
}

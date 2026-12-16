import { describe, expect, it } from 'vitest'
import { createFlow } from './flow'
import type { FlowState, Ports } from './flow'
import type { ApplyFailureBody, HubAnalysis, HubChunk, HubSuggestion } from './hub'
import { TargetNotFound } from './word'

const PARAGRAPHS = ['El perro corre rápido y muy rápido.', 'Segunda frase.']

function suggestion(id: string, context: string, anchor: string, suggestedText?: string): HubSuggestion {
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

function analysis(status: HubAnalysis['status'], chunks: HubChunk[], progress: HubAnalysis['progress'] = null): HubAnalysis {
  return { id: 'a1', documentId: 'd', status: status, chunks: chunks, progress: progress, profile: 'pending' }
}

function done(suggestions: HubSuggestion[]): HubAnalysis {
  return analysis('completed', [{ id: '0', status: 'completed', suggestions: suggestions, dropped: 0 }])
}

const TWO = [
  suggestion('s1', 'El perro corre rápido', 'perro', 'gato'),
  suggestion('s2', 'y muy rápido.', 'rápido', 'veloz')
]

interface Setup {
  ports: Ports
  states: FlowState[]
  calls: string[]
  applied: { target: unknown; change: unknown; meta: unknown; tracked: boolean }[]
  waits: number[]
  reports: ApplyFailureBody[]
  ledger: { text: string | undefined; tags: string[]; saved: string[] }
  switches: { insertWordComments: boolean; reportApplyFailures: boolean }
}

function setup(overrides: Partial<Ports> = {}, result: HubAnalysis = done(TWO), docs: string[][] = [PARAGRAPHS]): Setup {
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

function last(s: Setup): FlowState {
  return s.states[s.states.length - 1] as FlowState
}

describe('analysis flow', () => {
  it('stops with the hub reason when the hub is not ready', () => {
    const s = setup({
      hub: {
        status: function () { return Promise.resolve({ ready: false, reason: 'Sin modelo' }) },
        start: function () { throw new Error('no') },
        poll: function () { throw new Error('no') },
        cancel: function () { throw new Error('no') },
        feedback: function () { throw new Error('no') },
        preferences: function () { throw new Error('no') },
        savePreferences: function () { throw new Error('no') },
        reportApplyFailure: function () { throw new Error('no') }
      }
    })
    return createFlow(s.ports).analyze('general').then(function () {
      expect(last(s).phase).toBe('not-ready')
      expect(last(s).message).toBe('Sin modelo')
      expect(s.applied.length).toBe(0)
    })
  })

  it('sends nothing for a blank document', () => {
    const s = setup({}, done(TWO), [['  ', '']])
    return createFlow(s.ports).analyze('general').then(function () {
      expect(last(s).phase).toBe('error')
      expect(last(s).message).toBe('El documento está vacío. Escribe algo primero.')
      expect(s.calls.indexOf('start')).toBe(-1)
    })
  })

  it('applies two suggestions of one paragraph last offset first and ends marked', () => {
    const running = analysis('running', [{ id: '0', status: 'running', suggestions: [], dropped: 0 }], { pass: 'correction', section: 'writing' })
    let polls = 0
    const s = setup({}, done(TWO))
    s.ports.hub.start = function () { s.calls.push('start'); return Promise.resolve(running) }
    s.ports.hub.poll = function () { polls++; return Promise.resolve(done(TWO)) }
    return createFlow(s.ports).analyze('general').then(function () {
      expect(polls).toBe(1)
      expect(s.waits).toEqual([1000])
      expect(s.states.some(function (x) { return x.phase === 'analyzing' && !!x.progress && x.progress.section === 'writing' })).toBe(true)
      expect(s.states.some(function (x) { return x.phase === 'marking' })).toBe(true)
      expect(s.applied.length).toBe(2)
      const meta = { author: 'Stylistic', date: '2026-12-16T12:00:00.000Z' }
      expect(s.applied[0]).toEqual({
        target: { paragraph: 0, text: 'rápido', occurrence: 1, occurrences: 2 },
        change: { kind: 'replace', text: 'veloz', comment: '[estilo]\nPorque sí', tag: 'stylistic:track-change:s2' },
        meta: meta,
        tracked: false
      })
      expect(s.applied[1]?.target).toEqual({ paragraph: 0, text: 'perro', occurrence: 0, occurrences: 1 })
      expect(s.applied[1]?.change).toEqual({ kind: 'replace', text: 'gato', comment: '[estilo]\nPorque sí', tag: 'stylistic:track-change:s1' })
      const end = last(s)
      expect(end.phase).toBe('done')
      expect(end.tracked).toBe(false)
      expect(end.items.map(function (i) { return i.suggestion.id + ':' + i.status })).toEqual(['s1:marked', 's2:marked'])
      expect(s.calls.filter(function (c) { return c === 'isTrackingOn' }).length).toBe(1)
    })
  })

  it('writes a comment-only suggestion as a comment under its own tag', () => {
    const s = setup({}, done([suggestion('c1', 'Segunda frase.', 'Segunda')]))
    return createFlow(s.ports).analyze('general').then(function () {
      expect(s.applied[0]?.change).toEqual({ kind: 'comment', comment: '[estilo]\nPorque sí', tag: 'stylistic:comment-only:c1' })
      expect(s.applied[0]?.target).toEqual({ paragraph: 1, text: 'Segunda', occurrence: 0, occurrences: 1 })
    })
  })

  it('fails only the suggestion that cannot be placed', () => {
    const s = setup({}, done([suggestion('s1', 'no está', 'no', 'x'), TWO[1] as HubSuggestion]))
    return createFlow(s.ports).analyze('general').then(function () {
      const items = last(s).items
      expect(items[0]?.status).toBe('failed')
      expect(items[0]?.reason).toBe('not-found')
      expect(items[1]?.status).toBe('marked')
      expect(s.applied.length).toBe(1)
    })
  })

  it('fails only the item whose apply rejects, with the error name, and goes on', () => {
    const s = setup()
    let n = 0
    s.ports.apply = function () {
      n++
      return n === 1 ? Promise.reject(new TargetNotFound('gone')) : Promise.resolve()
    }
    return createFlow(s.ports).analyze('general').then(function () {
      const items = last(s).items
      expect(items[1]?.status).toBe('failed')
      expect(items[1]?.reason).toBe('not-found')
      expect(items[1]?.message).toBe('gone')
      expect(items[0]?.status).toBe('marked')
      expect(last(s).phase).toBe('done')
    })
  })

  it('refuses a paragraph that changed during the analysis', () => {
    const s = setup({}, done(TWO), [PARAGRAPHS, ['El perro corre lento.', 'Segunda frase.']])
    return createFlow(s.ports).analyze('general').then(function () {
      expect(s.applied.length).toBe(0)
      expect(last(s).items.map(function (i) { return i.status + ':' + i.reason })).toEqual(['failed:paragraph-changed', 'failed:paragraph-changed'])
    })
  })

  it('passes tracked to apply and refuses to resolve from the pane', () => {
    const s = setup({
      isTrackingOn: function () { return Promise.resolve(true) }
    })
    const flow = createFlow(s.ports)
    return flow.analyze('general').then(function () {
      expect(s.applied[0]?.tracked).toBe(true)
      expect(last(s).tracked).toBe(true)
      return flow.resolve('s1', 'accept').then(
        function () { throw new Error('should reject') },
        function (error: Error) {
          expect(error.message).toMatch(/Revisar/)
          expect(s.calls.some(function (c) { return c.indexOf('resolveChange') === 0 })).toBe(false)
        }
      )
    })
  })

  it('accepts a change, then sends feedback, and keeps the status when feedback fails', () => {
    const s = setup()
    s.ports.hub.feedback = function (id, action) {
      s.calls.push('feedback ' + id + ' ' + action)
      return Promise.reject(new Error('offline'))
    }
    const flow = createFlow(s.ports)
    return flow.analyze('general').then(function () {
      return flow.resolve('s1', 'accept')
    }).then(function () {
      const calls = s.calls.filter(function (c) { return c.indexOf('resolveChange') === 0 || c.indexOf('feedback') === 0 })
      expect(calls).toEqual(['resolveChange stylistic:track-change:s1 accept', 'feedback s1 accept'])
      expect(last(s).items[0]?.status).toBe('accepted')
    })
  })

  it('passes the feedback comment to the hub', () => {
    const s = setup()
    const flow = createFlow(s.ports)
    return flow.analyze('general').then(function () {
      return flow.resolve('s1', 'reject', 'no era eso')
    }).then(function () {
      expect(s.calls).toContain('feedback s1 reject no era eso')
    })
  })

  it('rejects a change and marks it rejected', () => {
    const s = setup()
    const flow = createFlow(s.ports)
    return flow.analyze('general').then(function () {
      return flow.resolve('s2', 'reject')
    }).then(function () {
      expect(last(s).items[1]?.status).toBe('rejected')
      expect(s.calls).toContain('feedback s2 reject')
    })
  })

  it('resolves a comment-only item both ways (Entendido, Ignorar) and sends the feedback', () => {
    const s = setup({}, done([suggestion('c1', 'Segunda frase.', 'Segunda'), suggestion('c2', 'El perro corre rápido', 'perro')]))
    const flow = createFlow(s.ports)
    return flow.analyze('general').then(function () {
      return flow.resolve('c1', 'accept')
    }).then(function () {
      return flow.resolve('c2', 'reject')
    }).then(function () {
      expect(s.calls).toContain('resolveChange stylistic:comment-only:c1 accept')
      expect(s.calls).toContain('feedback c1 accept')
      expect(s.calls).toContain('resolveChange stylistic:comment-only:c2 reject')
      expect(s.calls).toContain('feedback c2 reject')
      expect(last(s).items.map(function (i) { return i.status })).toEqual(['accepted', 'rejected'])
    })
  })

  it('reveals through the word port with the item tag and target', () => {
    const s = setup()
    const flow = createFlow(s.ports)
    return flow.analyze('general').then(function () {
      return flow.reveal('s1')
    }).then(function () {
      expect(s.calls).toContain('reveal stylistic:track-change:s1 perro#0')
    })
  })

  it('reveals the new text of a replacement Word tracked, since the old text is no longer found', () => {
    const s = setup({ isTrackingOn: function () { return Promise.resolve(true) } })
    const flow = createFlow(s.ports)
    return flow.analyze('general').then(function () {
      return flow.reveal('s1')
    }).then(function () {
      expect(s.calls).toContain('reveal stylistic:track-change:s1 gato#0')
    })
  })

  it('names the failed chunk cause when the analysis failed', () => {
    const failed = analysis('failed', [{ id: '0', status: 'failed', suggestions: [], dropped: 0, error: 'boom' }])
    const s = setup({}, failed)
    return createFlow(s.ports).analyze('general').then(function () {
      expect(last(s).phase).toBe('error')
      expect(last(s).message).toBe('El análisis falló: boom')
    })
  })

  it('joins the causes of several failed chunks when no chunk gave a suggestion', () => {
    const failed = analysis('failed', [
      { id: '0', status: 'failed', suggestions: [], dropped: 0, error: 'boom' },
      { id: '1', status: 'failed', suggestions: [], dropped: 0 }
    ])
    const s = setup({}, failed)
    return createFlow(s.ports).analyze('general').then(function () {
      expect(last(s).phase).toBe('error')
      expect(last(s).message).toBe('El análisis falló: Fragmento 1: boom · Fragmento 2: el backend no informó la causa')
    })
  })

  it('marks the suggestions of the chunks that worked when another chunk failed', () => {
    const partial = analysis('partial', [
      { id: '0', status: 'completed', suggestions: TWO, dropped: 0 },
      { id: '1', status: 'failed', suggestions: [], dropped: 0, error: 'boom' }
    ])
    const s = setup({}, partial)
    return createFlow(s.ports).analyze('general').then(function () {
      expect(last(s).phase).toBe('done')
      expect(s.applied.length).toBe(2)
    })
  })

  it('ends on the results, empty, when the analysis found nothing', () => {
    const s = setup({}, done([]))
    return createFlow(s.ports).analyze('general').then(function () {
      expect(last(s).phase).toBe('done')
      expect(last(s).items).toEqual([])
    })
  })

  it("says the analysis could not start, with the hub's reason", () => {
    const s = setup()
    s.ports.hub.start = function () { return Promise.reject(new Error('Sin modelo')) }
    return createFlow(s.ports).analyze('general').then(function () {
      expect(last(s).phase).toBe('error')
      expect(last(s).message).toBe('No se pudo iniciar el análisis: Sin modelo')
    })
  })

  it("falls back to the main add-in's reason when the hub gives none", () => {
    const s = setup()
    s.ports.hub.status = function () { return Promise.resolve({ ready: false }) }
    return createFlow(s.ports).analyze('general').then(function () {
      expect(last(s).message).toBe('El hub no puede analizar en este momento.')
    })
  })

  it('translates the Office error codes of reading the document', () => {
    const s = setup()
    s.ports.readDocument = function () {
      const error = new Error('raw') as Error & { code?: string }
      error.code = 'AccessDenied'
      return Promise.reject(error)
    }
    return createFlow(s.ports).analyze('general').then(function () {
      expect(last(s).message).toBe('El documento está protegido o es de solo lectura.')
    })
  })

  it('keeps the run when a poll fails and asks for it again without resending the text', () => {
    const running = analysis('running', [{ id: '0', status: 'running', suggestions: [], dropped: 0 }])
    const s = setup({}, running)
    let polls = 0
    let starts = 0
    s.ports.hub.start = function () { starts++; return Promise.resolve(running) }
    s.ports.hub.poll = function () {
      polls++
      return polls <= 1 ? Promise.reject(new Error('sin respuesta del hub')) : Promise.resolve(done(TWO))
    }
    const flow = createFlow(s.ports)
    return flow.analyze('general').then(function () {
      expect(last(s).phase).toBe('error')
      expect(last(s).retry).toBe('query')
      expect(last(s).message).toBe('La consulta del análisis falló localmente: sin respuesta del hub. Reintentá la consulta.')
      expect(s.applied.length).toBe(0)
      return flow.retryQuery()
    }).then(function () {
      expect(starts).toBe(1)
      expect(last(s).phase).toBe('done')
      expect(s.applied.length).toBe(2)
    })
  })

  it('says so when the retried query fails again, and can be retried once more', () => {
    const running = analysis('running', [{ id: '0', status: 'running', suggestions: [], dropped: 0 }])
    const s = setup({}, running)
    s.ports.hub.start = function () { return Promise.resolve(running) }
    s.ports.hub.poll = function () { return Promise.reject(new Error('x')) }
    const flow = createFlow(s.ports)
    return flow.analyze('general').then(function () {
      return flow.retryQuery()
    }).then(function () {
      expect(last(s).retry).toBe('query')
      expect(last(s).message).toBe('La consulta volvió a fallar localmente: x. Puedes reintentar otra vez.')
    })
  })

  it('does nothing when there is no run to ask for', () => {
    const s = setup()
    return createFlow(s.ports).retryQuery().then(function () {
      expect(s.states.length).toBe(0)
    })
  })

  it('analyses only the paragraphs of the selection and places the changes by document paragraph', () => {
    const sent: string[] = []
    const s = setup({}, done([suggestion('s1', 'Segunda frase.', 'Segunda', 'Tercera')]), [['Primera frase.', 'Segunda frase.', 'Tercera frase.']])
    s.ports.readSelection = function () { return Promise.resolve({ first: 1, count: 1 }) }
    s.ports.hub.start = function (id, body) {
      sent.push(body.chunks.map(function (c) { return c.text }).join('|'))
      return Promise.resolve(done([suggestion('s1', 'Segunda frase.', 'Segunda', 'Tercera')]))
    }
    return createFlow(s.ports).analyze('general').then(function () {
      expect(sent).toEqual(['Segunda frase.'])
      expect(s.applied[0]?.target).toEqual({ paragraph: 1, text: 'Segunda', occurrence: 0, occurrences: 1 })
      expect(last(s).selection).toBe(true)
      expect(last(s).items[0]?.status).toBe('marked')
    })
  })

  it('does not find a suggestion whose context lies outside the selection', () => {
    const s = setup({}, done([suggestion('s1', 'Primera frase.', 'Primera', 'Cuarta')]), [['Primera frase.', 'Segunda frase.']])
    s.ports.readSelection = function () { return Promise.resolve({ first: 1, count: 1 }) }
    return createFlow(s.ports).analyze('general').then(function () {
      expect(s.applied.length).toBe(0)
      expect(last(s).items[0]?.reason).toBe('not-found')
    })
  })

  it('guards a selection paragraph against a change made while the analysis ran', () => {
    const s = setup({}, done([suggestion('s1', 'Segunda frase.', 'Segunda', 'Tercera')]), [['A.', 'Segunda frase.'], ['A.', 'Segunda cambiada.']])
    s.ports.readSelection = function () { return Promise.resolve({ first: 1, count: 1 }) }
    return createFlow(s.ports).analyze('general').then(function () {
      expect(s.applied.length).toBe(0)
      expect(last(s).items[0]?.reason).toBe('paragraph-changed')
    })
  })

  it('says the document is empty when the selection holds only blank paragraphs', () => {
    const s = setup({}, done([]), [['Texto.', '', '']])
    s.ports.readSelection = function () { return Promise.resolve({ first: 1, count: 2 }) }
    return createFlow(s.ports).analyze('general').then(function () {
      expect(last(s).message).toBe('El documento está vacío. Escribe algo primero.')
    })
  })

  it('covers the whole document again on the next analysis', () => {
    const s = setup()
    let scope: { first: number; count: number } | undefined = { first: 1, count: 1 }
    s.ports.readSelection = function () { return Promise.resolve(scope) }
    const flow = createFlow(s.ports)
    return flow.analyze('general').then(function () {
      expect(last(s).selection).toBe(true)
      scope = undefined
      return flow.analyze('general')
    }).then(function () {
      expect(last(s).selection).toBeUndefined()
    })
  })

  it('leaves the comment out of every change when the user turned comments off', () => {
    const s = setup({}, done([TWO[0] as HubSuggestion, suggestion('c1', 'Segunda frase.', 'Segunda')]))
    s.switches.insertWordComments = false
    return createFlow(s.ports).analyze('general').then(function () {
      expect(s.applied.length).toBe(2)
      expect(s.applied[0]?.change).toEqual({ kind: 'replace', text: 'gato', tag: 'stylistic:track-change:s1' })
      expect(s.applied[1]?.change).toEqual({ kind: 'comment', tag: 'stylistic:comment-only:c1' })
      expect(last(s).items.map(function (i) { return i.status })).toEqual(['marked', 'marked'])
    })
  })

  function failing(): Setup {
    const s = setup({}, done([suggestion('f1', 'no está', 'no', 'x'), TWO[0] as HubSuggestion, TWO[1] as HubSuggestion]))
    s.ports.apply = function (target) {
      return target.text === 'perro' ? Promise.reject(new TargetNotFound('gone')) : Promise.resolve()
    }
    return s
  }

  it('reports to the hub the suggestions that failed, with the stage and the ids marked before', () => {
    const s = failing()
    return createFlow(s.ports).analyze('general').then(function () {
      expect(s.reports.map(function (r) { return r.suggestionId + ':' + r.reason + ':' + r.stage })).toEqual(['f1:not-found:context', 's1:not-found:unknown'])
      expect(s.reports[0]?.appliedBefore).toBeUndefined()
      expect(s.reports[1]?.appliedBefore).toEqual(['s2'])
      expect(s.reports[1]?.documentId).toBe('11111111-1111-4111-8111-111111111111')
      expect(s.reports[1]?.host).toEqual({ platform: 'PC', version: '16.0' })
    })
  })

  it('reports nothing when the user turned the report off', () => {
    const s = failing()
    s.switches.reportApplyFailures = false
    return createFlow(s.ports).analyze('general').then(function () {
      expect(s.reports).toEqual([])
    })
  })

  it('does not report a conflict between two suggestions', () => {
    const s = setup({}, done([TWO[0] as HubSuggestion, suggestion('c2', 'El perro corre rápido', 'perro corre', 'x')]))
    return createFlow(s.ports).analyze('general').then(function () {
      expect(last(s).items[1]?.reason).toBe('conflict')
      expect(s.reports).toEqual([])
    })
  })

  it('says the profile status and that the analysis is fresh, and not for a restored review', () => {
    const s = setup({}, { ...done([TWO[0] as HubSuggestion]), profile: 'pending' })
    return createFlow(s.ports).analyze('general').then(function () {
      expect(last(s).profile).toBe('pending')
      expect(last(s).fresh).toBe(true)
      const again = setup()
      again.ledger.text = s.ledger.text
      again.ledger.tags = ['stylistic:track-change:s1']
      return createFlow(again.ports).restore().then(function () {
        expect(last(again).fresh).toBeUndefined()
        expect(last(again).profile).toBeUndefined()
      })
    })
  })

  it('tells which suggestion Word is about to receive, and how many there are', () => {
    const s = setup({}, done([TWO[0] as HubSuggestion, TWO[1] as HubSuggestion]))
    return createFlow(s.ports).analyze('general').then(function () {
      const seen = s.states
        .filter(function (st) { return st.phase === 'marking' && st.marking })
        .map(function (st) { return (st.marking as { current: { id: string }; total: number }).current.id + '/' + (st.marking as { total: number }).total })
      expect(seen.slice(0, 1)).toEqual(['s2/2'])
      expect(seen.indexOf('s1/2')).toBeGreaterThan(0)
      expect(last(s).marking).toBeUndefined()
    })
  })

  it('stops marking when the user cancels, and keeps the changes already in the document', () => {
    const s = setup({}, done([TWO[0] as HubSuggestion, TWO[1] as HubSuggestion]))
    const flow = createFlow(s.ports)
    const original = s.ports.apply
    s.ports.apply = function (target, change, meta, tracked) {
      return original(target, change, meta, tracked).then(function () {
        return flow.cancel()
      })
    }
    return flow.analyze('general').then(function () {
      expect(s.applied.length).toBe(1)
      expect(last(s).phase).toBe('done')
      expect(last(s).items.map(function (i) { return i.suggestion.id + ':' + i.status })).toEqual(['s2:marked'])
      expect(s.calls).not.toContain('cancel')
      expect(JSON.parse(s.ledger.text as string).entries.length).toBe(1)
    })
  })

  describe('review memory', () => {
    function review(s: Setup): Promise<void> {
      return createFlow(s.ports).analyze('general')
    }

    it('writes the finished analysis to the ledger, failed suggestions included', () => {
      const s = setup({}, done([TWO[0] as HubSuggestion, suggestion('f1', 'no está', 'no', 'x')]))
      return review(s).then(function () {
        const stored = JSON.parse(s.ledger.text as string)
        expect(stored.schemaVersion).toBe(1)
        expect(stored.entries.map(function (e: { suggestion: { id: string }; review: { kind: string } }) { return e.suggestion.id + ':' + e.review.kind })).toEqual(['s1:pending', 'f1:apply-failed'])
      })
    })

    it('shows the remembered review again, settled against the controls Word still holds', () => {
      const first = setup({}, done([TWO[0] as HubSuggestion, TWO[1] as HubSuggestion]))
      return review(first).then(function () {
        const reopened = setup()
        reopened.ledger.text = first.ledger.text
        reopened.ledger.tags = ['stylistic:track-change:s1']
        const flow = createFlow(reopened.ports)
        return flow.restore().then(function (restored) {
          expect(restored).toBe(true)
          const state = last(reopened)
          expect(state.phase).toBe('done')
          expect(state.items.map(function (i) { return i.suggestion.id + ':' + i.status + ':' + (i.message || '') })).toEqual(['s1:marked:', 's2:closed:Resuelta fuera de Stylistic.'])
        })
      })
    })

    it('answers false and shows nothing when the document remembers no review', () => {
      const s = setup()
      return createFlow(s.ports).restore().then(function (restored) {
        expect(restored).toBe(false)
        expect(s.states.length).toBe(0)
      })
    })

    it('never overwrites a ledger it cannot read', () => {
      const s = setup()
      s.ledger.text = '{"schemaVersion":9,"entries":[]}'
      const flow = createFlow(s.ports)
      return flow.restore().then(function () {
        return flow.analyze('general')
      }).then(function () {
        expect(s.ledger.saved).toEqual([])
        expect(s.ledger.text).toBe('{"schemaVersion":9,"entries":[]}')
      })
    })

    it('records the request before Word is asked, and the outcome after', () => {
      const s = setup()
      const flow = createFlow(s.ports)
      return flow.analyze('general').then(function () {
        s.ports.resolveChange = function () {
          const kinds = JSON.parse(s.ledger.text as string).entries.map(function (e: { review: { kind: string } }) { return e.review.kind })
          expect(kinds[0]).toBe('resolution-requested')
          return Promise.resolve()
        }
        return flow.resolve('s1', 'accept')
      }).then(function () {
        expect(JSON.parse(s.ledger.text as string).entries[0].review).toEqual({ kind: 'resolved', action: 'accept' })
      })
    })

    it('forgets the review on request, and keeps a discard undoable', () => {
      const s = setup({}, done([TWO[0] as HubSuggestion, suggestion('f1', 'no está', 'no', 'x')]))
      const flow = createFlow(s.ports)
      return flow.analyze('general').then(function () {
        const undo = flow.discardFailed(['f1'])
        expect(JSON.parse(s.ledger.text as string).entries.length).toBe(1)
        undo()
        expect(JSON.parse(s.ledger.text as string).entries.length).toBe(2)
        return flow.clearLedger()
      }).then(function () {
        expect(JSON.parse(s.ledger.text as string).entries).toEqual([])
        expect(last(s).phase).toBe('idle')
      })
    })
  })

  it('cancels the running analysis through the hub and goes back to idle', () => {
    const running = analysis('running', [{ id: '0', status: 'running', suggestions: [], dropped: 0 }])
    const canceled = analysis('canceled', [])
    const s = setup({}, running)
    let flow: ReturnType<typeof createFlow>
    let canceledNow = false
    s.ports.hub.cancel = function (id) {
      s.calls.push('cancel ' + id)
      canceledNow = true
      return Promise.resolve()
    }
    s.ports.hub.poll = function () {
      return Promise.resolve(canceledNow ? canceled : running)
    }
    s.ports.wait = function () {
      if (!canceledNow) void flow.cancel()
      return Promise.resolve()
    }
    flow = createFlow(s.ports)
    return flow.analyze('general').then(function () {
      expect(s.calls).toContain('cancel a1')
      expect(last(s).phase).toBe('idle')
    })
  })
})

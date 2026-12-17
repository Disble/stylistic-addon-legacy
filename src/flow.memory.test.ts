import { describe, expect, it } from 'vitest'
import { createFlow } from './flow'
import type { HubSuggestion } from './domain/hubWire.types'
import { analysis, done, last, setup, suggestion, twoSuggestions } from './flowTest.helpers'
import type { Setup } from './flowTest.types'

describe('analysis flow review memory and cancel', () => {
  describe('review memory', () => {
    function review(s: Setup): Promise<void> {
      return createFlow(s.ports).analyze('general')
    }

    it('writes the finished analysis to the ledger, failed suggestions included', () => {
      const s = setup({}, done([twoSuggestions()[0] as HubSuggestion, suggestion('f1', 'no está', 'no', 'x')]))
      return review(s).then(function () {
        const stored = JSON.parse(s.ledger.text as string)
        expect(stored.schemaVersion).toBe(1)
        expect(stored.entries.map(function (e: { suggestion: { id: string }; review: { kind: string } }) { return e.suggestion.id + ':' + e.review.kind })).toEqual(['s1:pending', 'f1:apply-failed'])
      })
    })

    it('shows the remembered review again, settled against the controls Word still holds', () => {
      const first = setup({}, done([twoSuggestions()[0] as HubSuggestion, twoSuggestions()[1] as HubSuggestion]))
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
      const s = setup({}, done([twoSuggestions()[0] as HubSuggestion, suggestion('f1', 'no está', 'no', 'x')]))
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
    const flow = createFlow(s.ports)
    return flow.analyze('general').then(function () {
      expect(s.calls).toContain('cancel a1')
      expect(last(s).phase).toBe('idle')
    })
  })
})

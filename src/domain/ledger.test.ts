import { describe, expect, it } from 'vitest'
import { discard, hasPendingSuggestions, parseLedger, reconcile, recordAnalysis, recordResolution, recordResolutionRequest, reinstate, serializeLedger } from './ledger'
import type { LedgerEntry, RecordedAnalysis } from './ledger.types'
import type { Suggestion } from './suggestion.types'

/** Builds a suggestion for the tests. */
function suggestion(id: string): Suggestion {
  return { id: id, context: 'ctx ' + id, anchor: id, justification: 'j', category: 'estilo', severity: 'low', type: 'track-change', suggestedText: 'x' }
}

/** Builds a recorded analysis. */
function analysis(id: string, ids: string[], failed: string[] = [], tracked = false): RecordedAnalysis {
  return {
    analysisId: id,
    isSelection: false,
    recordedAt: '2026-12-16T10:00:00.000Z',
    tracked: tracked,
    suggestions: ids.map(function (s) {
      return failed.indexOf(s) >= 0
        ? { suggestion: suggestion(s), failure: { reason: 'not-found', message: 'm', stage: 'anchor' as const } }
        : { suggestion: suggestion(s), target: { paragraph: 0, text: s, occurrence: 0, occurrences: 1 } }
    })
  }
}

/** The kinds of review the entries hold. */
function kinds(entries: LedgerEntry[]): string[] {
  return entries.map(function (e) {
    return e.suggestion.id + ':' + e.review.kind
  })
}

describe('recordAnalysis', () => {
  it('records pending entries, and apply-failed ones with their reason and stage', () => {
    const entries = recordAnalysis([], analysis('a1', ['s1', 's2'], ['s2']))
    expect(kinds(entries)).toEqual(['s1:pending', 's2:apply-failed'])
    expect(entries[1]?.review).toEqual({ kind: 'apply-failed', reason: 'not-found', message: 'm', stage: 'anchor' })
    expect(entries[0]?.target).toEqual({ paragraph: 0, text: 's1', occurrence: 0, occurrences: 1 })
    expect(entries[0]?.tracked).toBe(false)
  })

  it('keeps the open entries of an earlier analysis and drops its settled ones', () => {
    let entries = recordAnalysis([], analysis('a1', ['s1', 's2', 's3']))
    entries = recordResolution(entries, 's2', 'accept', 'accepted')
    entries = recordResolutionRequest(entries, 's3', 'reject')
    entries = recordAnalysis(entries, analysis('a2', ['n1']))
    expect(kinds(entries)).toEqual(['s1:pending', 's3:resolution-requested', 'n1:pending'])
  })

  it('records a suggestion that comes again only once, from the new analysis', () => {
    const entries = recordAnalysis(recordAnalysis([], analysis('a1', ['s1'])), analysis('a2', ['s1']))
    expect(entries.length).toBe(1)
    expect(entries[0]?.analysisId).toBe('a2')
  })
})

describe('recordResolution', () => {
  const base = recordAnalysis([], analysis('a1', ['s1']))

  it('settles a confirmed resolution and closes a card whose control is gone', () => {
    expect(recordResolution(base, 's1', 'reject', 'rejected')[0]?.review).toEqual({ kind: 'resolved', action: 'reject' })
    expect(recordResolution(base, 's1', 'accept', 'cc-not-found')[0]?.review).toEqual({ kind: 'closed', status: 'cc-not-found' })
  })

  it('keeps an error as requested, so the next reconcile decides from Word', () => {
    expect(recordResolution(base, 's1', 'accept', 'error')[0]?.review).toEqual({ kind: 'resolution-requested', action: 'accept' })
  })

  it('ignores a suggestion it does not know', () => {
    expect(recordResolution(base, 'zz', 'accept', 'accepted')).toEqual(base)
  })
})

describe('discard and reinstate', () => {
  const entries = recordAnalysis([], analysis('a1', ['s1', 's2', 's3'], ['s1', 's3']))

  it('removes only the apply-failed entries asked for, remembering their positions', () => {
    const result = discard(entries, ['s1', 's2'])
    expect(kinds(result.entries)).toEqual(['s2:pending', 's3:apply-failed'])
    expect(result.discarded.map(function (d) { return d.index })).toEqual([0])
  })

  it('puts them back in place, and skips one that is already there', () => {
    const result = discard(entries, ['s1', 's3'])
    expect(kinds(reinstate(result.entries, result.discarded))).toEqual(['s1:apply-failed', 's2:pending', 's3:apply-failed'])
    expect(reinstate(entries, result.discarded)).toBe(entries)
  })

  it('returns the same entries when nothing was discardable', () => {
    expect(discard(entries, ['s2']).entries).toBe(entries)
  })
})

describe('reconcile', () => {
  it('closes a pending entry whose control is gone and keeps one that is still there', () => {
    const entries = recordAnalysis([], analysis('a1', ['s1', 's2']))
    const result = reconcile(entries, { s1: true })
    expect(result.changed).toBe(true)
    expect(result.entries.map(function (e) { return JSON.stringify(e.review) })).toEqual([
      '{"kind":"pending"}',
      '{"kind":"closed","status":"resolved-outside-stylistic"}'
    ])
  })

  it('settles a requested resolution from Word: back to pending when the control is there, resolved when not', () => {
    let entries = recordAnalysis([], analysis('a1', ['s1', 's2']))
    entries = recordResolutionRequest(recordResolutionRequest(entries, 's1', 'accept'), 's2', 'reject')
    const result = reconcile(entries, { s1: true })
    expect(result.entries[0]?.review).toEqual({ kind: 'pending' })
    expect(result.entries[1]?.review).toEqual({ kind: 'resolved', action: 'reject' })
  })

  it('leaves a change Word tracked itself alone, since it has no control', () => {
    const entries = recordAnalysis([], analysis('a1', ['s1'], [], true))
    const result = reconcile(entries, {})
    expect(result.changed).toBe(false)
    expect(result.entries).toBe(entries)
  })

  it('does not change settled entries', () => {
    const entries = recordResolution(recordAnalysis([], analysis('a1', ['s1'])), 's1', 'accept', 'accepted')
    expect(reconcile(entries, {}).changed).toBe(false)
  })
})

describe('hasPendingSuggestions', () => {
  it('is true for pending and requested entries only', () => {
    const entries = recordAnalysis([], analysis('a1', ['s1']))
    expect(hasPendingSuggestions(entries)).toBe(true)
    expect(hasPendingSuggestions(recordResolution(entries, 's1', 'accept', 'accepted'))).toBe(false)
    expect(hasPendingSuggestions([])).toBe(false)
  })
})

describe('parseLedger and serializeLedger', () => {
  it('round-trips the entries', () => {
    const entries = recordAnalysis([], analysis('a1', ['s1', 's2'], ['s2']))
    const loaded = parseLedger(serializeLedger(entries))
    expect(loaded.status).toBe('loaded')
    expect(loaded.status === 'loaded' ? loaded.snapshot.entries : []).toEqual(entries)
  })

  it('reports no text as absent', () => {
    expect(parseLedger(undefined)).toEqual({ status: 'absent' })
    expect(parseLedger('')).toEqual({ status: 'absent' })
  })

  it('reports another schema version as unsupported, and broken text as unreadable', () => {
    expect(parseLedger('{"schemaVersion":2,"entries":[]}')).toEqual({ status: 'unsupported', schemaVersion: 2 })
    expect(parseLedger('{nope').status).toBe('unreadable')
    expect(parseLedger('{"schemaVersion":1,"entries":[{"analysisId":1}]}').status).toBe('unreadable')
    expect(parseLedger('{"schemaVersion":1,"entries":"x"}').status).toBe('unreadable')
  })
})

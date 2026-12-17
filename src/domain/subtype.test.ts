import { describe, expect, it } from 'vitest'
import { resolveSubtype } from './subtype'
import type { Suggestion } from './suggestion.types'

/** Builds a suggestion from overrides. */
function make(overrides: Partial<Suggestion>): Suggestion {
  return { id: 's', context: 'c', anchor: 'a', suggestedText: '', justification: 'j', category: 'k', severity: 'low', type: 'track-change', ...overrides }
}

describe('resolveSubtype', () => {
  it('reads an empty suggested text as a replace with an empty text', () => {
    expect(resolveSubtype(make({ anchor: 'sobra', suggestedText: '' }))).toEqual({ kind: 'replace', text: '' })
  })

  it('treats a missing suggested text like an empty one', () => {
    const s = make({ anchor: 'sobra' })
    delete s.suggestedText
    expect(resolveSubtype(s)).toEqual({ kind: 'replace', text: '' })
  })

  it('reads markdown bold over the exact anchor as bold', () => {
    expect(resolveSubtype(make({ anchor: 'clave', suggestedText: '**clave**' }))).toEqual({ kind: 'bold' })
  })

  it('reads markdown italics over the exact anchor as italic', () => {
    expect(resolveSubtype(make({ anchor: 'clave', suggestedText: '*clave*' }))).toEqual({ kind: 'italic' })
  })

  it('reads a plain text change as a replace', () => {
    expect(resolveSubtype(make({ anchor: 'a', suggestedText: 'b' }))).toEqual({ kind: 'replace', text: 'b' })
  })

  it('does not format when the markdown text differs from the anchor', () => {
    expect(resolveSubtype(make({ anchor: 'clave', suggestedText: '**otra**' }))).toEqual({ kind: 'replace', text: '**otra**' })
    expect(resolveSubtype(make({ anchor: 'clave', suggestedText: '*otra*' }))).toEqual({ kind: 'replace', text: '*otra*' })
  })

  it('does not format an empty markdown pair', () => {
    expect(resolveSubtype(make({ anchor: '', suggestedText: '****' }))).toEqual({ kind: 'replace', text: '****' })
    expect(resolveSubtype(make({ anchor: '', suggestedText: '**' }))).toEqual({ kind: 'replace', text: '**' })
  })

  it('does not read a mixed star pair as italics', () => {
    expect(resolveSubtype(make({ anchor: 'a', suggestedText: '*a**' }))).toEqual({ kind: 'replace', text: '*a**' })
    expect(resolveSubtype(make({ anchor: 'a', suggestedText: '**a*' }))).toEqual({ kind: 'replace', text: '**a*' })
  })

  it('reads a comment-only suggestion as a comment', () => {
    expect(resolveSubtype(make({ type: 'comment-only', suggestedText: undefined }))).toEqual({ kind: 'comment' })
  })
})

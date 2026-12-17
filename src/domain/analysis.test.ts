import { describe, expect, it } from 'vitest'
import { collectSuggestions, describeFailures, describeNoSuggestionsReason, userMessage } from './analysis'
import type { HubChunk, HubSuggestion } from './hubWire.types'

/** Builds a chunk of a hub analysis. */
function chunk(id: string, status: HubChunk['status'], suggestions: HubSuggestion[] = [], error?: string): HubChunk {
  const out: HubChunk = { id: id, status: status, suggestions: suggestions, dropped: 0 }
  if (error !== undefined) out.error = error
  return out
}

/** Builds a suggestion for the tests. */
function suggestion(id: string): HubSuggestion {
  return { id: id, context: 'c', anchor: 'a', justification: 'j', category: 'estilo', severity: 'low', type: 'comment-only' }
}

describe('collectSuggestions', () => {
  it('lists the suggestions in chunk order whatever order the hub answers in', () => {
    const all = collectSuggestions([chunk('1', 'completed', [suggestion('b')]), chunk('0', 'completed', [suggestion('a')])])
    expect(all.map(function (s) { return s.id })).toEqual(['a', 'b'])
  })
})

describe('describeFailures', () => {
  it('gives the bare cause when there is one chunk', () => {
    expect(describeFailures([chunk('0', 'failed', [], 'sin modelo')])).toEqual(['sin modelo'])
  })

  it('prefixes the chunk position when there are several, and names an unknown cause', () => {
    const failures = describeFailures([chunk('0', 'completed'), chunk('1', 'failed', [], 'x'), chunk('2', 'failed')])
    expect(failures).toEqual(['Fragmento 2: x', 'Fragmento 3: el backend no informó la causa'])
  })
})

describe('describeNoSuggestionsReason', () => {
  it('joins the failures, or says nothing was found', () => {
    expect(describeNoSuggestionsReason(['a', 'b'])).toBe('El análisis falló: a · b')
    expect(describeNoSuggestionsReason([])).toBe('No se encontraron sugerencias editoriales.')
  })
})

describe('userMessage', () => {
  function office(code: string, message: string): Error {
    const error = new Error(message) as Error & { code?: string }
    error.code = code
    return error
  }

  it('translates the Office error codes the main add-in knows', () => {
    expect(userMessage(office('AccessDenied', 'x'))).toBe('El documento está protegido o es de solo lectura.')
    expect(userMessage(office('InvalidArgument', 'x'))).toBe('Argumento inválido al comunicarse con Word.')
    expect(userMessage(office('ItemNotFound', 'x'))).toBe('No se encontró el elemento solicitado en el documento.')
  })

  it('passes any other message, a string, and a plain value through', () => {
    expect(userMessage(new Error('boom'))).toBe('boom')
    expect(userMessage('texto')).toBe('texto')
    expect(userMessage({ a: 1 })).toBe('{"a":1}')
  })
})

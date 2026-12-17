import { describe, expect, it } from 'vitest'
import { addressSuggestions } from './address'
import { buildAnalysisText } from './analysisText'
import type { Suggestion } from './suggestion.types'

/** Builds a suggestion for the tests. */
function suggestion(overrides: Partial<Suggestion> & { id: string }): Suggestion {
  return { context: '', anchor: '', suggestedText: '', justification: 'why', category: 'Estilo', severity: 'low', type: 'track-change', ...overrides }
}

/** Builds the analysis text of the given paragraphs. */
function analysisOf(...texts: string[]) {
  return buildAnalysisText(texts.map((text) => ({ text: text, indented: false })))
}

/** The refusal a suggestion that crosses paragraphs gets. */
const PARAGRAPH_REFUSAL = { reason: 'unsupported-paragraph-edit', message: 'Los cambios entre párrafos aún no se pueden aplicar.' }

describe('addressSuggestions', () => {
  it('rule 1: refuses an empty anchor as a command error', () => {
    const result = addressSuggestions(analysisOf('Hola mundo'), [suggestion({ id: 's1', context: 'Hola mundo', anchor: '' })])
    expect(result.placed).toEqual([])
    expect(result.failures).toEqual([{ suggestionId: 's1', reason: 'command-error', message: 'Insert-only suggestions require anchor text' }])
  })

  it('rule 2: refuses a track change whose replacement holds a line break', () => {
    const result = addressSuggestions(analysisOf('Hola mundo'), [
      suggestion({ id: 's1', context: 'Hola mundo', anchor: 'mundo', suggestedText: 'a\nb' }),
    ])
    expect(result.placed).toEqual([])
    expect(result.failures).toEqual([{ suggestionId: 's1', ...PARAGRAPH_REFUSAL }])
  })

  it('rule 2: does not apply to comment-only suggestions', () => {
    const result = addressSuggestions(analysisOf('Hola mundo'), [
      suggestion({ id: 's1', context: 'Hola mundo', anchor: 'mundo', suggestedText: 'a\nb', type: 'comment-only' }),
    ])
    expect(result.failures).toEqual([])
    expect(result.placed).toEqual([{ suggestionId: 's1', paragraph: 0, offset: 5, targetText: 'mundo', occurrence: 0, occurrences: 1 }])
  })

  it('rule 3: places a context found exactly, relative to its paragraph', () => {
    const result = addressSuggestions(analysisOf('Primero', 'Segundo párrafo aquí'), [
      suggestion({ id: 's1', context: 'Segundo párrafo aquí', anchor: 'párrafo' }),
    ])
    expect(result.failures).toEqual([])
    expect(result.placed).toEqual([{ suggestionId: 's1', paragraph: 1, offset: 8, targetText: 'párrafo', occurrence: 0, occurrences: 1 }])
  })

  it('rule 3: places a context found only ignoring whitespace, with the document text as target', () => {
    const result = addressSuggestions(analysisOf('Hola mundo cruel'), [
      suggestion({ id: 's1', context: 'Hola  mundo cruel', anchor: 'mundo cruel' }),
    ])
    expect(result.failures).toEqual([])
    expect(result.placed).toEqual([{ suggestionId: 's1', paragraph: 0, offset: 5, targetText: 'mundo cruel', occurrence: 0, occurrences: 1 }])
  })

  it('rule 3: a context that is nowhere is not-found at the context stage', () => {
    const result = addressSuggestions(analysisOf('Hola mundo'), [suggestion({ id: 's1', context: 'No existe', anchor: 'existe' })])
    expect(result.placed).toEqual([])
    expect(result.failures).toEqual([{ suggestionId: 's1', reason: 'not-found', message: 'Anchor no encontrado en el contexto', stage: 'context' }])
  })

  it('rule 3: a context found twice is ambiguous, never resolved to the first', () => {
    const result = addressSuggestions(analysisOf('mismo texto', 'mismo texto'), [suggestion({ id: 's1', context: 'mismo texto', anchor: 'texto' })])
    expect(result.placed).toEqual([])
    expect(result.failures).toEqual([{ suggestionId: 's1', reason: 'ambiguous', message: 'El texto aparece varias veces en el párrafo.' }])
  })

  it('rule 3: an exact hit wins over a whitespace-insensitive search', () => {
    const result = addressSuggestions(analysisOf('a b', 'ab'), [suggestion({ id: 's1', context: 'a b', anchor: 'a b' })])
    expect(result.placed.map((p) => p.paragraph)).toEqual([0])
  })

  it('rule 4: an anchor missing from its context is not-found at the anchor stage', () => {
    const result = addressSuggestions(analysisOf('Hola mundo'), [suggestion({ id: 's1', context: 'Hola mundo', anchor: 'luna' })])
    expect(result.failures).toEqual([{ suggestionId: 's1', reason: 'not-found', message: 'Anchor no encontrado en el contexto', stage: 'anchor' }])
  })

  it('rule 4: an anchor found twice in its context is ambiguous', () => {
    const result = addressSuggestions(analysisOf('la casa y la mesa'), [suggestion({ id: 's1', context: 'la casa y la mesa', anchor: 'la' })])
    expect(result.placed).toEqual([])
    expect(result.failures).toEqual([{ suggestionId: 's1', reason: 'ambiguous', message: 'El texto aparece varias veces en el párrafo.' }])
  })

  it('rule 5: an anchor across two paragraphs is an unsupported paragraph edit', () => {
    const result = addressSuggestions(analysisOf('uno', 'dos'), [
      suggestion({ id: 's1', context: 'uno\n\ndos', anchor: 'uno\n\ndos', suggestedText: 'x' }),
    ])
    expect(result.placed).toEqual([])
    expect(result.failures).toEqual([{ suggestionId: 's1', ...PARAGRAPH_REFUSAL }])
  })

  it('rule 5: an anchor on the tab added for indentation is an unsupported paragraph edit', () => {
    const analysis = buildAnalysisText([{ text: 'Hola', indented: true }])
    const result = addressSuggestions(analysis, [suggestion({ id: 's1', context: '\tHola', anchor: '\t' })])
    expect(result.placed).toEqual([])
    expect(result.failures).toEqual([{ suggestionId: 's1', ...PARAGRAPH_REFUSAL }])
  })

  it("rule 5: an anchor after the added tab is placed relative to the paragraph's own text", () => {
    const analysis = buildAnalysisText([{ text: 'Hola mundo', indented: true }])
    const result = addressSuggestions(analysis, [suggestion({ id: 's1', context: '\tHola mundo', anchor: 'mundo' })])
    expect(result.failures).toEqual([])
    expect(result.placed).toEqual([{ suggestionId: 's1', paragraph: 0, offset: 5, targetText: 'mundo', occurrence: 0, occurrences: 1 }])
  })

  it('rule 6: a second suggestion on the same span is a conflict', () => {
    const result = addressSuggestions(analysisOf('Hola mundo'), [
      suggestion({ id: 's1', context: 'Hola mundo', anchor: 'mundo' }),
      suggestion({ id: 's2', context: 'Hola mundo', anchor: 'mundo', suggestedText: 'luna' }),
    ])
    expect(result.placed.map((p) => p.suggestionId)).toEqual(['s1'])
    expect(result.failures).toEqual([{ suggestionId: 's2', reason: 'conflict', message: 'En conflicto con otra sugerencia del mismo texto.' }])
  })

  it('rule 6: two suggestions that do not overlap are both placed', () => {
    const result = addressSuggestions(analysisOf('Hola mundo cruel'), [
      suggestion({ id: 's1', context: 'Hola mundo cruel', anchor: 'Hola' }),
      suggestion({ id: 's2', context: 'Hola mundo cruel', anchor: 'cruel' }),
    ])
    expect(result.failures).toEqual([])
    expect(result.placed.map((p) => [p.suggestionId, p.offset, p.targetText])).toEqual([
      ['s1', 0, 'Hola'],
      ['s2', 11, 'cruel'],
    ])
  })

  it('rule 6: a refused suggestion never blocks a later one', () => {
    const result = addressSuggestions(analysisOf('Hola mundo'), [
      suggestion({ id: 's1', context: 'Hola mundo', anchor: 'mundo', suggestedText: 'a\nb' }),
      suggestion({ id: 's2', context: 'Hola mundo', anchor: 'mundo', suggestedText: 'luna' }),
    ])
    expect(result.failures.map((f) => f.suggestionId)).toEqual(['s1'])
    expect(result.placed.map((p) => p.suggestionId)).toEqual(['s2'])
  })

  it('an empty context is not-found at the context stage', () => {
    const result = addressSuggestions(analysisOf('Hola mundo'), [suggestion({ id: 's1', context: '', anchor: 'mundo' })])
    expect(result.failures).toEqual([{ suggestionId: 's1', reason: 'not-found', message: 'Anchor no encontrado en el contexto', stage: 'context' }])
  })

  it('a track change without replacement text is not a paragraph edit', () => {
    const result = addressSuggestions(analysisOf('Hola mundo'), [
      suggestion({ id: 's1', context: 'Hola mundo', anchor: 'mundo', suggestedText: undefined }),
    ])
    expect(result.failures).toEqual([])
    expect(result.placed.map((p) => p.targetText)).toEqual(['mundo'])
  })

  it('counts the occurrence of the target in its paragraph and the paragraph total', () => {
    const analysis = analysisOf('Un gato y otro gato y un gato', 'gato')
    const result = addressSuggestions(analysis, [
      suggestion({ id: 's1', context: 'otro gato y', anchor: 'gato' }),
      suggestion({ id: 's2', context: 'y un gato', anchor: 'gato' }),
    ])
    expect(result.failures).toEqual([])
    expect(result.placed.map((p) => [p.paragraph, p.offset, p.occurrence, p.occurrences])).toEqual([
      [0, 15, 1, 3],
      [0, 25, 2, 3],
    ])
  })

  it('counts occurrences without overlap', () => {
    const result = addressSuggestions(analysisOf('aaaa b aa'), [suggestion({ id: 's1', context: 'b aa', anchor: 'aa' })])
    expect(result.placed.map((p) => [p.offset, p.occurrence, p.occurrences])).toEqual([[7, 2, 3]])
  })
})

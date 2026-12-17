import { describe, expect, it } from 'vitest'
import type { Suggestion } from './suggestion.types'
import { beginWaiting, deriveWaitingView, enterLocating, recordMarking, recordProgress } from './waiting'
import { categoryKey, categoryLabel, tallyCategories } from './waiting.helpers'

/** Builds a suggestion with a category. */
function s(id: string, category: string, type = 'track-change'): Suggestion {
  return { id: id, context: 'c', anchor: 'ancla ' + id, justification: 'por qué', category: category, severity: 'low', type: type as Suggestion['type'], suggestedText: 'nuevo' }
}

describe('categories', () => {
  it('reads a category without accents or case, and names the known ones', () => {
    expect(categoryKey(' Ortografía ')).toBe('ortografia')
    expect(categoryLabel('puntuacion')).toBe('Puntuación')
    expect(categoryLabel(' Rareza ')).toBe('Rareza')
  })

  it('tallies the known categories in their order, then the others as they came', () => {
    expect(tallyCategories(['ortografia', 'Estilo', 'rareza', 'estilo', '', 'otra', 'rareza'])).toEqual([
      { key: 'estilo', label: 'Estilo', count: 2 },
      { key: 'ortografia', label: 'Ortografía', count: 1 },
      { key: 'rareza', label: 'rareza', count: 2 },
      { key: 'otra', label: 'otra', count: 1 }
    ])
  })
})

describe('deriveWaitingView', () => {
  it('prepares the text until the hub reports a pass', () => {
    const view = deriveWaitingView(beginWaiting(), 0)
    expect([view.headline, view.detail]).toEqual(['Preparando tu texto', 'Abriendo el manuscrito en Stylistic Hub…'])
    expect(view.nodes.map(function (n) { return n.status })).toEqual(['active', 'pending', 'pending', 'pending', 'pending', 'pending'])
    expect(view.sections).toBeNull()
  })

  it('marks the instructions node skipped when no instructions pass ran, and done when one did', () => {
    const skipped = deriveWaitingView(recordProgress(beginWaiting(), { pass: 'correction', section: 'writing' }, 0), 0)
    expect(skipped.nodes[2]?.status).toBe('skipped')
    expect(skipped.nodes[2]?.srPrefix).toBe('Omitido: ')
    let st = recordProgress(beginWaiting(), { pass: 'instructions', section: 'reading' }, 0)
    st = recordProgress(st, { pass: 'correction', section: 'reading' }, 1000)
    expect(deriveWaitingView(st, 1000).nodes[2]?.status).toBe('done')
  })

  it('says what each pass is doing, with the section pills', () => {
    const check = deriveWaitingView(recordProgress(beginWaiting(), { pass: 'static-check', section: 'reading' }, 0), 0)
    expect(check.headline).toBe('Revisión rápida')
    expect(check.sections).toBeNull()
    const instr = deriveWaitingView(recordProgress(beginWaiting(), { pass: 'instructions', section: 'checking' }, 0), 0)
    expect([instr.headline, instr.detail]).toEqual(['Aplicando tus instrucciones', 'Asegurándonos de no olvidar ninguna…'])
    expect(instr.sections?.map(function (p) { return p.status })).toEqual(['done', 'done', 'active'])
  })

  it('rotates the focus line while correction reads, every 2600 ms', () => {
    const st = recordProgress(beginWaiting(), { pass: 'correction', section: 'reading' }, 1000)
    expect(deriveWaitingView(st, 1000).detail).toBe('Afinando el ritmo de tus frases…')
    expect(deriveWaitingView(st, 1000 + 2600).detail).toBe('Revisando cada coma y cada raya…')
    expect(deriveWaitingView(st, 1000 + 2600 * 6).detail).toBe('Afinando el ritmo de tus frases…')
    expect(deriveWaitingView(st, 1000).categories?.map(function (c) { return c.tone })).toEqual(['focus', 'idle', 'idle', 'idle', 'idle', 'idle'])
  })

  it('raises the +1 notices from the fixed schedule while correction writes', () => {
    const st = recordProgress(beginWaiting(), { pass: 'correction', section: 'writing' }, 0)
    expect(deriveWaitingView(st, 100).toast).toBeNull()
    const first = deriveWaitingView(st, 1500)
    expect(first.toast).toEqual({ key: 0, text: '+1 Ortografía' })
    expect(first.categories?.[5]?.tone).toBe('lit')
    const later = deriveWaitingView(st, 1500 + 1900)
    expect(later.toast).toBeNull()
    expect(later.categories?.[5]?.tone).toBe('seen')
    expect(deriveWaitingView(st, 1500), 'the same moment draws the same thing').toEqual(first)
  })

  it('keeps the stamps of a pass and restarts them with the next', () => {
    let st = recordProgress(beginWaiting(), { pass: 'correction', section: 'reading' }, 1000)
    st = recordProgress(st, { pass: 'correction', section: 'reading' }, 5000)
    expect(st.sectionStartedAtMs.reading).toBe(1000)
    st = recordProgress(st, { pass: 'instructions', section: 'reading' }, 9000)
    expect(st.sectionStartedAtMs).toEqual({ reading: 9000 })
    expect(recordProgress(st, undefined, 10000)).toBe(st)
    expect(recordProgress(st, { pass: 'future', section: 'reading' }, 10000)).toBe(st)
  })

  it('shows the location step, then the marking card with the tally of what is marked', () => {
    const located = deriveWaitingView(enterLocating(beginWaiting()), 0)
    expect([located.headline, located.detail]).toEqual(['Sugerencias validadas', 'Ubicándolas en tu documento.'])
    expect(located.activeIndex).toBe(4)
    let st = recordMarking(enterLocating(beginWaiting()), s('a', 'estilo'), 3)
    let view = deriveWaitingView(st, 0)
    expect(view.headline).toBe('Marcando cambios en Word')
    expect(view.detail).toBe('0 de 3')
    expect(view.tally).toBe('Llevando cada sugerencia a su lugar…')
    expect(view.card?.kind).toBe('Cambio con control de cambios')
    st = recordMarking(recordMarking(st, s('b', 'Estilo', 'comment-only'), 3), s('c', 'rareza'), 3)
    view = deriveWaitingView(st, 0)
    expect(view.tally).toBe('En tu documento: Estilo 2')
    expect(view.marked).toBe(2)
    expect(view.card?.category).toBe('rareza')
  })

  it('writes a comment-only card without a suggested text, and the profile note while it is pending', () => {
    const st = { ...recordMarking(beginWaiting(), s('a', 'estilo', 'comment-only'), 1), profile: 'pending' }
    const view = deriveWaitingView(st, 0)
    expect(view.card?.isComment).toBe(true)
    expect(view.card?.kind).toBe('Comentario al margen')
    expect(view.card?.suggestedText).toBe('')
    expect(view.profileNote).toBe('Aprendiendo tu estilo')
  })
})

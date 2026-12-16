import { describe, expect, it } from 'vitest'
import { describeApplyError, failureDetail, failureHeadline } from './failure'

describe('failureHeadline', () => {
  it('says not found for a missing target and could not apply for every other reason', () => {
    expect(failureHeadline({ anchor: 'perro' }, 'not-found')).toBe('No encontrado: "perro"')
    expect(failureHeadline({ anchor: 'perro' }, 'ambiguous')).toBe('No se pudo aplicar: "perro"')
    expect(failureHeadline({ anchor: 'perro' }, undefined)).toBe('No se pudo aplicar: "perro"')
  })
})

describe('failureDetail', () => {
  it('has no detail for not-found', () => {
    expect(failureDetail('not-found', 'Anchor no encontrado en el contexto')).toBeUndefined()
  })

  it('uses the fixed text of the reason', () => {
    expect(failureDetail('paragraph-changed', 'x')).toBe('El párrafo cambió. Vuelve a analizarlo.')
    expect(failureDetail('conflict', 'x')).toBe('En conflicto con otra sugerencia del mismo texto.')
    expect(failureDetail('ambiguous', 'x')).toBe('El texto aparece varias veces en el párrafo.')
    expect(failureDetail('unsupported-paragraph-edit', 'x')).toBe('Los cambios entre párrafos aún no se pueden aplicar.')
  })

  it('falls back to the adapter message, verbatim', () => {
    expect(failureDetail('command-error', 'Anchor cubierto por un Content Control existente')).toBe(
      'Anchor cubierto por un Content Control existente'
    )
    expect(failureDetail('command-error', undefined)).toBeUndefined()
  })
})

describe('describeApplyError', () => {
  function named(name: string, message: string): Error {
    const error = new Error(message)
    error.name = name
    return error
  }

  it('maps the errors word.ts throws', () => {
    expect(describeApplyError(named('TargetNotFound', 'gone')).reason).toBe('not-found')
    expect(describeApplyError(named('AmbiguousTarget', 'x'))).toEqual({
      reason: 'ambiguous',
      message: 'El texto aparece varias veces en el párrafo.'
    })
  })

  it('keeps the message of any other error and names a missing one', () => {
    expect(describeApplyError(named('UnsupportedContent', 'nested sdt'))).toEqual({ reason: 'command-error', message: 'nested sdt' })
    expect(describeApplyError(undefined)).toEqual({ reason: 'command-error', message: 'Error desconocido al aplicar sugerencia' })
  })
})

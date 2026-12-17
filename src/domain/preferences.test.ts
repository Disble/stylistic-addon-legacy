import { describe, expect, it } from 'vitest'
import { createLocalPreferences, isSettingsDirty, normalizeInstructions, saveFailureMessage } from './preferences'
import type { KeyValue, SettingsValues } from './preferences.types'

/** An in-memory key-value store. */
function memory(initial: { [key: string]: string } = {}): KeyValue & { data: { [key: string]: string } } {
  const data = initial
  return {
    data: data,
    get: function (key) {
      return data[key]
    },
    set: function (key, value) {
      data[key] = value
    }
  }
}

/** The settings as saved. */
const SAVED: SettingsValues = {
  correctionInstructions: 'vigila -mente',
  profile: 'general',
  reportApplyFailures: true,
  insertWordComments: true
}

describe('normalizeInstructions', () => {
  it('trims, and turns blank into null', () => {
    expect(normalizeInstructions('  hola ')).toBe('hola')
    expect(normalizeInstructions('   ')).toBeNull()
    expect(normalizeInstructions(null)).toBeNull()
  })
})

describe('isSettingsDirty', () => {
  it('is clean when nothing differs, whitespace around the instructions included', () => {
    expect(isSettingsDirty(SAVED, SAVED)).toBe(false)
    expect(isSettingsDirty({ ...SAVED, correctionInstructions: '  vigila -mente  ' }, SAVED)).toBe(false)
  })

  it('is dirty when any of the four values differs', () => {
    expect(isSettingsDirty({ ...SAVED, correctionInstructions: null }, SAVED)).toBe(true)
    expect(isSettingsDirty({ ...SAVED, profile: 'ensayo-academico' }, SAVED)).toBe(true)
    expect(isSettingsDirty({ ...SAVED, reportApplyFailures: false }, SAVED)).toBe(true)
    expect(isSettingsDirty({ ...SAVED, insertWordComments: false }, SAVED)).toBe(true)
  })

  it('treats empty and null instructions as the same', () => {
    expect(isSettingsDirty({ ...SAVED, correctionInstructions: '' }, { ...SAVED, correctionInstructions: null })).toBe(false)
  })
})

describe('saveFailureMessage', () => {
  it('says what the hub answered', () => {
    expect(saveFailureMessage({ status: 401 })).toBe('Stylistic Hub rechazó el token de este panel. Ábrelo de nuevo desde el hub.')
    expect(saveFailureMessage({ status: 400 })).toBe('Las instrucciones no cumplen el formato esperado.')
    expect(saveFailureMessage({ status: 500 })).toBe('No se pudo guardar la configuración.')
  })

  it('says the server could not be reached when there was no answer', () => {
    expect(saveFailureMessage(new Error('sin respuesta del hub'))).toBe('No pudimos conectar con el servidor. Verificá tu conexión.')
  })
})

describe('createLocalPreferences', () => {
  it('defaults to the first profile and both switches on', () => {
    const prefs = createLocalPreferences(memory())
    expect(prefs.profile()).toBe('narrativa-literaria')
    expect(prefs.reportApplyFailures()).toBe(true)
    expect(prefs.insertWordComments()).toBe(true)
  })

  it('saves under the main add-in keys and reads them back', () => {
    const store = memory()
    const prefs = createLocalPreferences(store)
    prefs.save({ profile: 'periodismo-cultural', reportApplyFailures: false, insertWordComments: false })
    expect(store.data).toEqual({
      'stylistic.preferences.analysis-profile.v1': 'periodismo-cultural',
      'stylistic.preferences.apply-failure-reporting.v1': 'off',
      'stylistic.preferences.word-comments.v1': 'off'
    })
    expect(prefs.profile()).toBe('periodismo-cultural')
    expect(prefs.reportApplyFailures()).toBe(false)
    expect(prefs.insertWordComments()).toBe(false)
  })

  it('ignores a stored profile it does not offer and a switch that is neither on nor off', () => {
    const prefs = createLocalPreferences(
      memory({
        'stylistic.preferences.analysis-profile.v1': 'inventado',
        'stylistic.preferences.word-comments.v1': 'maybe'
      })
    )
    expect(prefs.profile()).toBe('narrativa-literaria')
    expect(prefs.insertWordComments()).toBe(true)
  })

  it('falls back to the defaults when the store throws', () => {
    const prefs = createLocalPreferences({
      get: function () {
        throw new Error('blocked')
      },
      set: function () {
        throw new Error('blocked')
      }
    })
    expect(prefs.profile()).toBe('narrativa-literaria')
    expect(prefs.reportApplyFailures()).toBe(true)
  })
})

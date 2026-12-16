import type { AnalysisProfileId } from '../hub'

/** The profiles the hub offers, in the order and with the labels of the main add-in's selector. */
export const PROFILES: { id: AnalysisProfileId; label: string }[] = [
  { id: 'narrativa-literaria', label: 'Literatura de ficción' },
  { id: 'general', label: 'General' },
  { id: 'ensayo-academico', label: 'Ensayo académico' },
  { id: 'periodismo-cultural', label: 'Periodismo cultural' }
]
export const DEFAULT_PROFILE: AnalysisProfileId = 'narrativa-literaria'
export const CORRECTION_INSTRUCTIONS_MAX_LENGTH = 4000

export const SETTINGS_SAVED_MESSAGE = 'Configuración guardada.'
const SAVE_FAILED = 'No se pudo guardar la configuración.'
const SAVE_INVALID = 'Las instrucciones no cumplen el formato esperado.'
const SAVE_UNAUTHENTICATED = 'Stylistic Hub rechazó el token de este panel. Ábrelo de nuevo desde el hub.'
const SAVE_NETWORK = 'No pudimos conectar con el servidor. Verificá tu conexión.'

/** What the user can change in the settings view. */
export interface SettingsValues {
  correctionInstructions: string | null
  profile: AnalysisProfileId
  reportApplyFailures: boolean
  insertWordComments: boolean
}

/** Trims the instructions; a blank text becomes null, which clears them (SettingsView.helpers). */
export function normalizeInstructions(text: string | null | undefined): string | null {
  const trimmed = (text || '').replace(/^\s+|\s+$/g, '')
  return trimmed.length === 0 ? null : trimmed
}

/** Whether the draft differs from what is saved, in any of the four values. */
export function isSettingsDirty(draft: SettingsValues, saved: SettingsValues): boolean {
  return (
    normalizeInstructions(draft.correctionInstructions) !== normalizeInstructions(saved.correctionInstructions) ||
    draft.profile !== saved.profile ||
    draft.reportApplyFailures !== saved.reportApplyFailures ||
    draft.insertWordComments !== saved.insertWordComments
  )
}

/** The inline text for a failed save: by what the hub answered, or that it did not answer. */
export function saveFailureMessage(error: unknown): string {
  const status = error ? (error as { status?: number }).status : undefined
  if (status === 401) return SAVE_UNAUTHENTICATED
  if (status === 400) return SAVE_INVALID
  if (status === undefined && error) return SAVE_NETWORK
  return SAVE_FAILED
}

/** Where the per-user preferences live. */
export interface KeyValue {
  get(key: string): string | undefined
  set(key: string, value: string): void
}

const PROFILE_KEY = 'stylistic.preferences.analysis-profile.v1'
const APPLY_FAILURE_KEY = 'stylistic.preferences.apply-failure-reporting.v1'
const WORD_COMMENTS_KEY = 'stylistic.preferences.word-comments.v1'

export interface LocalPreferences {
  profile(): AnalysisProfileId
  reportApplyFailures(): boolean
  insertWordComments(): boolean
  save(values: Pick<SettingsValues, 'profile' | 'reportApplyFailures' | 'insertWordComments'>): void
}

function readSwitch(store: KeyValue, key: string): boolean {
  let stored: string | undefined
  try {
    stored = store.get(key)
  } catch (ignored) {
    stored = undefined
  }
  // Anything but the two words reads as unset, and both switches default to on.
  return stored === 'off' ? false : true
}

/** The preferences the main add-in keeps in OfficeRuntime.storage, under the same keys and values. */
export function createLocalPreferences(store: KeyValue): LocalPreferences {
  return {
    profile: function () {
      let stored: string | undefined
      try {
        stored = store.get(PROFILE_KEY)
      } catch (ignored) {
        stored = undefined
      }
      for (let i = 0; i < PROFILES.length; i++) {
        if ((PROFILES[i] as { id: AnalysisProfileId }).id === stored) return stored as AnalysisProfileId
      }
      return DEFAULT_PROFILE
    },
    reportApplyFailures: function () {
      return readSwitch(store, APPLY_FAILURE_KEY)
    },
    insertWordComments: function () {
      return readSwitch(store, WORD_COMMENTS_KEY)
    },
    save: function (values) {
      store.set(PROFILE_KEY, values.profile)
      store.set(APPLY_FAILURE_KEY, values.reportApplyFailures ? 'on' : 'off')
      store.set(WORD_COMMENTS_KEY, values.insertWordComments ? 'on' : 'off')
    }
  }
}

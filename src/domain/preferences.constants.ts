import type { AnalysisProfileId } from './hubWire.types'

/** The profiles the hub offers, in the order and with the labels of the main add-in's selector. */
export const PROFILES: { id: AnalysisProfileId; label: string }[] = [
  { id: 'narrativa-literaria', label: 'Literatura de ficción' },
  { id: 'general', label: 'General' },
  { id: 'ensayo-academico', label: 'Ensayo académico' },
  { id: 'periodismo-cultural', label: 'Periodismo cultural' }
]

/** The profile used until the user picks one. */
export const DEFAULT_PROFILE: AnalysisProfileId = 'narrativa-literaria'

/** The longest correction instructions the hub accepts. */
export const CORRECTION_INSTRUCTIONS_MAX_LENGTH = 4000

/** Said when the settings were saved. */
export const SETTINGS_SAVED_MESSAGE = 'Configuración guardada.'

/** Said when saving failed for an unknown reason. */
export const SAVE_FAILED = 'No se pudo guardar la configuración.'

/** Said when the hub refused the instructions. */
export const SAVE_INVALID = 'Las instrucciones no cumplen el formato esperado.'

/** Said when the hub rejected the pane's token. */
export const SAVE_UNAUTHENTICATED = 'Stylistic Hub rechazó el token de este panel. Ábrelo de nuevo desde el hub.'

/** Said when the hub could not be reached. */
export const SAVE_NETWORK = 'No pudimos conectar con el servidor. Verificá tu conexión.'

/** Where the chosen profile is stored. */
export const PROFILE_KEY = 'stylistic.preferences.analysis-profile.v1'

/** Where the apply-failure reporting switch is stored. */
export const APPLY_FAILURE_KEY = 'stylistic.preferences.apply-failure-reporting.v1'

/** Where the Word-comments switch is stored. */
export const WORD_COMMENTS_KEY = 'stylistic.preferences.word-comments.v1'
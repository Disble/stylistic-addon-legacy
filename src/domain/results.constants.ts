import type { CardGroup, ChipSpec } from './results.types'

/** The heading of each group of cards. */
export const GROUP_LABELS: { [group: string]: string } = { active: 'Por revisar', processed: 'Revisadas', failed: 'No aplicadas' }

/** The order of the groups of cards. */
export const GROUP_ORDER: CardGroup[] = ['active', 'processed', 'failed']

/** Said when there are no suggestions. */
export const NO_RESULTS_MESSAGE = 'No hay sugerencias para mostrar.'

/** Said when the filter hides every suggestion. */
export const NO_RESULTS_IN_FILTER_MESSAGE = 'Sin sugerencias en este filtro.'

/** The filter chips, in order. */
export const CHIP_SPECS: ChipSpec[] = [
  { filter: 'all', label: 'Todas', tone: 'neutral', ariaPrefix: 'Mostrar todas las sugerencias' },
  { filter: 'high', label: 'Alta', tone: 'danger', ariaPrefix: 'Mostrar sugerencias de severidad alta' },
  { filter: 'medium', label: 'Media', tone: 'warning', ariaPrefix: 'Mostrar sugerencias de severidad media' },
  { filter: 'low', label: 'Baja', tone: 'brand', ariaPrefix: 'Mostrar sugerencias de severidad baja' },
  { filter: 'accepted', label: 'Aceptadas', tone: 'success', ariaPrefix: 'Mostrar sugerencias aceptadas' },
  { filter: 'rejected', label: 'Rechazadas', tone: 'neutral', ariaPrefix: 'Mostrar sugerencias rechazadas' },
  { filter: 'failed', label: 'No aplicadas', tone: 'warning', ariaPrefix: 'Mostrar sugerencias no aplicadas' }
]

/** The note under the summary strip. */
export const STRIP_REVIEW_NOTE = 'Revísalos aquí o con el control de cambios de Word.'

/** The strip's note while the style profile updates. */
export const STRIP_PROFILE_PENDING = 'Tu perfil de estilo se actualiza en segundo plano.'

/** The strip's note once the style profile is up to date. */
export const STRIP_PROFILE_DONE = 'Tu perfil de estilo ya está al día.'
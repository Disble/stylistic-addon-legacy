/** Said when the document has no text. */
export const EMPTY_DOCUMENT_MESSAGE = 'El documento está vacío. Escribe algo primero.'

/** Said when asking the hub for the analysis failed. */
export const POLL_FAILED_MESSAGE = 'La consulta del análisis falló localmente: {message}. Reintentá la consulta.'

/** Said when asking again failed too. */
export const RETRY_FAILED_MESSAGE = 'La consulta volvió a fallar localmente: {message}. Puedes reintentar otra vez.'

/** Said when a change cannot be resolved from the pane because Track Changes is on. */
export const TRACKED_MESSAGE =
  'El documento tiene activado el control de cambios: acepta o rechaza este cambio desde la pestaña Revisar de Word.'

/** How often the hub is asked about a running analysis. */
export const POLL_INTERVAL_MS = 1000

/** The author of the changes the pane marks. */
export const AUTHOR = 'Stylistic'

/** The note on a card the user resolved in Word. */
export const RESOLVED_OUTSIDE_NOTE = 'Resuelta fuera de Stylistic.'
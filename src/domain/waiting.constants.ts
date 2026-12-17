import type { NodeId } from './waiting.types'

/** The six steps of the journey. */
export const JOURNEY_NODES: { id: NodeId; label: string }[] = [
  { id: 'text', label: 'Texto' },
  { id: 'checks', label: 'Revisión' },
  { id: 'instructions', label: 'Instrucciones' },
  { id: 'correction', label: 'Corrección' },
  { id: 'location', label: 'Ubicación' },
  { id: 'marking', label: 'Marcado' }
]

/** The journey step each hub pass belongs to. */
export const NODE_BY_PASS: { [pass: string]: NodeId } = { 'static-check': 'checks', instructions: 'instructions', correction: 'correction' }

/** The three sections of a pass. */
export const SECTION_PILLS: { section: string; label: string }[] = [
  { section: 'reading', label: 'Leyendo' },
  { section: 'writing', label: 'Anotando' },
  { section: 'checking', label: 'Repasando' }
]

/** What a screen reader says before a step's name, by status. */
export const NODE_SR_PREFIX: { [status: string]: string } = { done: 'Completado: ', active: 'En curso: ', pending: 'Pendiente: ', skipped: 'Omitido: ' }

/** What a screen reader says before a section's name, by status. */
export const SECTION_SR_PREFIX: { [status: string]: string } = { done: 'Hecho: ', active: 'Ahora: ', pending: 'Después: ' }

/** The text while the document is being sent. */
export const PREPARING_COPY = { headline: 'Preparando tu texto', detail: 'Abriendo el manuscrito en Stylistic Hub…' }

/** The text during the static check. */
export const STATIC_CHECK_COPY = { headline: 'Revisión rápida', detail: 'Ortografía, frases gastadas y hábitos de estilo. Sin IA.' }

/** The text while the instructions are applied, by section. */
export const INSTRUCTIONS_COPY: { [section: string]: string } = {
  reading: 'Leyendo tus instrucciones con calma…',
  writing: 'Tomando nota de cómo quieres tu texto…',
  checking: 'Asegurándonos de no olvidar ninguna…'
}

/** The text while the correction writes or checks. */
export const CORRECTION_DETAIL: { [section: string]: string } = { writing: 'Anotando sugerencias al margen…', checking: 'Una última lectura antes de entregártelas…' }

/** The text while suggestions are placed in the document. */
export const LOCATING_COPY = { headline: 'Sugerencias validadas', detail: 'Ubicándolas en tu documento.' }

/** The headline while Word marks the changes. */
export const MARKING_HEADLINE = 'Marcando cambios en Word'

/** The texts of the marking screen. */
export const MARKING_COPY = {
  change: 'Cambio con control de cambios',
  comment: 'Comentario al margen',
  tallyEmpty: 'Llevando cada sugerencia a su lugar…',
  tallyPrefix: 'En tu documento: ',
  profile: 'Aprendiendo tu estilo'
}

/** The categories in the order they take the focus. */
export const FOCUS_ORDER = ['estilo', 'puntuacion', 'lexico', 'gramatica', 'tipografia', 'ortografia']

/** The line shown while each category has the focus. */
export const FOCUS_LINES: { [key: string]: string } = {
  ortografia: 'Repasando la ortografía con lupa…',
  puntuacion: 'Revisando cada coma y cada raya…',
  lexico: 'Buscando la palabra justa…',
  gramatica: 'Comprobando que cada frase concuerde…',
  tipografia: 'Mirando comillas, rayas y espacios…',
  estilo: 'Afinando el ritmo de tus frases…'
}

/** The display name of each known category. */
export const CATEGORY_LABELS: { [key: string]: string } = {
  estilo: 'Estilo',
  puntuacion: 'Puntuación',
  lexico: 'Léxico',
  gramatica: 'Gramática',
  tipografia: 'Tipografía',
  ortografia: 'Ortografía'
}

/** How long a category keeps the focus. */
export const FOCUS_ROTATION_MS = 2600

/** The categories that light up, in order, while the hub writes. */
export const BEAT_SEQUENCE = [
  'ortografia', 'puntuacion', 'estilo', 'lexico', 'gramatica', 'puntuacion', 'estilo', 'tipografia', 'lexico', 'ortografia',
  'estilo', 'puntuacion', 'gramatica', 'lexico', 'estilo', 'tipografia', 'puntuacion', 'ortografia', 'estilo', 'lexico'
]

/** How long a toast stays lit after a beat. */
export const TOAST_VISIBLE_MS = 1800

/** When each beat of the sequence falls. */
export const BEAT_TIMES_MS: number[] = (function (): number[] {
  const times: number[] = []
  for (let i = 0, t = 0; i < BEAT_SEQUENCE.length; i++) {
    t += 1400 + ((i * 37) % 11) * 250
    times.push(t)
  }
  return times
})()

/** How long the whole sequence takes before it repeats. */
export const BEAT_PERIOD_MS = BEAT_TIMES_MS[BEAT_TIMES_MS.length - 1] as number

/** The accented letters and what they become. */
export const DIACRITICS: { [char: string]: string } = { á: 'a', é: 'e', í: 'i', ó: 'o', ú: 'u', ü: 'u', ñ: 'n' }
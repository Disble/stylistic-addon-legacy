// What the waiting screen draws, derived from the progress the flow reports and the local clock (AnalysisWaitingState
// and AnalysisWaitingView in the main add-in). Pure: the same state and time always give the same view.
import type { Suggestion } from './suggestion'

export type Stage = 'analyzing' | 'locating' | 'marking'
export type NodeId = 'text' | 'checks' | 'instructions' | 'correction' | 'location' | 'marking'
export type NodeStatus = 'done' | 'active' | 'pending' | 'skipped'

export interface Progress {
  pass: string
  section: string
}

export interface WaitingState {
  stage: Stage
  progress: Progress | null
  sawInstructions: boolean
  /** When each section of the current pass was first seen. */
  sectionStartedAtMs: { [section: string]: number }
  marking: { current: Suggestion; total: number; markedCategories: string[] } | null
  profile: string | undefined
}

export const JOURNEY_NODES: { id: NodeId; label: string }[] = [
  { id: 'text', label: 'Texto' },
  { id: 'checks', label: 'Revisión' },
  { id: 'instructions', label: 'Instrucciones' },
  { id: 'correction', label: 'Corrección' },
  { id: 'location', label: 'Ubicación' },
  { id: 'marking', label: 'Marcado' }
]

const NODE_BY_PASS: { [pass: string]: NodeId } = { 'static-check': 'checks', instructions: 'instructions', correction: 'correction' }
const SECTION_PILLS: { section: string; label: string }[] = [
  { section: 'reading', label: 'Leyendo' },
  { section: 'writing', label: 'Anotando' },
  { section: 'checking', label: 'Repasando' }
]
const NODE_SR_PREFIX: { [status: string]: string } = { done: 'Completado: ', active: 'En curso: ', pending: 'Pendiente: ', skipped: 'Omitido: ' }
const SECTION_SR_PREFIX: { [status: string]: string } = { done: 'Hecho: ', active: 'Ahora: ', pending: 'Después: ' }

export const PREPARING_COPY = { headline: 'Preparando tu texto', detail: 'Abriendo el manuscrito en Stylistic Hub…' }
const STATIC_CHECK_COPY = { headline: 'Revisión rápida', detail: 'Ortografía, frases gastadas y hábitos de estilo. Sin IA.' }
const INSTRUCTIONS_COPY: { [section: string]: string } = {
  reading: 'Leyendo tus instrucciones con calma…',
  writing: 'Tomando nota de cómo quieres tu texto…',
  checking: 'Asegurándonos de no olvidar ninguna…'
}
const CORRECTION_DETAIL: { [section: string]: string } = { writing: 'Anotando sugerencias al margen…', checking: 'Una última lectura antes de entregártelas…' }
const LOCATING_COPY = { headline: 'Sugerencias validadas', detail: 'Ubicándolas en tu documento.' }
export const MARKING_HEADLINE = 'Marcando cambios en Word'
export const CANCEL_HINTS = {
  beforeMarking: { ask: '', confirm: 'Se pierde lo que ya llevamos corregido.' },
  marking: { ask: 'Si cancelas ahora, se conservan los cambios ya marcados.', confirm: 'Se conservan los cambios ya marcados.' }
}
export const MARKING_COPY = {
  change: 'Cambio con control de cambios',
  comment: 'Comentario al margen',
  tallyEmpty: 'Llevando cada sugerencia a su lugar…',
  tallyPrefix: 'En tu documento: ',
  profile: 'Aprendiendo tu estilo'
}

export const FOCUS_ORDER = ['estilo', 'puntuacion', 'lexico', 'gramatica', 'tipografia', 'ortografia']
const FOCUS_LINES: { [key: string]: string } = {
  ortografia: 'Repasando la ortografía con lupa…',
  puntuacion: 'Revisando cada coma y cada raya…',
  lexico: 'Buscando la palabra justa…',
  gramatica: 'Comprobando que cada frase concuerde…',
  tipografia: 'Mirando comillas, rayas y espacios…',
  estilo: 'Afinando el ritmo de tus frases…'
}
const CATEGORY_LABELS: { [key: string]: string } = {
  estilo: 'Estilo',
  puntuacion: 'Puntuación',
  lexico: 'Léxico',
  gramatica: 'Gramática',
  tipografia: 'Tipografía',
  ortografia: 'Ortografía'
}
export const FOCUS_ROTATION_MS = 2600
const BEAT_SEQUENCE = [
  'ortografia', 'puntuacion', 'estilo', 'lexico', 'gramatica', 'puntuacion', 'estilo', 'tipografia', 'lexico', 'ortografia',
  'estilo', 'puntuacion', 'gramatica', 'lexico', 'estilo', 'tipografia', 'puntuacion', 'ortografia', 'estilo', 'lexico'
]
export const TOAST_VISIBLE_MS = 1800

const BEAT_TIMES_MS: number[] = []
for (let i = 0, t = 0; i < BEAT_SEQUENCE.length; i++) {
  t += 1400 + ((i * 37) % 11) * 250
  BEAT_TIMES_MS.push(t)
}
const BEAT_PERIOD_MS = BEAT_TIMES_MS[BEAT_TIMES_MS.length - 1] as number

const DIACRITICS: { [char: string]: string } = { á: 'a', é: 'e', í: 'i', ó: 'o', ú: 'u', ü: 'u', ñ: 'n' }

/** A category reduced to its identity: trimmed, lowercase, without accents (String.normalize is not in IE11). */
export function categoryKey(category: string): string {
  return category
    .replace(/^\s+|\s+$/g, '')
    .toLowerCase()
    .replace(/[áéíóúüñ]/g, function (c) {
      return DIACRITICS[c] || c
    })
}

/** The category's display name: the add-in's own when it knows it, else what the hub sent. */
export function categoryLabel(category: string): string {
  return CATEGORY_LABELS[categoryKey(category)] || category.replace(/^\s+|\s+$/g, '')
}

/** Counts the categories already marked: known ones first in their fixed order, then others by first appearance. */
export function tallyCategories(categories: string[]): { key: string; label: string; count: number }[] {
  const counts: { [key: string]: number } = {}
  const labels: { [key: string]: string } = {}
  const unknown: string[] = []
  for (let i = 0; i < categories.length; i++) {
    const key = categoryKey(categories[i] as string)
    if (key === '') continue
    counts[key] = (counts[key] || 0) + 1
    if (!CATEGORY_LABELS[key] && !labels[key]) {
      labels[key] = (categories[i] as string).replace(/^\s+|\s+$/g, '')
      unknown.push(key)
    }
  }
  const order = FOCUS_ORDER.concat(unknown)
  const out: { key: string; label: string; count: number }[] = []
  for (let i = 0; i < order.length; i++) {
    const key = order[i] as string
    if (counts[key]) out.push({ key: key, label: CATEGORY_LABELS[key] || (labels[key] as string), count: counts[key] as number })
  }
  return out
}

export function beginWaiting(): WaitingState {
  return { stage: 'analyzing', progress: null, sawInstructions: false, sectionStartedAtMs: {}, marking: null, profile: undefined }
}

/**
 * Records what the hub reported while the analysis is polled. Each section of a pass is stamped the first time it
 * is seen, and the stamps restart with the pass; a view without progress keeps the stamps and the last progress.
 */
export function recordProgress(state: WaitingState, progress: Progress | undefined, nowMs: number): WaitingState {
  if (!progress) return state
  if (!NODE_BY_PASS[progress.pass]) return state
  const samePass = !!state.progress && state.progress.pass === progress.pass
  const stamps: { [section: string]: number } = {}
  if (samePass) for (const key in state.sectionStartedAtMs) stamps[key] = state.sectionStartedAtMs[key] as number
  if (stamps[progress.section] === undefined) stamps[progress.section] = nowMs
  return {
    stage: state.stage,
    progress: progress,
    sawInstructions: state.sawInstructions || progress.pass === 'instructions',
    sectionStartedAtMs: stamps,
    marking: state.marking,
    profile: state.profile
  }
}

export function enterLocating(state: WaitingState): WaitingState {
  return { ...state, stage: 'locating' }
}

/** Records the suggestion Word is about to mark; the one before it now counts as marked. */
export function recordMarking(state: WaitingState, current: Suggestion, total: number): WaitingState {
  const previous = state.marking
  const done = previous ? previous.markedCategories.concat([previous.current.category]) : []
  return { ...state, stage: 'marking', marking: { current: current, total: total, markedCategories: done } }
}

function beatTimeMs(index: number): number {
  return Math.floor(index / BEAT_TIMES_MS.length) * BEAT_PERIOD_MS + (BEAT_TIMES_MS[index % BEAT_TIMES_MS.length] as number)
}

function countBeats(elapsedMs: number): number {
  if (elapsedMs <= 0) return 0
  const cycles = Math.floor(elapsedMs / BEAT_PERIOD_MS)
  const rest = elapsedMs - cycles * BEAT_PERIOD_MS
  let n = 0
  for (let i = 0; i < BEAT_TIMES_MS.length; i++) if ((BEAT_TIMES_MS[i] as number) <= rest) n++
  return cycles * BEAT_TIMES_MS.length + n
}

export interface WaitingView {
  headline: string
  detail: string
  nodes: { id: NodeId; label: string; status: NodeStatus; srPrefix: string }[]
  /** Index of the active node. */
  activeIndex: number
  sections: { section: string; label: string; status: 'done' | 'active' | 'pending'; srPrefix: string }[] | null
  categories: { key: string; label: string; tone: 'lit' | 'focus' | 'seen' | 'idle' }[] | null
  toast: { key: number; text: string } | null
  card: { id: string; category: string; kind: string; isComment: boolean; anchor: string; suggestedText: string; justification: string } | null
  tally: string | null
  marked: number
  total: number
  profileNote: string | null
}

function activeNodeId(state: WaitingState): NodeId {
  if (state.stage === 'marking') return 'marking'
  if (state.stage === 'locating') return 'location'
  return state.progress ? (NODE_BY_PASS[state.progress.pass] as NodeId) : 'text'
}

export function deriveWaitingView(state: WaitingState, nowMs: number): WaitingView {
  const progress = state.progress
  const activeId = activeNodeId(state)
  let activeIndex = 0
  for (let i = 0; i < JOURNEY_NODES.length; i++) if ((JOURNEY_NODES[i] as { id: NodeId }).id === activeId) activeIndex = i
  const nodes = JOURNEY_NODES.map(function (node, index) {
    const status: NodeStatus = index === activeIndex ? 'active' : index > activeIndex ? 'pending' : node.id === 'instructions' && !state.sawInstructions ? 'skipped' : 'done'
    return { id: node.id, label: node.label, status: status, srPrefix: NODE_SR_PREFIX[status] as string }
  })

  let focus: string | null = null
  let lit: string | null = null
  let seen: { [key: string]: boolean } = {}
  let beats = 0
  let toast: WaitingView['toast'] = null
  if (state.stage === 'analyzing' && progress && progress.pass === 'correction') {
    const started = function (section: string): number {
      const at = state.sectionStartedAtMs[section]
      return at === undefined ? nowMs : at
    }
    if (progress.section === 'reading') {
      focus = FOCUS_ORDER[Math.floor(Math.max(0, nowMs - started('reading')) / FOCUS_ROTATION_MS) % FOCUS_ORDER.length] as string
    } else if (progress.section === 'checking') {
      const writing = state.sectionStartedAtMs.writing
      beats = writing === undefined ? 0 : countBeats(started('checking') - writing)
    } else {
      const elapsed = nowMs - started('writing')
      beats = countBeats(elapsed)
      for (let i = 0; i < Math.min(beats, BEAT_SEQUENCE.length); i++) seen[BEAT_SEQUENCE[i] as string] = true
      if (beats > 0 && elapsed - beatTimeMs(beats - 1) < TOAST_VISIBLE_MS) {
        lit = BEAT_SEQUENCE[(beats - 1) % BEAT_SEQUENCE.length] as string
        toast = { key: beats - 1, text: '+1 ' + categoryLabel(lit) }
      }
    }
  }

  let headline: string
  let detail: string
  if (state.stage === 'marking') {
    headline = MARKING_HEADLINE
    detail = state.marking ? state.marking.markedCategories.length + ' de ' + state.marking.total : MARKING_COPY.tallyEmpty
  } else if (state.stage === 'locating') {
    headline = LOCATING_COPY.headline
    detail = LOCATING_COPY.detail
  } else if (!progress) {
    headline = PREPARING_COPY.headline
    detail = PREPARING_COPY.detail
  } else if (progress.pass === 'static-check') {
    headline = STATIC_CHECK_COPY.headline
    detail = STATIC_CHECK_COPY.detail
  } else if (progress.pass === 'instructions') {
    headline = 'Aplicando tus instrucciones'
    detail = INSTRUCTIONS_COPY[progress.section] || ''
  } else {
    headline = 'Corrigiendo tu estilo'
    detail = progress.section === 'reading' && focus ? (FOCUS_LINES[focus] as string) : CORRECTION_DETAIL[progress.section === 'reading' ? 'writing' : progress.section] || ''
  }

  let sections: WaitingView['sections'] = null
  if (state.stage === 'analyzing' && progress && progress.pass !== 'static-check') {
    let current = 0
    for (let i = 0; i < SECTION_PILLS.length; i++) if ((SECTION_PILLS[i] as { section: string }).section === progress.section) current = i
    sections = SECTION_PILLS.map(function (pill, index) {
      const status: 'done' | 'active' | 'pending' = index < current ? 'done' : index === current ? 'active' : 'pending'
      return { section: pill.section, label: pill.label, status: status, srPrefix: SECTION_SR_PREFIX[status] as string }
    })
  }

  let categories: WaitingView['categories'] = null
  if (state.stage === 'analyzing' && progress && progress.pass === 'correction' && (progress.section === 'reading' || progress.section === 'writing')) {
    categories = FOCUS_ORDER.map(function (key) {
      const tone: 'lit' | 'focus' | 'seen' | 'idle' = key === lit ? 'lit' : key === focus ? 'focus' : seen[key] ? 'seen' : 'idle'
      return { key: key, label: categoryLabel(key), tone: tone }
    })
  }

  let card: WaitingView['card'] = null
  let tally: string | null = null
  const marking = state.stage === 'marking' ? state.marking : null
  if (marking) {
    const s = marking.current
    const isComment = s.type === 'comment-only'
    card = {
      id: s.id,
      category: categoryLabel(s.category),
      kind: isComment ? MARKING_COPY.comment : MARKING_COPY.change,
      isComment: isComment,
      anchor: s.anchor,
      suggestedText: isComment ? '' : s.suggestedText || '',
      justification: s.justification
    }
    const counted = tallyCategories(marking.markedCategories)
    tally =
      counted.length === 0
        ? MARKING_COPY.tallyEmpty
        : MARKING_COPY.tallyPrefix + counted.map(function (e) { return e.label + ' ' + e.count }).join(' · ')
  }

  return {
    headline: headline,
    detail: detail,
    nodes: nodes,
    activeIndex: activeIndex,
    sections: sections,
    categories: categories,
    toast: toast,
    card: card,
    tally: tally,
    marked: marking ? marking.markedCategories.length : 0,
    total: marking ? marking.total : 0,
    profileNote: state.stage !== 'analyzing' && state.profile === 'pending' ? MARKING_COPY.profile : null
  }
}

import { DIACRITICS, CATEGORY_LABELS, FOCUS_ORDER, BEAT_TIMES_MS, BEAT_PERIOD_MS, NODE_BY_PASS, JOURNEY_NODES, NODE_SR_PREFIX, FOCUS_ROTATION_MS, BEAT_SEQUENCE, TOAST_VISIBLE_MS, STATIC_CHECK_COPY, INSTRUCTIONS_COPY, FOCUS_LINES, CORRECTION_DETAIL, MARKING_HEADLINE, MARKING_COPY, LOCATING_COPY, PREPARING_COPY, SECTION_PILLS, SECTION_SR_PREFIX } from './waiting.constants'
import type { WaitingState, NodeId, WaitingView, NodeStatus, CorrectionTiming, Progress } from './waiting.types'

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

/** When the beat with this index falls. */
function beatTimeMs(index: number): number {
  return Math.floor(index / BEAT_TIMES_MS.length) * BEAT_PERIOD_MS + (BEAT_TIMES_MS[index % BEAT_TIMES_MS.length] as number)
}

/** How many beats have passed after this time. */
function countBeats(elapsedMs: number): number {
  if (elapsedMs <= 0) return 0
  const cycles = Math.floor(elapsedMs / BEAT_PERIOD_MS)
  const rest = elapsedMs - cycles * BEAT_PERIOD_MS
  let n = 0
  for (let i = 0; i < BEAT_TIMES_MS.length; i++) if ((BEAT_TIMES_MS[i] as number) <= rest) n++
  return cycles * BEAT_TIMES_MS.length + n
}

/** The journey step the state is on. */
function activeNodeId(state: WaitingState): NodeId {
  if (state.stage === 'marking') return 'marking'
  if (state.stage === 'locating') return 'location'
  return state.progress ? (NODE_BY_PASS[state.progress.pass] as NodeId) : 'text'
}

/** The journey's nodes with where each stands, and the index of the active one. */
export function journeyOf(state: WaitingState): { nodes: WaitingView['nodes']; activeIndex: number } {
  const activeId = activeNodeId(state)
  let activeIndex = 0
  for (let i = 0; i < JOURNEY_NODES.length; i++) if ((JOURNEY_NODES[i] as { id: NodeId }).id === activeId) activeIndex = i
  const nodes = JOURNEY_NODES.map(function (node, index) {
    const status: NodeStatus = index === activeIndex ? 'active' : index > activeIndex ? 'pending' : node.id === 'instructions' && !state.sawInstructions ? 'skipped' : 'done'
    return { id: node.id, label: node.label, status: status, srPrefix: NODE_SR_PREFIX[status] as string }
  })
  return { nodes: nodes, activeIndex: activeIndex }
}

/** When the section was first seen, or `nowMs` for one not seen yet. */
function startedAt(state: WaitingState, section: string, nowMs: number): number {
  const at = state.sectionStartedAtMs[section]
  return at === undefined ? nowMs : at
}

/** While the hub reads, the categories take the focus in turn. */
function readingTiming(state: WaitingState, nowMs: number): CorrectionTiming {
  const turn = Math.floor(Math.max(0, nowMs - startedAt(state, 'reading', nowMs)) / FOCUS_ROTATION_MS)
  return { focus: FOCUS_ORDER[turn % FOCUS_ORDER.length] as string, lit: null, seen: {}, toast: null }
}

/** While the hub writes, a category lights up at each beat and a toast announces it for a moment. */
function writingTiming(state: WaitingState, nowMs: number): CorrectionTiming {
  const elapsed = nowMs - startedAt(state, 'writing', nowMs)
  const beats = countBeats(elapsed)
  const seen: { [key: string]: boolean } = {}
  for (let i = 0; i < Math.min(beats, BEAT_SEQUENCE.length); i++) seen[BEAT_SEQUENCE[i] as string] = true
  if (beats > 0 && elapsed - beatTimeMs(beats - 1) < TOAST_VISIBLE_MS) {
    const lit = BEAT_SEQUENCE[(beats - 1) % BEAT_SEQUENCE.length] as string
    return { focus: null, lit: lit, seen: seen, toast: { key: beats - 1, text: '+1 ' + categoryLabel(lit) } }
  }
  return { focus: null, lit: null, seen: seen, toast: null }
}

/** The correction pass's animation state, or none outside it. While the hub checks, the beats only pass. */
export function correctionTiming(state: WaitingState, nowMs: number): CorrectionTiming {
  const progress = state.progress
  const none: CorrectionTiming = { focus: null, lit: null, seen: {}, toast: null }
  if (state.stage !== 'analyzing' || !progress || progress.pass !== 'correction') return none
  if (progress.section === 'reading') return readingTiming(state, nowMs)
  if (progress.section === 'checking') return none
  return writingTiming(state, nowMs)
}

/** The headline and detail of a pass in progress. */
function passCopy(progress: Progress, focus: string | null): { headline: string; detail: string } {
  if (progress.pass === 'static-check') return { headline: STATIC_CHECK_COPY.headline, detail: STATIC_CHECK_COPY.detail }
  if (progress.pass === 'instructions') return { headline: 'Aplicando tus instrucciones', detail: INSTRUCTIONS_COPY[progress.section] || '' }
  const reading = progress.section === 'reading'
  return {
    headline: 'Corrigiendo tu estilo',
    detail: reading && focus ? (FOCUS_LINES[focus] as string) : CORRECTION_DETAIL[reading ? 'writing' : progress.section] || ''
  }
}

/** The headline and detail for the stage the pane is in. */
export function copyOf(state: WaitingState, focus: string | null): { headline: string; detail: string } {
  if (state.stage === 'marking') {
    return { headline: MARKING_HEADLINE, detail: state.marking ? state.marking.markedCategories.length + ' de ' + state.marking.total : MARKING_COPY.tallyEmpty }
  }
  if (state.stage === 'locating') return { headline: LOCATING_COPY.headline, detail: LOCATING_COPY.detail }
  if (!state.progress) return { headline: PREPARING_COPY.headline, detail: PREPARING_COPY.detail }
  return passCopy(state.progress, focus)
}

/** The section pills while a pass other than the static check runs. */
export function sectionsOf(state: WaitingState): WaitingView['sections'] {
  const progress = state.progress
  if (state.stage !== 'analyzing' || !progress || progress.pass === 'static-check') return null
  let current = 0
  for (let i = 0; i < SECTION_PILLS.length; i++) if ((SECTION_PILLS[i] as { section: string }).section === progress.section) current = i
  return SECTION_PILLS.map(function (pill, index) {
    const status: 'done' | 'active' | 'pending' = index < current ? 'done' : index === current ? 'active' : 'pending'
    return { section: pill.section, label: pill.label, status: status, srPrefix: SECTION_SR_PREFIX[status] as string }
  })
}

/** The category chips while the correction reads or writes. */
export function categoriesOf(state: WaitingState, timing: CorrectionTiming): WaitingView['categories'] {
  const progress = state.progress
  if (state.stage !== 'analyzing' || !progress || progress.pass !== 'correction') return null
  if (progress.section !== 'reading' && progress.section !== 'writing') return null
  return FOCUS_ORDER.map(function (key) {
    const tone: 'lit' | 'focus' | 'seen' | 'idle' = key === timing.lit ? 'lit' : key === timing.focus ? 'focus' : timing.seen[key] ? 'seen' : 'idle'
    return { key: key, label: categoryLabel(key), tone: tone }
  })
}

/** The card of the suggestion being marked and the tally of the categories marked so far. */
export function markingCard(marking: NonNullable<WaitingState['marking']>): { card: NonNullable<WaitingView['card']>; tally: string } {
  const s = marking.current
  const isComment = s.type === 'comment-only'
  const counted = tallyCategories(marking.markedCategories)
  return {
    card: {
      id: s.id,
      category: categoryLabel(s.category),
      kind: isComment ? MARKING_COPY.comment : MARKING_COPY.change,
      isComment: isComment,
      anchor: s.anchor,
      suggestedText: isComment ? '' : s.suggestedText || '',
      justification: s.justification
    },
    tally:
      counted.length === 0
        ? MARKING_COPY.tallyEmpty
        : MARKING_COPY.tallyPrefix + counted.map(function (e) { return e.label + ' ' + e.count }).join(' · ')
  }
}
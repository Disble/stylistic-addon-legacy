// What the waiting screen draws, derived from the progress the flow reports and the local clock (AnalysisWaitingState
// and AnalysisWaitingView in the main add-in). Pure: the same state and time always give the same view.
import type { Suggestion } from './suggestion.types'
import { MARKING_COPY, NODE_BY_PASS } from './waiting.constants'
import type { WaitingState, Progress, WaitingView } from './waiting.types'
import { journeyOf, correctionTiming, copyOf, markingCard, sectionsOf, categoriesOf } from './waiting.helpers'

/** The waiting state of an analysis that has just started. */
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

/** The waiting state once the hub answered and the suggestions are placed. */
export function enterLocating(state: WaitingState): WaitingState {
  return { ...state, stage: 'locating' }
}

/** Records the suggestion Word is about to mark; the one before it now counts as marked. */
export function recordMarking(state: WaitingState, current: Suggestion, total: number): WaitingState {
  const previous = state.marking
  const done = previous ? previous.markedCategories.concat([previous.current.category]) : []
  return { ...state, stage: 'marking', marking: { current: current, total: total, markedCategories: done } }
}

/** Everything the waiting screen draws at `nowMs`. */
export function deriveWaitingView(state: WaitingState, nowMs: number): WaitingView {
  const journey = journeyOf(state)
  const timing = correctionTiming(state, nowMs)
  const copy = copyOf(state, timing.focus)
  const marking = state.stage === 'marking' ? state.marking : null
  const shown = marking ? markingCard(marking) : null
  return {
    headline: copy.headline,
    detail: copy.detail,
    nodes: journey.nodes,
    activeIndex: journey.activeIndex,
    sections: sectionsOf(state),
    categories: categoriesOf(state, timing),
    toast: timing.toast,
    card: shown ? shown.card : null,
    tally: shown ? shown.tally : null,
    marked: marking ? marking.markedCategories.length : 0,
    total: marking ? marking.total : 0,
    profileNote: state.stage !== 'analyzing' && state.profile === 'pending' ? MARKING_COPY.profile : null
  }
}
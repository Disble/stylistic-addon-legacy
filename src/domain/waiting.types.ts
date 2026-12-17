import type { Suggestion } from './suggestion.types'

/** Which part of the work the pane is in. */
type Stage = 'analyzing' | 'locating' | 'marking'

/** A step of the journey. */
export type NodeId = 'text' | 'checks' | 'instructions' | 'correction' | 'location' | 'marking'

/** Where a step of the journey stands. */
export type NodeStatus = 'done' | 'active' | 'pending' | 'skipped'

/** What the hub reports while it works. */
export interface Progress {
  pass: string
  section: string
}

/** What the waiting screen remembers. */
export interface WaitingState {
  stage: Stage
  progress: Progress | null
  sawInstructions: boolean
  /** When each section of the current pass was first seen. */
  sectionStartedAtMs: { [section: string]: number }
  marking: { current: Suggestion; total: number; markedCategories: string[] } | null
  profile: string | undefined
}

/** What the waiting screen draws. */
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

/** What the correction pass shows at this moment: the category in focus, the one just found, those seen and the toast. */
export interface CorrectionTiming {
  focus: string | null
  lit: string | null
  seen: { [key: string]: boolean }
  toast: WaitingView['toast']
}
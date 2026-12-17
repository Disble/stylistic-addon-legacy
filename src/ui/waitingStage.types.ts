import type { WaitingState } from '../domain/waiting.types'

/** The stage of the journey the pane is in. */
export type StageName = WaitingState['stage']

/** What the quill does. */
export type Motion = 'reading' | 'writing' | 'checking' | 'resting' | 'marking'

/** What the stage draws. */
export interface StageProps {
  motion: Motion
  /** Marking: the page shows the count, the quill sits on the line being marked and the stage shrinks. */
  marking: boolean
  locating: boolean
  headline: string
  marked: number
  total: number
  toast: { key: number; text: string } | null
  profileNote: string | null
}

/** The quill stage: its element, a patch to the moment and a re-measure. */
export interface Stage {
  node: HTMLElement
  update(props: StageProps): void
  fit(): void
}

/** The elements of a stage and what it remembers between patches. */
export interface StageParts {
  root: HTMLElement
  scaler: HTMLElement
  layer: HTMLElement
  band: HTMLElement
  quill: HTMLElement
  badge: HTMLElement
  marks: HTMLElement[]
  toastNode?: HTMLElement
  toastKey: number
  profileNode?: HTMLElement
  scale: number
  fitted: boolean
}

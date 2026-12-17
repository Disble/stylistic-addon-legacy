import type { WaitingView } from '../domain/waiting.types'
import type { JourneyParts } from './waitingJourney.types'
import type { Motion, Stage, StageName } from './waitingStage.types'

/** What the waiting screen draws and how it reports the user's choices. */
export interface WaitingProps {
  view: WaitingView
  documentTitle: string | undefined
  instructionsExcerpt: string | undefined
  stage: StageName
  motion: Motion
  askingCancel: boolean
  cancelling: boolean
  onAskCancel(): void
  onKeepWaiting(): void
  onConfirmCancel(): void
}

/** The waiting screen: its element and the patches the pane applies to it. */
export interface WaitingScreen {
  node: HTMLElement
  /** Patches the screen to this moment; nothing is rebuilt unless what it shows changed shape. */
  update(props: WaitingProps): void
  /** Re-measures the stage after the pane was resized. */
  fit(): void
}

/** One of the three section pills. */
interface SectionPill {
  node: HTMLElement
  prefix: HTMLElement
  text: Text
}

/** The elements of the waiting screen and what it remembers between patches. */
export interface ScreenParts {
  root: HTMLElement
  doc: HTMLElement
  live: HTMLElement
  stage: Stage
  journey: JourneyParts
  headline: HTMLElement
  detail: HTMLElement
  sections: HTMLElement
  sectionPills: SectionPill[]
  categories: HTMLElement
  categoryPills: HTMLElement[]
  marking: HTMLElement
  tally: HTMLElement
  cardNode?: HTMLElement
  cardId: string
  excerpt: HTMLElement
  quote: HTMLElement
  spacer: HTMLElement
  actions: HTMLElement
  /** The blocks that stay out of the document until they are due, in the order they appear. */
  optional: HTMLElement[]
  actionsKey: string
  props?: WaitingProps
}

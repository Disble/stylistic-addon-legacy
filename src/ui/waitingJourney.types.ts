import type { WaitingView } from '../domain/waiting.types'

/** The elements of one step of the journey. */
export interface JourneyItem {
  node: HTMLElement
  label: HTMLElement
  prefix: HTMLElement
  text: Text
}

/** The journey: its element and a patch to the moment. */
export interface JourneyParts {
  node: HTMLElement
  fill: HTMLElement
  items: JourneyItem[]
  update(view: WaitingView): void
}

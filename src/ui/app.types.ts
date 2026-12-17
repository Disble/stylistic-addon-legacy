import type { Filter } from '../domain/results.types'
import type { LocalPreferences, SettingsValues } from '../domain/preferences.types'
import type { WaitingState } from '../domain/waiting.types'
import type { Flow, FlowState } from '../flow.types'
import type { Hub } from '../hub.types'
import type { ResultsModel } from './results.types'
import type { MemoryStep } from './settings.types'
import type { WaitingScreen } from './waiting.types'

/** What the pane needs of its surroundings. */
export interface AppEnv {
  /** Builds the flow; throws when the pane has no token. `onState` receives every state it publishes. */
  createFlow(onState: (state: FlowState) => void): Flow
  hub(): Hub
  prefs: LocalPreferences
  documentTitle(): string | undefined
  /** Calls back with the selected text whenever it changes; never throws. */
  watchSelection(callback: (text: string) => void): void
}

/** The status bar message. */
interface StatusMessage {
  text: string
  type: 'success' | 'error'
}

/** The toast, with an optional action such as undo. */
export interface ToastMessage {
  id: number
  text: string
  action?: { label: string; run: () => void }
}

/** The nodes of the last full draw, so a waiting screen that stays can be patched without redrawing the frame. */
export interface DrawnNodes {
  app: HTMLElement
  view: HTMLElement
  status: StatusMessage | undefined
  statusNode?: HTMLElement
  toast: ToastMessage | undefined
  toastNode?: HTMLElement
}

/** Everything the pane remembers between draws. */
export interface AppState {
  flow: Flow | undefined
  current: FlowState
  view: 'main' | 'settings'
  restoring: boolean
  filter: Filter
  resolving: { [id: string]: boolean }
  resolvingCount: number
  navigationNotes: { [id: string]: string }
  resolutionNotes: { [id: string]: string }
  feedbackOpen: { [id: string]: boolean }
  feedbackComments: { [id: string]: string }
  queue: Promise<void>
  wordSlow: boolean
  wordSlowTimer: number | undefined
  strip: ResultsModel['strip']
  stripCounter: number
  stripPlayedId: number
  stripTimer: number | undefined
  status: StatusMessage | undefined
  statusTimer: number | undefined
  toast: ToastMessage | undefined
  toastCounter: number
  toastTimer: number | undefined
  dialog: boolean
  heroNote: string | undefined
  selection: { count: number; text: string } | undefined
  waiting: WaitingState
  waitingSignature: string
  askingCancel: boolean
  cancelling: boolean
  hadReview: boolean
  freshHandled: boolean
  savedInstructions: string | null
  waitingScreen: WaitingScreen | undefined
  lastSelectionText: string | undefined
  drawn: DrawnNodes | undefined
  saved: SettingsValues
  draft: SettingsValues
  maxLength: number
  saving: boolean
  saveError: string
  memoryStep: MemoryStep
}

/** What every part of the pane receives: the root element, the environment, the state and a way to redraw. */
export interface AppContext {
  root: HTMLElement
  env: AppEnv
  s: AppState
  render(): void
}

import { CORRECTION_INSTRUCTIONS_MAX_LENGTH } from '../domain/preferences.constants'
import { beginWaiting } from '../domain/waiting'
import type { AppEnv, AppState } from './app.types'
import { copyValues, settingsFrom } from './appState.helpers'

/** The state of a pane that has just been opened: idle, restoring the review the document remembers. */
export function createAppState(env: AppEnv): AppState {
  const saved = settingsFrom(env, null)
  return {
    flow: undefined,
    current: { phase: 'idle', items: [] },
    view: 'main',
    restoring: true,
    filter: 'all',
    resolving: {},
    resolvingCount: 0,
    navigationNotes: {},
    resolutionNotes: {},
    feedbackOpen: {},
    feedbackComments: {},
    queue: Promise.resolve(),
    wordSlow: false,
    wordSlowTimer: undefined,
    strip: undefined,
    stripCounter: 0,
    stripPlayedId: 0,
    stripTimer: undefined,
    status: undefined,
    statusTimer: undefined,
    toast: undefined,
    toastCounter: 0,
    toastTimer: undefined,
    dialog: false,
    heroNote: undefined,
    selection: undefined,
    waiting: beginWaiting(),
    waitingSignature: '',
    askingCancel: false,
    cancelling: false,
    hadReview: false,
    freshHandled: false,
    savedInstructions: null,
    waitingScreen: undefined,
    lastSelectionText: undefined,
    drawn: undefined,
    saved: saved,
    draft: copyValues(saved),
    maxLength: CORRECTION_INSTRUCTIONS_MAX_LENGTH,
    saving: false,
    saveError: '',
    memoryStep: 'idle'
  }
}

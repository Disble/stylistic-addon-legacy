import type { AppContext } from './app.types'
import type { Hub } from '../hub.types'
import { CORRECTION_INSTRUCTIONS_MAX_LENGTH, SETTINGS_SAVED_MESSAGE } from '../domain/preferences.constants'
import { normalizeInstructions, saveFailureMessage } from '../domain/preferences'
import { settingsFrom, copyValues } from './appState.helpers'
import { showStatus } from './appFeedback'
import { getFlow } from './appActions'
import { saveInstructions } from './appSettings.helpers'

/** Reads the user's preferences from the hub; a failed read says nothing, as in the main add-in. */
export function loadPreferences(ctx: AppContext, refreshDraft: boolean): void {
  const s = ctx.s
  let hub: Hub
  try {
    hub = ctx.env.hub()
  } catch {
    return
  }
  hub.preferences().then(function (preferences) {
    s.savedInstructions = preferences.correctionInstructions
    s.maxLength = preferences.correctionInstructionsMaxLength || CORRECTION_INSTRUCTIONS_MAX_LENGTH
    if (refreshDraft && s.view === 'settings') {
      const untouched = normalizeInstructions(s.draft.correctionInstructions) === normalizeInstructions(s.saved.correctionInstructions)
      s.saved.correctionInstructions = s.savedInstructions
      if (untouched) s.draft.correctionInstructions = s.savedInstructions
      ctx.render()
    }
  }, function () {
    // The instructions field stays empty: a failed load says nothing (main add-in).
  })
}

/** Shows the settings screen with the current values and asks the hub for the instructions. */
export function openSettings(ctx: AppContext): void {
  const s = ctx.s
  s.view = 'settings'
  s.saved = settingsFrom(ctx.env, s.savedInstructions)
  s.draft = copyValues(s.saved)
  s.saveError = ''
  s.memoryStep = 'idle'
  ctx.render()
  loadPreferences(ctx, true)
}

/** Saves the draft: the instructions at the hub, the switches in the local storage. */
export function saveSettings(ctx: AppContext): void {
  const s = ctx.s
  if (s.saving) return
  s.saving = true
  s.saveError = ''
  ctx.render()
  saveInstructions(ctx).then(function (instructions) {
    ctx.env.prefs.save({ profile: s.draft.profile, reportApplyFailures: s.draft.reportApplyFailures, insertWordComments: s.draft.insertWordComments })
    s.savedInstructions = instructions
    s.saved = copyValues(s.draft)
    s.saved.correctionInstructions = instructions
    s.draft = copyValues(s.saved)
    s.saving = false
    showStatus(ctx, SETTINGS_SAVED_MESSAGE, 'success')
    ctx.render()
  }, function (error: unknown) {
    s.saving = false
    s.saveError = saveFailureMessage(error)
    ctx.render()
  })
}

/** Clears what the document remembers of the review. */
export function clearMemory(ctx: AppContext): void {
  const s = ctx.s
  s.memoryStep = 'clearing'
  ctx.render()
  getFlow(ctx).clearLedger().then(function () {
    s.memoryStep = 'cleared'
    ctx.render()
  }, function () {
    s.memoryStep = 'failed'
    ctx.render()
  })
}
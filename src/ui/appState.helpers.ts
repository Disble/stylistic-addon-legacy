import type { SettingsValues } from '../domain/preferences.types'
import type { AppEnv } from './app.types'

/** A copy of the settings the draft can change without touching the saved ones. */
export function copyValues(values: SettingsValues): SettingsValues {
  return { correctionInstructions: values.correctionInstructions, profile: values.profile, reportApplyFailures: values.reportApplyFailures, insertWordComments: values.insertWordComments }
}

/** The settings as the pane holds them: the local switches read now, the instructions as the hub last gave them. */
export function settingsFrom(env: AppEnv, instructions: string | null): SettingsValues {
  return { correctionInstructions: instructions, profile: env.prefs.profile(), reportApplyFailures: env.prefs.reportApplyFailures(), insertWordComments: env.prefs.insertWordComments() }
}

import type { AnalysisProfileId } from './hubWire.types'

/** What the user can change in the settings view. */
export interface SettingsValues {
  correctionInstructions: string | null
  profile: AnalysisProfileId
  reportApplyFailures: boolean
  insertWordComments: boolean
}

/** Where the per-user preferences live. */
export interface KeyValue {
  get(key: string): string | undefined
  set(key: string, value: string): void
}

/** The preferences kept in the document or the browser. */
export interface LocalPreferences {
  profile(): AnalysisProfileId
  reportApplyFailures(): boolean
  insertWordComments(): boolean
  save(values: Pick<SettingsValues, 'profile' | 'reportApplyFailures' | 'insertWordComments'>): void
}
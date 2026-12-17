import type { SettingsValues } from '../domain/preferences.types'

/** Where clearing the review memory stands. */
export type MemoryStep = 'idle' | 'confirming' | 'clearing' | 'cleared' | 'failed'

/** What the settings screen draws and reports back. */
export interface SettingsProps {
  /** Mutated as the user types. */
  draft: SettingsValues
  saved: SettingsValues
  maxLength: number
  saving: boolean
  error: string
  memory: { step: MemoryStep; hasPending: boolean; hasReview: boolean }
  onBack(): void
  onSave(): void
  onClearAsk(): void
  onClearCancel(): void
  onClearConfirm(): void
}
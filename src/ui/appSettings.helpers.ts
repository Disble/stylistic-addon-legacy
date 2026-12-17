import type { AppContext } from './app.types'
import { normalizeInstructions } from '../domain/preferences'

/** Saves the instructions at the hub when they changed; resolves with what the hub kept. */
export function saveInstructions(ctx: AppContext): Promise<string | null> {
  const s = ctx.s
  const changed = normalizeInstructions(s.draft.correctionInstructions) !== normalizeInstructions(s.saved.correctionInstructions)
  try {
    if (!changed) return Promise.resolve(s.saved.correctionInstructions)
    return ctx.env.hub().savePreferences(normalizeInstructions(s.draft.correctionInstructions)).then(function (result) {
      return result.correctionInstructions
    })
  } catch (error) {
    return Promise.reject(error)
  }
}
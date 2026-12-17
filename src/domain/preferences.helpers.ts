import type { KeyValue } from './preferences.types'

/** A stored on/off switch; it is on unless stored as off. */
export function readSwitch(store: KeyValue, key: string): boolean {
  let stored: string | undefined
  try {
    stored = store.get(key)
  } catch {
    stored = undefined
  }
  // Anything but the two words reads as unset, and both switches default to on.
  return stored === 'off' ? false : true
}
/** What a notice is made of. */
export interface NoticeOptions {
  /** A bar sits in the flow of the screen; a toast floats over it, with an optional action. */
  kind: 'bar' | 'toast'
  text: string
  /** Colours a bar; the default is neutral. */
  tone?: 'success' | 'error'
  /** How a screen reader announces it. */
  role?: 'status' | 'alert'
  /** A toast can carry one button, such as undo. */
  action?: { label: string; run: () => void }
}

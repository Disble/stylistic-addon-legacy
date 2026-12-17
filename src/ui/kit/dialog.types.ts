/** What a dialog is made of. */
export interface DialogOptions {
  title: string
  paragraphs: string[]
  /** The buttons, right-aligned; the first one takes the focus when the dialog is shown. */
  actions: HTMLElement[]
}

/** What the backdrop behind a dialog does. */
export interface BackdropOptions {
  onClick: () => void
}

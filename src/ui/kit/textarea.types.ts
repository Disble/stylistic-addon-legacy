/** What a text area is made of. */
export interface TextAreaOptions {
  id?: string
  ariaLabel: string
  placeholder: string
  rows: number
  maxLength?: number
  value: string
  /** The short box that sits under a card; the default is the form field. */
  compact?: boolean
  onInput: (value: string) => void
}

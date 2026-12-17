/** What a select is made of. */
export interface SelectOptions {
  id?: string
  ariaLabel: string
  choices: { value: string; label: string }[]
  value: string
  onChange: (value: string) => void
}

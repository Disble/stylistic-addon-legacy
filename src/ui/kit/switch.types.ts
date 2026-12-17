/** What a switch is made of. */
export interface SwitchOptions {
  label: string
  checked: boolean
  onChange: (on: boolean) => void
}

/** What a filter chip is made of. */
export interface ChipOptions {
  label: string
  count: number
  ariaLabel: string
  /** The chip is the one selected; screen readers hear it as pressed. */
  active: boolean
  onClick: () => void
}

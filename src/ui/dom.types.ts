/** What a button is made of. */
export interface ButtonOptions {
  label?: string
  ariaLabel?: string
  className?: string
  icon?: SVGElement
  disabled?: boolean
  onClick: () => void
}
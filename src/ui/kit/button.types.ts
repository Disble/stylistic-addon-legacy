/** What a button is made of. */
export interface ButtonOptions {
  label?: string
  ariaLabel?: string
  icon?: SVGElement
  /** The default is the secondary look. */
  variant?: 'primary' | 'subtle'
  size?: 'small' | 'large'
  /** Fills the width of its container. */
  block?: boolean
  /** A square button that holds only an icon. */
  iconOnly?: boolean
  disabled?: boolean
  onClick: () => void
}

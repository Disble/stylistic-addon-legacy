import type { ButtonOptions } from './button.types'

/** The class names of a button: `btn`, then the variant, the icon-only shape, the block width and the size. */
export function buttonClass(options: ButtonOptions): string {
  const names = ['btn']
  if (options.variant) names.push('btn-' + options.variant)
  if (options.iconOnly) names.push('btn-icon')
  if (options.block) names.push('btn-block')
  if (options.size) names.push('btn-' + options.size)
  return names.join(' ')
}

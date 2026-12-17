// Inline SVG icons, 20x20, drawn with currentColor. Every svg has an explicit width and height (IE11 sizes an svg
// without them to the whole container). The glyphs are the paths of the Fluent icons the main add-in uses (20px grid), filled; `selection` is drawn here.
import { svgEl } from './dom'
import type { IconOptions, Part } from './icon.types'
import { ICONS } from './icon.constants'

/** A named icon as a small svg, 20 px unless `size` says otherwise. */
export function createIcon(options: IconOptions): SVGElement {
  const px = options.size || 20
  const root = svgEl('svg', { width: px, height: px, viewBox: '0 0 20 20', 'aria-hidden': 'true', focusable: 'false' })
  root.setAttribute('class', 'icon')
  const parts = ICONS[options.name] as Part[]
  for (let i = 0; i < parts.length; i++) {
    const part = parts[i] as Part
    const attrs: { [name: string]: string | number } = {}
    for (const key in part.attrs) attrs[key] = part.attrs[key] as string | number
    if (part.fill) {
      attrs.fill = 'currentColor'
    } else {
      attrs.fill = 'none'
      if (!attrs.stroke) attrs.stroke = 'currentColor'
      attrs['stroke-width'] = 1.5
      attrs['stroke-linecap'] = 'round'
      attrs['stroke-linejoin'] = 'round'
    }
    root.appendChild(svgEl(part.tag, attrs))
  }
  return root
}
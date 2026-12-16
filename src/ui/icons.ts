// Inline SVG icons, 20x20, drawn with currentColor. Every svg has an explicit width and height (IE11 sizes an svg
// without them to the whole container). They are the same glyphs the main add-in takes from Fluent, redrawn by hand.
import { svgEl } from './dom'

export type IconName =
  | 'check'
  | 'dismiss'
  | 'comment'
  | 'delete'
  | 'settings'
  | 'back'
  | 'wand'
  | 'checkCircle'
  | 'dismissCircle'
  | 'errorCircle'
  | 'searchInfo'
  | 'selection'

interface Part {
  tag: 'path' | 'circle' | 'rect'
  attrs: { [name: string]: string | number }
  /** Filled shapes use the current colour as fill, the rest are strokes. */
  fill?: boolean
}

const ICONS: { [name: string]: Part[] } = {
  check: [{ tag: 'path', attrs: { d: 'M4 10.5l4 4 8-9' } }],
  dismiss: [{ tag: 'path', attrs: { d: 'M5 5l10 10M15 5L5 15' } }],
  comment: [{ tag: 'path', attrs: { d: 'M3.5 4.5h13v9h-6l-4 3v-3h-3z' } }],
  delete: [{ tag: 'path', attrs: { d: 'M4 6h12M8 6V4h4v2M5.5 6l.8 10h7.4l.8-10M8.5 9v4.5M11.5 9v4.5' } }],
  settings: [
    { tag: 'circle', attrs: { cx: 10, cy: 10, r: 2.6 } },
    { tag: 'path', attrs: { d: 'M10 2.5v2.2M10 15.3v2.2M2.5 10h2.2M15.3 10h2.2M4.7 4.7l1.6 1.6M13.7 13.7l1.6 1.6M4.7 15.3l1.6-1.6M13.7 6.3l1.6-1.6' } }
  ],
  back: [{ tag: 'path', attrs: { d: 'M16 10H4.5M9.5 4.5L4 10l5.5 5.5' } }],
  wand: [{ tag: 'path', attrs: { d: 'M3.5 16.5L12.5 7.5M11 3.5v2.5M9.75 4.75h2.5M16 8v2M15 9h2M15.5 13v1.5M14.75 13.75h1.5' } }],
  checkCircle: [
    { tag: 'circle', attrs: { cx: 10, cy: 10, r: 8 }, fill: true },
    { tag: 'path', attrs: { d: 'M6 10.3l2.8 2.8L14 7.7', stroke: '#ffffff' } }
  ],
  dismissCircle: [
    { tag: 'circle', attrs: { cx: 10, cy: 10, r: 8 }, fill: true },
    { tag: 'path', attrs: { d: 'M7 7l6 6M13 7l-6 6', stroke: '#ffffff' } }
  ],
  errorCircle: [
    { tag: 'circle', attrs: { cx: 10, cy: 10, r: 8 }, fill: true },
    { tag: 'path', attrs: { d: 'M10 5.8v5M10 13.4v.2', stroke: '#ffffff' } }
  ],
  searchInfo: [
    { tag: 'circle', attrs: { cx: 10, cy: 10, r: 8 }, fill: true },
    { tag: 'path', attrs: { d: 'M10 9.2v4M10 6.6v.2', stroke: '#ffffff' } }
  ],
  selection: [{ tag: 'path', attrs: { d: 'M3.5 6h13M3.5 10h13M3.5 14h8' } }]
}

export function icon(name: IconName, size?: number): SVGElement {
  const px = size || 20
  const root = svgEl('svg', { width: px, height: px, viewBox: '0 0 20 20', 'aria-hidden': 'true', focusable: 'false' })
  root.setAttribute('class', 'icon')
  const parts = ICONS[name] as Part[]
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

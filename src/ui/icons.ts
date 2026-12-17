// Inline SVG icons, 20x20, drawn with currentColor. Every svg has an explicit width and height (IE11 sizes an svg
// without them to the whole container). The glyphs are the paths of the Fluent icons the main add-in uses (20px grid), filled; `selection` is drawn here.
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
  // Fluent CheckmarkRegular
  check: [{ tag: 'path', attrs: { d: 'M3.37 10.17a.5.5 0 0 0-.74.66l4 4.5c.19.22.52.23.72.02l10.5-10.5a.5.5 0 0 0-.7-.7L7.02 14.27l-3.65-4.1Z' }, fill: true }],
  // Fluent DismissRegular
  dismiss: [{ tag: 'path', attrs: { d: 'm4.09 4.22.06-.07a.5.5 0 0 1 .63-.06l.07.06L10 9.29l5.15-5.14a.5.5 0 0 1 .63-.06l.07.06c.18.17.2.44.06.63l-.06.07L10.71 10l5.14 5.15c.18.17.2.44.06.63l-.06.07a.5.5 0 0 1-.63.06l-.07-.06L10 10.71l-5.15 5.14a.5.5 0 0 1-.63.06l-.07-.06a.5.5 0 0 1-.06-.63l.06-.07L9.29 10 4.15 4.85a.5.5 0 0 1-.06-.63l.06-.07-.06.07Z' }, fill: true }],
  // Fluent CommentRegular
  comment: [{ tag: 'path', attrs: { d: 'M10.48 13.84h4.92c.9 0 1.6-.71 1.6-1.56V5.57C17 4.7 16.3 4 15.4 4H4.6C3.7 4 3 4.71 3 5.57v6.7c0 .86.7 1.57 1.6 1.57h1.6V17l4.28-3.16ZM6.8 17.8a1 1 0 0 1-1.4-.2.98.98 0 0 1-.2-.59v-2.17h-.6A2.58 2.58 0 0 1 2 12.28V5.57A2.58 2.58 0 0 1 4.6 3h10.8C16.84 3 18 4.15 18 5.57v6.7a2.58 2.58 0 0 1-2.6 2.57h-4.59L6.8 17.8Z' }, fill: true }],
  // Fluent DeleteRegular
  delete: [{ tag: 'path', attrs: { d: 'M8.5 4h3a1.5 1.5 0 0 0-3 0Zm-1 0a2.5 2.5 0 0 1 5 0h5a.5.5 0 0 1 0 1h-1.05l-1.2 10.34A3 3 0 0 1 12.27 18H7.73a3 3 0 0 1-2.98-2.66L3.55 5H2.5a.5.5 0 0 1 0-1h5ZM5.74 15.23A2 2 0 0 0 7.73 17h4.54a2 2 0 0 0 1.99-1.77L15.44 5H4.56l1.18 10.23ZM8.5 7.5c.28 0 .5.22.5.5v6a.5.5 0 0 1-1 0V8c0-.28.22-.5.5-.5ZM12 8a.5.5 0 0 0-1 0v6a.5.5 0 0 0 1 0V8Z' }, fill: true }],
  // Fluent SettingsRegular
  settings: [{ tag: 'path', attrs: { d: 'M1.91 7.38A8.5 8.5 0 0 1 3.7 4.3a.5.5 0 0 1 .54-.13l1.92.68a1 1 0 0 0 1.32-.76l.36-2a.5.5 0 0 1 .4-.4 8.53 8.53 0 0 1 3.55 0c.2.04.35.2.38.4l.37 2a1 1 0 0 0 1.32.76l1.92-.68a.5.5 0 0 1 .54.13 8.5 8.5 0 0 1 1.78 3.08c.06.2 0 .4-.15.54l-1.56 1.32a1 1 0 0 0 0 1.52l1.56 1.32a.5.5 0 0 1 .15.54 8.5 8.5 0 0 1-1.78 3.08.5.5 0 0 1-.54.13l-1.92-.68a1 1 0 0 0-1.32.76l-.37 2a.5.5 0 0 1-.38.4 8.53 8.53 0 0 1-3.56 0 .5.5 0 0 1-.39-.4l-.36-2a1 1 0 0 0-1.32-.76l-1.92.68a.5.5 0 0 1-.54-.13 8.5 8.5 0 0 1-1.78-3.08.5.5 0 0 1 .15-.54l1.56-1.32a1 1 0 0 0 0-1.52L2.06 7.92a.5.5 0 0 1-.15-.54Zm1.06 0 1.3 1.1a2 2 0 0 1 0 3.04l-1.3 1.1c.3.79.72 1.51 1.25 2.16l1.6-.58a2 2 0 0 1 2.63 1.53l.3 1.67a7.56 7.56 0 0 0 2.5 0l.3-1.67a2 2 0 0 1 2.64-1.53l1.6.58a7.5 7.5 0 0 0 1.24-2.16l-1.3-1.1a2 2 0 0 1 0-3.04l1.3-1.1a7.5 7.5 0 0 0-1.25-2.16l-1.6.58a2 2 0 0 1-2.63-1.53l-.3-1.67a7.55 7.55 0 0 0-2.5 0l-.3 1.67A2 2 0 0 1 5.81 5.8l-1.6-.58a7.5 7.5 0 0 0-1.24 2.16ZM7.5 10a2.5 2.5 0 1 1 5 0 2.5 2.5 0 0 1-5 0Zm1 0a1.5 1.5 0 1 0 3 0 1.5 1.5 0 0 0-3 0Z' }, fill: true }],
  // Fluent ArrowLeftRegular
  back: [{ tag: 'path', attrs: { d: 'M9.16 16.87a.5.5 0 1 0 .67-.74L3.67 10.5H17.5a.5.5 0 0 0 0-1H3.67l6.16-5.63a.5.5 0 0 0-.67-.74L2.24 9.44a.75.75 0 0 0 0 1.11l6.92 6.32Z' }, fill: true }],
  // Fluent WandRegular
  wand: [{ tag: 'path', attrs: { d: 'M16.5 2c.28 0 .5.22.5.5V3h.5a.5.5 0 0 1 0 1H17v.5a.5.5 0 0 1-1 0V4h-.5a.5.5 0 1 1 0-1h.5v-.5c0-.28.22-.5.5-.5Zm-10 4a.5.5 0 0 0 0-1H6v-.5a.5.5 0 0 0-1 0V5h-.5a.5.5 0 0 0 0 1H5v.5a.5.5 0 0 0 1 0V6h.5Zm9 9a.5.5 0 0 0 0-1H15v-.5a.5.5 0 0 0-1 0v.5h-.5a.5.5 0 1 0 0 1h.5v.5a.5.5 0 1 0 1 0V15h.5Zm-2.07-8.43a1.91 1.91 0 0 0-2.7 0l-8.17 8.16a1.91 1.91 0 1 0 2.7 2.7l8.17-8.16c.75-.74.75-1.96 0-2.7Zm-2 .7a.91.91 0 0 1 1.3 1.3l-.48.47-1.3-1.29.48-.48Zm-1.18 1.19 1.3 1.29-6.99 6.98a.91.91 0 0 1-1.3-1.29l6.99-6.98Z' }, fill: true }],
  // Fluent CheckmarkCircleFilled
  checkCircle: [{ tag: 'path', attrs: { d: 'M10 2a8 8 0 1 1 0 16 8 8 0 0 1 0-16Zm3.36 5.65a.5.5 0 0 0-.64-.06l-.07.06L9 11.3 7.35 9.65l-.07-.06a.5.5 0 0 0-.7.7l.07.07 2 2 .07.06c.17.11.4.11.56 0l.07-.06 4-4 .07-.08a.5.5 0 0 0-.06-.63Z' }, fill: true }],
  // Fluent DismissCircleFilled
  dismissCircle: [{ tag: 'path', attrs: { d: 'M10 2a8 8 0 1 1 0 16 8 8 0 0 1 0-16ZM7.8 7.11a.5.5 0 0 0-.63.06l-.06.07a.5.5 0 0 0 .06.64L9.3 10l-2.12 2.12-.06.07a.5.5 0 0 0 .06.64l.07.06c.2.13.47.11.64-.06L10 10.7l2.12 2.12.07.06c.2.13.46.11.64-.06l.06-.07a.5.5 0 0 0-.06-.64L10.7 10l2.12-2.12.06-.07a.5.5 0 0 0-.06-.64l-.07-.06a.5.5 0 0 0-.64.06L10 9.3 7.88 7.17l-.07-.06Z' }, fill: true }],
  // Fluent ErrorCircleFilled
  errorCircle: [{ tag: 'path', attrs: { d: 'M10 2a8 8 0 1 1 0 16 8 8 0 0 1 0-16Zm0 10.5a.75.75 0 1 0 0 1.5.75.75 0 0 0 0-1.5ZM10 6a.5.5 0 0 0-.5.41v4.68a.5.5 0 0 0 1 0V6.41A.5.5 0 0 0 10 6Z' }, fill: true }],
  // Fluent SearchInfoFilled
  searchInfo: [{ tag: 'path', attrs: { d: 'M13.73 14.44a6.5 6.5 0 1 1 .7-.7l3.42 3.4a.5.5 0 0 1-.63.77l-.07-.06-3.42-3.41ZM9.5 8.5A.5.5 0 0 0 9 9v3a.5.5 0 0 0 1 0V9a.5.5 0 0 0-.5-.5Zm0-1a.75.75 0 1 0 0-1.5.75.75 0 0 0 0 1.5Z' }, fill: true }],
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

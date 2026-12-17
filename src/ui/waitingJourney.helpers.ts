import { el, svgEl } from './kit/dom'
import { JOURNEY_ICONS } from './waitingJourney.constants'
import type { JourneyItem } from './waitingJourney.types'

/** The icon of one step, drawn in the text colour. */
function journeyIcon(id: string): SVGElement {
  const svg = svgEl('svg', { width: 16, height: 16, viewBox: '0 0 16 16', fill: 'none', stroke: 'currentColor', 'stroke-width': 1.5, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true', focusable: 'false' })
  const paths = JOURNEY_ICONS[id] as string[]
  for (let i = 0; i < paths.length; i++) svg.appendChild(svgEl('path', { d: paths[i] as string }))
  return svg
}

/** One step: a ring, a circle with its icon and a label kept for screen readers. */
export function buildJourneyItem(id: string): JourneyItem {
  const node = el('div', 'journey-node journey-pending')
  node.setAttribute('data-node', id)
  const wrap = el('span', 'journey-wrap')
  wrap.appendChild(el('span', 'journey-ring'))
  const circle = el('span', 'journey-circle')
  circle.appendChild(journeyIcon(id))
  wrap.appendChild(circle)
  node.appendChild(wrap)
  const label = el('span', 'sr-only')
  const prefix = el('span', 'sr-only')
  const text = document.createTextNode('')
  label.appendChild(prefix)
  label.appendChild(text)
  node.appendChild(label)
  return { node: node, label: label, prefix: prefix, text: text }
}

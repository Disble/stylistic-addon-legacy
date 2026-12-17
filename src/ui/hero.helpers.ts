import { svgEl, el } from './kit/dom'
import { ALERT, ART_WIDTH, ART_HEIGHT, LINES, K } from './hero.constants'

/** A length in css pixels, rounded to two decimals. */
function px(value: number): string {
  return Math.round(value * 100) / 100 + 'px'
}

/** The still part of the document illustration (AnalysisHeroDocumentIllustration and its lines). */
function documentArt(): SVGElement {
  const root = svgEl('svg', { width: ART_WIDTH, height: ART_HEIGHT, viewBox: '0 0 240 200', fill: 'none', 'aria-hidden': 'true', focusable: 'false' })
  root.setAttribute('class', 'hero-svg')
  root.appendChild(svgEl('ellipse', { cx: 120, cy: 184, rx: 78, ry: 6, fill: 'currentColor', opacity: 0.08 }))
  root.appendChild(svgEl('rect', { x: 64, y: 38, width: 118, height: 130, rx: 8, fill: 'currentColor', opacity: 0.06 }))
  root.appendChild(svgEl('rect', { x: 56, y: 32, width: 118, height: 130, rx: 8, fill: '#ffffff', stroke: 'currentColor', 'stroke-width': 1.5 }))
  for (let i = 0; i < LINES.length; i++) {
    const line = LINES[i] as (typeof LINES)[number]
    root.appendChild(svgEl('rect', { x: 68, y: line.y, width: line.width, height: 5, rx: 2.5, fill: 'currentColor', opacity: line.opacity }))
  }
  return root
}

/**
 * A part of the illustration that moves: its own html box over the still svg, holding a small svg of its own. Trident
 * applies css animations and transforms to html elements but not to the children of an svg.
 */
function movingPart(className: string, x: number, y: number, width: number, height: number, draw: (svg: SVGElement) => void): HTMLElement {
  const node = el('span', className)
  node.style.left = px(x * K)
  node.style.top = px(y * K)
  const svg = svgEl('svg', { width: width * K, height: height * K, viewBox: x + ' ' + y + ' ' + width + ' ' + height, 'aria-hidden': 'true', focusable: 'false' })
  draw(svg)
  node.appendChild(svg)
  return node
}

/** The box the illustration sits in. */
function artFrame(): HTMLElement {
  const frame = el('div', 'hero-art')
  frame.appendChild(documentArt())
  return frame
}

/** The frame of a hero: copy, art and actions. */
export function shell(copy: HTMLElement, art: HTMLElement, actions: HTMLElement[]): HTMLElement {
  const hero = el('section', 'hero')
  const main = el('div', 'hero-main')
  main.appendChild(art)
  main.appendChild(copy)
  hero.appendChild(main)
  if (actions.length > 0) {
    const row = el('div', 'hero-actions')
    for (let i = 0; i < actions.length; i++) row.appendChild(actions[i] as HTMLElement)
    hero.appendChild(row)
  }
  return hero
}

/** The illustration of the idle screen. */
export function idleArt(): HTMLElement {
  const frame = artFrame()
  const svg = frame.firstChild as SVGElement
  svg.appendChild(svgEl('line', { x1: 190, y1: 22, x2: 148, y2: 64, stroke: 'currentColor', 'stroke-width': 4, 'stroke-linecap': 'round' }))
  svg.appendChild(svgEl('path', { d: 'M 191 12 L 194.5 19 L 201.5 22 L 194.5 25 L 191 32 L 187.5 25 L 180.5 22 L 187.5 19 Z', fill: 'currentColor' }))
  frame.appendChild(
    movingPart('spark spark-1', 212.5, 56, 11, 11.4, function (s) {
      s.appendChild(svgEl('path', { d: 'M218 56 L219.2 60.5 L223.5 61.7 L219.2 62.9 L218 67.4 L216.8 62.9 L212.5 61.7 L216.8 60.5 Z', fill: 'currentColor' }))
    })
  )
  frame.appendChild(
    movingPart('spark spark-2', 23.5, 96, 9, 9, function (s) {
      s.appendChild(svgEl('path', { d: 'M28 96 L29 99.5 L32.5 100.5 L29 101.5 L28 105 L27 101.5 L23.5 100.5 L27 99.5 Z', fill: 'currentColor' }))
    })
  )
  frame.appendChild(
    movingPart('spark spark-3', 203.5, 105.5, 5, 5, function (s) {
      s.appendChild(svgEl('circle', { cx: 206, cy: 108, r: 2.5, fill: 'currentColor' }))
    })
  )
  return frame
}

/** The illustration of the error screen. */
export function errorArt(): HTMLElement {
  const frame = artFrame()
  frame.appendChild(
    movingPart('alert-badge', 144, 18, 52, 52, function (s) {
      s.appendChild(svgEl('circle', { cx: 170, cy: 44, r: 26, fill: '#ffffff' }))
      s.appendChild(svgEl('circle', { cx: 170, cy: 44, r: 22, fill: ALERT }))
      s.appendChild(svgEl('rect', { x: 168, y: 32, width: 4, height: 16, rx: 2, fill: '#ffffff' }))
      s.appendChild(svgEl('circle', { cx: 170, cy: 56, r: 2.5, fill: '#ffffff' }))
    })
  )
  return frame
}

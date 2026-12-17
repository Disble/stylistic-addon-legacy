// The idle and error heroes, the selection preview and the restoring skeleton. Same frame as the main add-in's
// AnalysisHeroShell: the illustration and the copy are centred in the free space, the actions sit at the bottom.
import { button, el, spinner, svgEl } from './dom'
import { icon } from './icons'

const ALERT = '#d13438'
/** The illustration is drawn on a 240 x 200 viewBox and shown 200 px wide. */
const ART_WIDTH = 200
const ART_HEIGHT = 167
const K = ART_WIDTH / 240

const LINES = [
  { y: 54, width: 68, opacity: 0.3 },
  { y: 68, width: 92, opacity: 0.18 },
  { y: 82, width: 56, opacity: 0.18 },
  { y: 106, width: 92, opacity: 0.18 },
  { y: 120, width: 78, opacity: 0.18 },
  { y: 134, width: 44, opacity: 0.18 }
]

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

function artFrame(): HTMLElement {
  const frame = el('div', 'hero-art')
  frame.appendChild(documentArt())
  return frame
}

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

/** The primary call to action: full width, with the wand icon, or a spinner and "Analizando..." while it works. */
export function analyzeButton(busy: boolean, onClick: () => void): HTMLElement {
  const node = button({ label: busy ? 'Analizando...' : 'Analizar y sugerir', className: 'btn-primary btn-block', icon: busy ? undefined : icon('wand', 20), disabled: busy, onClick: onClick })
  if (busy) node.insertBefore(spinner(true), node.firstChild)
  return node
}

/** The single-line chip that says a selection is active (SelectionPreview). */
export function selectionPreview(charCount: number, text: string): HTMLElement {
  const node = el('div', 'selection-preview')
  node.setAttribute('role', 'status')
  node.appendChild(icon('selection', 16))
  node.appendChild(el('span', 'selection-label', 'Selección activa · ' + charCount + ' caracteres'))
  node.setAttribute('title', '“' + text + '”')
  return node
}

function shell(copy: HTMLElement, art: HTMLElement, actions: HTMLElement[]): HTMLElement {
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

export function idleHero(options: { note?: string; selection?: { count: number; text: string }; busy: boolean; onAnalyze: () => void }): HTMLElement {
  const copy = el('div', 'hero-copy')
  copy.appendChild(el('h2', 'hero-title', 'Listo para revisar tu texto'))
  copy.appendChild(el('p', 'hero-subtitle', 'Analiza el documento completo o selecciona un fragmento para empezar.'))
  if (options.note) {
    const note = el('p', 'hero-note', options.note)
    note.setAttribute('role', 'status')
    copy.appendChild(note)
  }
  const actions: HTMLElement[] = [analyzeButton(options.busy, options.onAnalyze)]
  if (options.selection) actions.push(selectionPreview(options.selection.count, options.selection.text))
  return shell(copy, idleArt(), actions)
}

export function errorHero(options: { message: string; retryQuery: boolean; onRetry: () => void; selection?: { count: number; text: string } }): HTMLElement {
  const copy = el('div', 'hero-copy')
  copy.appendChild(el('h2', 'hero-title hero-title-error', options.retryQuery ? 'No pudimos recuperar el resultado' : 'El análisis no pudo completarse'))
  copy.appendChild(el('p', 'hero-text', options.message))
  copy.appendChild(
    el('p', 'hero-guidance', options.retryQuery ? 'Reintentá la consulta del mismo run sin reenviar el texto al backend.' : 'Reintentá el análisis completo para volver a enviar la petición al backend.')
  )
  const actions: HTMLElement[] = [button({ label: options.retryQuery ? 'Reintentar consulta' : 'Reintentar análisis', className: 'btn-primary btn-block', onClick: options.onRetry })]
  if (options.selection) actions.push(selectionPreview(options.selection.count, options.selection.text))
  const hero = shell(copy, errorArt(), actions)
  hero.className = 'hero hero-error'
  hero.setAttribute('role', 'alert')
  return hero
}

export function restoringSkeleton(): HTMLElement {
  const root = el('div', 'skel')
  root.setAttribute('role', 'status')
  root.appendChild(el('p', 'skel-label', 'Cargando la revisión guardada en el documento'))
  const widths = ['40%', '60%']
  for (let i = 0; i < widths.length; i++) {
    const bar = el('div', 'skel-bar')
    bar.style.width = widths[i] as string
    bar.style.height = '16px'
    root.appendChild(bar)
  }
  for (let c = 0; c < 3; c++) {
    const card = el('div', 'skel-card')
    const heights = ['16px', '12px', '20px', '12px']
    for (let i = 0; i < heights.length; i++) {
      const bar = el('div', 'skel-bar')
      bar.style.height = heights[i] as string
      bar.style.width = i === 3 ? '70%' : '100%'
      card.appendChild(bar)
    }
    card.appendChild(el('span', 'skel-btn'))
    card.appendChild(el('span', 'skel-btn'))
    root.appendChild(card)
  }
  return root
}

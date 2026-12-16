// The idle and error heroes, the selection preview and the restoring skeleton.
import { button, el, spinner, svgEl } from './dom'
import { icon } from './icons'

const INK = '#0f6cbd'

function page(): SVGElement[] {
  const parts: SVGElement[] = []
  parts.push(svgEl('rect', { x: 34, y: 10, width: 72, height: 96, rx: 6, fill: '#ffffff', stroke: '#d1d1d1', 'stroke-width': 2 }))
  const lines = [28, 40, 52, 64, 76]
  for (let i = 0; i < lines.length; i++) {
    parts.push(svgEl('rect', { x: 46, y: lines[i] as number, width: i === lines.length - 1 ? 28 : 48, height: 5, rx: 2.5, fill: '#e0e0e0' }))
  }
  return parts
}

function art(): SVGElement {
  const root = svgEl('svg', { width: 140, height: 120, viewBox: '0 0 140 120', 'aria-hidden': 'true', focusable: 'false' })
  root.setAttribute('class', 'hero-art')
  return root
}

function sparkle(cx: number, cy: number, className: string): SVGElement {
  const s = svgEl('path', { d: 'M' + cx + ' ' + (cy - 6) + ' L' + (cx + 1.8) + ' ' + (cy - 1.8) + ' L' + (cx + 6) + ' ' + cy + ' L' + (cx + 1.8) + ' ' + (cy + 1.8) + ' L' + cx + ' ' + (cy + 6) + ' L' + (cx - 1.8) + ' ' + (cy + 1.8) + ' L' + (cx - 6) + ' ' + cy + ' L' + (cx - 1.8) + ' ' + (cy - 1.8) + ' Z', fill: INK })
  s.setAttribute('class', className)
  return s
}

export function idleArt(): SVGElement {
  const root = art()
  const parts = page()
  for (let i = 0; i < parts.length; i++) root.appendChild(parts[i] as SVGElement)
  root.appendChild(svgEl('path', { d: 'M92 92 L120 64', stroke: INK, 'stroke-width': 4, 'stroke-linecap': 'round' }))
  root.appendChild(sparkle(112, 40, 'spark-1'))
  root.appendChild(sparkle(126, 82, 'spark-2'))
  root.appendChild(sparkle(24, 30, 'spark-3'))
  return root
}

export function errorArt(): SVGElement {
  const root = art()
  const parts = page()
  for (let i = 0; i < parts.length; i++) root.appendChild(parts[i] as SVGElement)
  const badge = svgEl('g', {})
  badge.setAttribute('class', 'alert-badge')
  badge.appendChild(svgEl('circle', { cx: 98, cy: 88, r: 18, fill: '#bc2f32' }))
  badge.appendChild(svgEl('path', { d: 'M98 78 v12 M98 96 v1', stroke: '#ffffff', 'stroke-width': 3, 'stroke-linecap': 'round' }))
  root.appendChild(badge)
  return root
}

export function analyzeButton(busy: boolean, onClick: () => void): HTMLElement {
  const node = button({ label: busy ? 'Analizando...' : 'Analizar y sugerir', className: 'btn-primary', icon: busy ? undefined : icon('wand', 20), disabled: busy, onClick: onClick })
  if (busy) node.insertBefore(spinner(true), node.firstChild)
  return node
}

export function selectionPreview(charCount: number, text: string): HTMLElement {
  const node = el('p', 'selection-preview')
  node.appendChild(icon('selection', 16))
  node.appendChild(document.createTextNode('Selección activa · ' + charCount + ' caracteres'))
  node.setAttribute('title', text)
  return node
}

export function idleHero(options: { note?: string; selection?: { count: number; text: string }; busy: boolean; onAnalyze: () => void }): HTMLElement {
  const hero = el('section', 'hero')
  hero.appendChild(idleArt())
  hero.appendChild(el('h2', 'hero-title', 'Listo para revisar tu texto'))
  hero.appendChild(el('p', 'hero-text', 'Analiza el documento completo o selecciona un fragmento para empezar.'))
  if (options.note) hero.appendChild(el('p', 'hero-note', options.note))
  hero.appendChild(analyzeButton(options.busy, options.onAnalyze))
  if (options.selection) hero.appendChild(selectionPreview(options.selection.count, options.selection.text))
  return hero
}

export function errorHero(options: { message: string; retryQuery: boolean; onRetry: () => void }): HTMLElement {
  const hero = el('section', 'hero')
  hero.setAttribute('role', 'alert')
  hero.appendChild(errorArt())
  hero.appendChild(el('h2', 'hero-title', options.retryQuery ? 'No pudimos recuperar el resultado' : 'El análisis no pudo completarse'))
  hero.appendChild(el('p', 'hero-text', options.message))
  hero.appendChild(
    el('p', 'hero-guidance', options.retryQuery ? 'Reintentá la consulta del mismo run sin reenviar el texto al backend.' : 'Reintentá el análisis completo para volver a enviar la petición al backend.')
  )
  hero.appendChild(button({ label: options.retryQuery ? 'Reintentar consulta' : 'Reintentar análisis', className: 'btn-primary', onClick: options.onRetry }))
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

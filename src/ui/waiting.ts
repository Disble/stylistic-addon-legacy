// The waiting screen: header, journey, section and category pills, the quill stage, the marking card and the cancel
// confirmation. Everything is drawn from `WaitingView` (domain/waiting).
import type { WaitingView } from '../domain/waiting'
import { button, el, setClass, svgEl } from './dom'
import { categoryAccent } from './card'

const EXCERPT_MAX = 280

/** The text of the user's instructions as the progress screen quotes it: one line of whitespace, cut at 280. */
export function instructionsExcerpt(text: string | null | undefined): string | undefined {
  const flat = (text || '').replace(/\s+/g, ' ').replace(/^\s+|\s+$/g, '')
  if (!flat) return undefined
  return flat.length > EXCERPT_MAX ? flat.slice(0, EXCERPT_MAX - 1) + '…' : flat
}

export interface Stage {
  node: SVGElement
  /** Moves the quill, the band and the sweep for this moment; called on every animation frame. */
  update(motion: string, nowMs: number, marked: number, total: number): void
}

const MARK_COLUMNS = 5
const MARK_ROWS = [80, 98, 116, 134]

/**
 * The illustration of the page and the quill. Trident cannot animate an svg with CSS transforms, so a script moves
 * the parts by setting their attributes on each animation frame.
 */
export function createStage(): Stage {
  const root = svgEl('svg', { width: 200, height: 143, viewBox: '0 0 280 200', 'aria-hidden': 'true', focusable: 'false' })
  root.setAttribute('class', 'stage')
  root.appendChild(svgEl('rect', { x: 100, y: 40, width: 110, height: 130, rx: 6, fill: '#ffffff', stroke: '#d1d1d1', 'stroke-width': 2 }))
  const ink: SVGElement[] = []
  for (let i = 0; i < MARK_ROWS.length; i++) {
    const line = svgEl('rect', { x: 128, y: MARK_ROWS[i] as number, width: 0, height: 4, rx: 2, fill: '#0f6cbd', opacity: 0.35 })
    ink.push(line)
    root.appendChild(line)
  }
  const marks: SVGElement[] = []
  for (let r = 0; r < MARK_ROWS.length; r++) {
    for (let c = 0; c < MARK_COLUMNS; c++) {
      const mark = svgEl('rect', { x: 128 + c * 13, y: (MARK_ROWS[r] as number) - 1, width: 9, height: 6, rx: 2, fill: '#d1d1d1', opacity: 0 })
      marks.push(mark)
      root.appendChild(mark)
    }
  }
  const band = svgEl('rect', { x: 104, y: 60, width: 102, height: 14, fill: '#0f6cbd', opacity: 0 })
  const sweep = svgEl('rect', { x: 104, y: 44, width: 10, height: 122, fill: '#0e700e', opacity: 0 })
  root.appendChild(band)
  root.appendChild(sweep)
  const quill = svgEl('g', { transform: 'translate(238,168)' })
  quill.appendChild(svgEl('path', { d: 'M0 0 L18 -34 Q30 -52 44 -50 Q40 -34 24 -16 Z', fill: '#0f6cbd' }))
  quill.appendChild(svgEl('path', { d: 'M0 0 L26 -30', stroke: '#ffffff', 'stroke-width': 1.5 }))
  root.appendChild(quill)

  return {
    node: root,
    update: function (motion, nowMs, marked, total) {
      const t = nowMs / 1000
      let qx = 238
      let qy = 168
      band.setAttribute('opacity', '0')
      sweep.setAttribute('opacity', '0')
      for (let i = 0; i < ink.length; i++) ink[i]?.setAttribute('width', motion === 'writing' ? String(8 + Math.abs(Math.sin(t * 1.3 + i)) * 60) : '0')
      const shown = motion === 'marking' ? Math.min(total, marks.length) : 0
      for (let i = 0; i < marks.length; i++) {
        const mark = marks[i] as SVGElement
        mark.setAttribute('opacity', i < shown ? '1' : '0')
        mark.setAttribute('fill', i < marked ? '#0e700e' : '#d1d1d1')
      }
      if (motion === 'reading') {
        band.setAttribute('opacity', '0.18')
        band.setAttribute('y', String(50 + Math.abs(Math.sin(t * 0.9)) * 100))
      } else if (motion === 'checking') {
        sweep.setAttribute('opacity', '0.22')
        sweep.setAttribute('x', String(104 + (((t * 0.5) % 1) * 96)))
      } else if (motion === 'writing') {
        qx = 128 + Math.abs(Math.sin(t * 1.3)) * 60
        qy = 90 + ((Math.floor(t * 0.65)) % 4) * 18
      } else if (motion === 'marking' && total > 0) {
        const index = Math.min(marked, Math.min(total, marks.length) - 1)
        qx = 128 + (index % MARK_COLUMNS) * 13 + 4
        qy = (MARK_ROWS[Math.floor(index / MARK_COLUMNS) % MARK_ROWS.length] as number) + 2
      }
      quill.setAttribute('transform', 'translate(' + qx + ',' + qy + ')')
    }
  }
}

export interface WaitingProps {
  view: WaitingView
  documentTitle: string | undefined
  instructionsExcerpt: string | undefined
  /** `marking` once Word is receiving the changes: cancelling then keeps what is marked. */
  marking: boolean
  askingCancel: boolean
  cancelling: boolean
  stage: Stage
  onAskCancel(): void
  onKeepWaiting(): void
  onConfirmCancel(): void
}

export function motionOf(view: WaitingView): string {
  if (view.card) return 'marking'
  if (view.sections) {
    for (let i = 0; i < view.sections.length; i++) {
      const s = view.sections[i] as NonNullable<WaitingView['sections']>[number]
      if (s.status === 'active') return s.section
    }
  }
  return 'resting'
}

/** Draws one frame of the waiting screen. The caller keeps `stage` between frames. */
export function renderWaiting(props: WaitingProps): HTMLElement {
  const view = props.view
  const root = el('section', 'wait')
  root.appendChild(el('div', 'wait-title', 'Analizando tu texto'))
  const doc = el('div', 'wait-doc', props.documentTitle || '')
  if (props.documentTitle) doc.setAttribute('title', props.documentTitle)
  root.appendChild(doc)

  const live = el('div', 'sr-only', view.headline + '. ' + view.detail)
  live.setAttribute('role', 'status')
  root.appendChild(live)
  const headline = el('div', 'wait-headline', view.headline)
  headline.setAttribute('aria-hidden', 'true')
  root.appendChild(headline)
  const detail = el('div', 'wait-detail', view.detail)
  detail.setAttribute('aria-hidden', 'true')
  root.appendChild(detail)

  const journey = el('ol', 'journey')
  journey.style.margin = '0 0 12px 0'
  for (let i = 0; i < view.nodes.length; i++) {
    const node = view.nodes[i] as WaitingView['nodes'][number]
    const item = el('li', 'journey-node journey-' + node.status)
    item.appendChild(el('span', 'journey-dot'))
    item.appendChild(el('span', 'sr-only', node.srPrefix))
    item.appendChild(document.createTextNode(node.label))
    journey.appendChild(item)
  }
  root.appendChild(journey)

  if (view.sections) {
    const pills = el('div', 'pills')
    for (let i = 0; i < view.sections.length; i++) {
      const pill = view.sections[i] as NonNullable<WaitingView['sections']>[number]
      const node = el('span', 'pill-section pill-section-' + pill.status)
      node.appendChild(el('span', 'sr-only', pill.srPrefix))
      node.appendChild(document.createTextNode(pill.label))
      pills.appendChild(node)
    }
    root.appendChild(pills)
  }
  if (props.instructionsExcerpt && view.nodes[2] && (view.nodes[2] as { status: string }).status === 'active') {
    const excerpt = el('p', 'excerpt')
    excerpt.appendChild(el('span', 'excerpt-title', 'Tus instrucciones de corrección '))
    excerpt.appendChild(document.createTextNode('«' + props.instructionsExcerpt + '»'))
    root.appendChild(excerpt)
  }
  if (view.categories) {
    const cats = el('div', 'cat-pills')
    for (let i = 0; i < view.categories.length; i++) {
      const cat = view.categories[i] as NonNullable<WaitingView['categories']>[number]
      cats.appendChild(el('span', 'cat-pill cat-pill-' + cat.tone, cat.label))
    }
    root.appendChild(cats)
    const beat = el('div', 'beat', view.toast ? view.toast.text : '')
    if (view.toast) beat.setAttribute('data-key', String(view.toast.key))
    root.appendChild(beat)
  }

  root.appendChild(props.stage.node)

  if (view.card) {
    const card = el('div', 'mark-card')
    card.setAttribute('data-category', categoryAccent(view.card.category))
    card.appendChild(el('div', 'mark-kind', view.card.category + ' · ' + view.card.kind))
    const diff = el('div', 'card-diff')
    diff.appendChild(el('div', view.card.isComment ? 'card-justification' : 'diff-original', view.card.anchor))
    if (!view.card.isComment) diff.appendChild(el('div', 'diff-suggested', view.card.suggestedText))
    card.appendChild(diff)
    card.appendChild(el('div', 'card-justification', view.card.justification))
    root.appendChild(card)
  }
  if (view.tally) root.appendChild(el('p', 'mark-tally', view.tally))
  if (view.profileNote) root.appendChild(el('p', 'wait-note', view.profileNote))

  const cancel = el('div', 'cancel-row')
  if (props.askingCancel) {
    cancel.appendChild(button({ label: 'Seguir esperando', onClick: props.onKeepWaiting, disabled: props.cancelling }))
    cancel.appendChild(button({ label: 'Sí, cancelar', className: 'btn-primary', onClick: props.onConfirmCancel, disabled: props.cancelling }))
    cancel.appendChild(el('p', 'cancel-hint', props.marking ? 'Se conservan los cambios ya marcados.' : 'Se pierde lo que ya llevamos corregido.'))
  } else {
    cancel.appendChild(button({ label: 'Cancelar', onClick: props.onAskCancel }))
    if (props.marking) cancel.appendChild(el('p', 'cancel-hint', 'Si cancelas ahora, se conservan los cambios ya marcados.'))
  }
  root.appendChild(cancel)
  setClass(root, 'wait-marking', props.marking)
  return root
}

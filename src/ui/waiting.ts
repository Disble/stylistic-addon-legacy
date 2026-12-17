// The waiting screen, built like the main add-in's AnalysisProgressHero: a header, the quill stage, the six-step
// journey, the headline, the pills, the suggestion being marked, the instructions excerpt, and the cancel actions.
//
// It is built once and then patched in place (`update`), never redrawn: a css animation restarts whenever its element
// is created or put back in the document, so a screen redrawn on every state change would never move. Everything that
// moves is an html element with its own small svg, because Trident (Internet Explorer 11) applies css animations and
// transforms to html elements but not to the children of an svg.
import type { WaitingState, WaitingView } from '../domain/waiting'
import { button, el, setClass, svgEl } from './dom'

const EXCERPT_MAX = 280

/** The text of the user's instructions as the progress screen quotes it: one line of whitespace, cut at 280. */
export function instructionsExcerpt(text: string | null | undefined): string | undefined {
  const flat = (text || '').replace(/\s+/g, ' ').replace(/^\s+|\s+$/g, '')
  if (!flat) return undefined
  return flat.length > EXCERPT_MAX ? flat.slice(0, EXCERPT_MAX).replace(/\s+$/, '') + '…' : flat
}

export type StageName = WaitingState['stage']
export type Motion = 'reading' | 'writing' | 'checking' | 'resting' | 'marking'

/** What the quill does (deriveMotion in the main add-in): it marks in Word, follows the hub's section, or rests. */
export function motionOf(state: WaitingState): Motion {
  if (state.stage === 'marking') return 'marking'
  if (state.stage === 'analyzing' && state.progress) return state.progress.section as Motion
  return 'resting'
}

// ---------------------------------------------------------------------------------------------------------------
// The stage (AnalysisQuillStage). Drawn in the main add-in's own units: 320 x 236, the art shifted down by 14.

const STAGE_WIDTH = 320
const STAGE_HEIGHT = 236
const ART_TOP = 14
const MARKING_SCALE = 0.7
const QUILL_REST = { x: 238, y: 168 }
const INK_LINES = [
  { y: 82, length: 68 },
  { y: 100, length: 62 },
  { y: 118, length: 68 },
  { y: 136, length: 68 }
]
const MARK_ROWS = [80, 98, 116, 134]
const MARK_COLUMNS = 5
const MAX_MARKS = MARK_ROWS.length * MARK_COLUMNS
const STAR_PATH = 'M0 -9 L2.4 -2.4 L9 0 L2.4 2.4 L0 9 L-2.4 2.4 L-9 0 L-2.4 -2.4 Z'
const FEATHER_PATH =
  'M0 0 C 4 -18, 12 -44, 28 -68 C 42 -88, 62 -102, 88 -110 C 84 -94, 78 -84, 70 -74 C 76 -74, 80 -74, 83 -72 C 72 -58, 62 -48, 50 -40 C 56 -40, 60 -40, 63 -38 C 48 -24, 30 -12, 8 -4 Z'

function round(value: number): number {
  return Math.round(value * 100) / 100
}

function px(value: number): string {
  return round(value) + 'px'
}

/** An absolutely placed html box, in stage units. */
function placed(className: string, x: number, y: number, width?: number, height?: number): HTMLElement {
  const node = el('div', className)
  node.style.left = px(x)
  node.style.top = px(y)
  if (width !== undefined) node.style.width = px(width)
  if (height !== undefined) node.style.height = px(height)
  return node
}

function starSvg(fill: string, size: number): SVGElement {
  const svg = svgEl('svg', { width: size, height: size, viewBox: '-9 -9 18 18', 'aria-hidden': 'true', focusable: 'false' })
  svg.appendChild(svgEl('path', { d: STAR_PATH, fill: fill }))
  return svg
}

/** The still art: halo, page, folded corner, the grey lines and the swoosh under the page. */
function stageArt(): SVGElement {
  const svg = svgEl('svg', { width: STAGE_WIDTH, height: STAGE_HEIGHT, viewBox: '0 0 ' + STAGE_WIDTH + ' ' + STAGE_HEIGHT, 'aria-hidden': 'true', focusable: 'false' })
  svg.setAttribute('class', 'stage-art')
  const defs = svgEl('defs', {})
  const swoosh = svgEl('linearGradient', { id: 'wait-swoosh', x1: 0, x2: 1, y1: 0, y2: 0 })
  swoosh.appendChild(svgEl('stop', { offset: 0, 'stop-color': '#0F6CBD' }))
  swoosh.appendChild(svgEl('stop', { offset: 1, 'stop-color': '#B4D6FA' }))
  defs.appendChild(swoosh)
  svg.appendChild(defs)
  const group = svgEl('g', { transform: 'translate(0 ' + ART_TOP + ')' })
  group.appendChild(svgEl('circle', { cx: 160, cy: 114, r: 106, fill: '#F3F8FE' }))
  group.appendChild(svgEl('path', { d: 'M118 40 H198 L220 62 V172 Q220 180 212 180 H118 Q110 180 110 172 V48 Q110 40 118 40 Z', fill: '#FFFFFF', stroke: '#96C6FA', 'stroke-width': 1.5 }))
  group.appendChild(svgEl('path', { d: 'M198 40 V56 Q198 62 204 62 H220 Z', fill: '#B4D6FA' }))
  for (let i = 0; i < INK_LINES.length; i++) {
    const line = INK_LINES[i] as (typeof INK_LINES)[number]
    group.appendChild(svgEl('rect', { x: 128, y: line.y - 2, width: line.length, height: 4, rx: 2, fill: '#CFE4FA' }))
  }
  group.appendChild(svgEl('path', { d: 'M60 198 C 118 182, 196 206, 250 186', fill: 'none', stroke: 'url(#wait-swoosh)', 'stroke-linecap': 'round', 'stroke-width': 3 }))
  svg.appendChild(group)
  return svg
}

function quillSvg(): SVGElement {
  // The feather reaches 90 units up and 72 right of the origin (82 % of its path); the box leaves room around it.
  const svg = svgEl('svg', { width: 96, height: 108, viewBox: '-12 -96 96 108', 'aria-hidden': 'true', focusable: 'false' })
  svg.setAttribute('class', 'quill-art')
  const defs = svgEl('defs', {})
  const gradient = svgEl('linearGradient', { id: 'wait-feather', x1: 0, x2: 1, y1: 1, y2: 0 })
  gradient.appendChild(svgEl('stop', { offset: 0, 'stop-color': '#0B47C2' }))
  gradient.appendChild(svgEl('stop', { offset: 1, 'stop-color': '#4C9BF2' }))
  defs.appendChild(gradient)
  svg.appendChild(defs)
  const group = svgEl('g', { transform: 'scale(.82)' })
  group.appendChild(svgEl('path', { d: FEATHER_PATH, fill: 'url(#wait-feather)' }))
  group.appendChild(svgEl('path', { d: 'M1 -1 C 18 -36, 44 -74, 84 -108', fill: 'none', opacity: 0.85, stroke: '#FFFFFF', 'stroke-linecap': 'round', 'stroke-width': 1.6 }))
  svg.appendChild(group)
  return svg
}

export interface StageProps {
  motion: Motion
  /** Marking: the page shows the count, the quill sits on the line being marked and the stage shrinks. */
  marking: boolean
  locating: boolean
  headline: string
  marked: number
  total: number
  toast: { key: number; text: string } | null
  profileNote: string | null
}

interface Stage {
  node: HTMLElement
  update(props: StageProps): void
  fit(): void
}

function createStage(): Stage {
  const root = el('div', 'stage stage-resting')
  root.setAttribute('role', 'img')
  const scaler = el('div', 'stage-scaler')
  scaler.appendChild(stageArt())
  const layer = placed('stage-layer', 0, ART_TOP, STAGE_WIDTH, STAGE_HEIGHT - ART_TOP)
  scaler.appendChild(layer)

  // The ink: four lines drawn in turn while the hub writes (the width grows, see the keyframes).
  for (let i = 0; i < INK_LINES.length; i++) {
    const line = INK_LINES[i] as (typeof INK_LINES)[number]
    layer.appendChild(placed('stage-ink stage-ink-' + i, 126, line.y - 2, line.length + 4, 4))
  }
  const marks: HTMLElement[] = []
  const band = placed('stage-band', 120, 75, 86, 14)
  const sweep = placed('stage-sweep', 114, 46, 102, 3)
  layer.appendChild(band)
  layer.appendChild(sweep)
  const corner = placed('stage-star', 229, 65, 18, 18)
  corner.appendChild(starSvg('#0F6CBD', 18))
  layer.appendChild(corner)
  const badge = placed('stage-badge', 196, 160, 28, 24)
  layer.appendChild(badge)

  const quill = placed('quill', 0, 0)
  const sway = el('div', 'quill-sway')
  sway.appendChild(placed('quill-feather', -12, -96, 96, 108))
  ;(sway.firstChild as HTMLElement).appendChild(quillSvg())
  const nib = placed('quill-star', -9, -9, 18, 18)
  nib.appendChild(starSvg('#D9984F', 18))
  sway.appendChild(nib)
  quill.appendChild(sway)
  layer.appendChild(quill)
  root.appendChild(scaler)

  let toastNode: HTMLElement | undefined
  let toastKey = -1
  let profileNode: HTMLElement | undefined
  let scale = 1
  let fitted = false

  function fit(): void {
    const measured = root.offsetWidth
    const width = measured || STAGE_WIDTH
    const factor = (width / STAGE_WIDTH) * scale
    scaler.style.transform = 'translate(' + px((width - STAGE_WIDTH * factor) / 2) + ',0) scale(' + Math.round(factor * 10000) / 10000 + ')'
    if (!fitted && measured > 0) {
      // The first placement in the document is not an animation: take the transitions away, then give them back.
      fitted = true
      root.style.transition = 'none'
      scaler.style.transition = 'none'
      void root.offsetWidth
      root.style.transition = ''
      scaler.style.transition = ''
    }
  }

  return {
    node: root,
    fit: fit,
    update: function (props) {
      root.className = 'stage stage-' + props.motion
      root.setAttribute('aria-label', props.headline)
      scale = props.marking ? MARKING_SCALE : 1
      root.style.height = px(STAGE_HEIGHT * scale)
      fit()

      // The page lines: the pending ones while Word marks or the hub's answer is placed; amber until marked.
      const shown = props.marking ? Math.min(props.total, MAX_MARKS) : props.locating ? MAX_MARKS : 0
      while (marks.length < shown) {
        const index = marks.length
        const mark = placed('stage-mark', 128 + (index % MARK_COLUMNS) * 13, MARK_ROWS[Math.floor(index / MARK_COLUMNS)] as number, 9, 4)
        marks.push(mark)
        layer.insertBefore(mark, band)
      }
      for (let i = 0; i < marks.length; i++) {
        const mark = marks[i] as HTMLElement
        mark.style.display = i < shown ? '' : 'none'
        setClass(mark, 'stage-mark-done', props.marking && i < props.marked)
      }

      let qx = QUILL_REST.x
      let qy = QUILL_REST.y
      if (props.marking && shown > 0) {
        const line = Math.min(props.marked, shown - 1)
        qx = 128 + (line % MARK_COLUMNS) * 13 + 4.5
        qy = (MARK_ROWS[Math.floor(line / MARK_COLUMNS)] as number) + 2
      }
      quill.style.transform = 'translate(' + px(qx) + ',' + px(qy) + ')'

      const wide = props.marked + '/' + props.total
      badge.style.display = props.marking ? 'block' : 'none'
      if (props.marking) {
        const long = wide.length > 2
        badge.style.left = px(long ? 182 : 196)
        badge.style.width = px(long ? 46 : 28)
        if (badge.textContent !== wide) badge.textContent = wide
      }

      if (!props.toast) {
        if (toastNode && toastNode.parentNode) toastNode.parentNode.removeChild(toastNode)
        toastNode = undefined
        toastKey = -1
      } else if (props.toast.key !== toastKey) {
        // A new notice is a new element, so its entrance plays again.
        if (toastNode && toastNode.parentNode) toastNode.parentNode.removeChild(toastNode)
        toastKey = props.toast.key
        toastNode = el('div', 'stage-toast-anchor')
        toastNode.setAttribute('aria-hidden', 'true')
        const chip = el('div', 'stage-toast')
        chip.appendChild(el('span', 'stage-toast-dot'))
        chip.appendChild(document.createTextNode(props.toast.text))
        toastNode.appendChild(chip)
        root.appendChild(toastNode)
      }

      if (!props.profileNote) {
        if (profileNode && profileNode.parentNode) profileNode.parentNode.removeChild(profileNode)
        profileNode = undefined
      } else if (!profileNode) {
        profileNode = el('div', 'stage-profile')
        profileNode.appendChild(el('span', 'stage-profile-dot'))
        profileNode.appendChild(document.createTextNode(props.profileNote))
        root.appendChild(profileNode)
      }
    }
  }
}

// ---------------------------------------------------------------------------------------------------------------
// The journey (AnalysisJourney): six 32 px circles over a track that fills; only the active step shows its name.

const JOURNEY_ICONS: { [id: string]: string[] } = {
  text: ['M3 3h10v4H3z', 'M3 9h10v4H3z', 'M5.5 5h.01M5.5 11h.01'],
  checks: ['M3 4.5h7M3 8h7M3 11.5h4', 'M10 11.5l1.5 1.5 2.5-3'],
  instructions: ['M3 5h10M3 11h10', 'M7.6 5a1.6 1.6 0 1 1-3.2 0 1.6 1.6 0 0 1 3.2 0z', 'M11.6 11a1.6 1.6 0 1 1-3.2 0 1.6 1.6 0 0 1 3.2 0z'],
  correction: ['M3.5 13 C5 8.5, 8 5, 13 3 C12.5 7, 10 10, 5.5 11.5', 'M3.5 13 L7 9.5'],
  location: ['M3 5l1.5 1.5L7 4M3 11l1.5 1.5L7 10M9.5 5.2h3.5M9.5 11.2h3.5'],
  marking: ['M5 2.5h4.5l3 3v8h-7.5z', 'M9.5 2.5v3h3M7 9h3.5M7 11.5h2.5']
}

function journeyIcon(id: string): SVGElement {
  const svg = svgEl('svg', { width: 16, height: 16, viewBox: '0 0 16 16', fill: 'none', stroke: 'currentColor', 'stroke-width': 1.5, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true', focusable: 'false' })
  const paths = JOURNEY_ICONS[id] as string[]
  for (let i = 0; i < paths.length; i++) svg.appendChild(svgEl('path', { d: paths[i] as string }))
  return svg
}

interface JourneyParts {
  node: HTMLElement
  fill: HTMLElement
  items: { node: HTMLElement; label: HTMLElement; prefix: HTMLElement; text: Text }[]
  update(view: WaitingView): void
}

function createJourney(): JourneyParts {
  const root = el('div', 'journey')
  const track = el('div', 'journey-track')
  const fill = el('div', 'journey-track-fill')
  track.appendChild(fill)
  root.appendChild(track)
  const row = el('div', 'journey-nodes')
  root.appendChild(row)
  const items: JourneyParts['items'] = []
  const ids = ['text', 'checks', 'instructions', 'correction', 'location', 'marking']
  for (let i = 0; i < ids.length; i++) {
    const node = el('div', 'journey-node journey-pending')
    node.setAttribute('data-node', ids[i] as string)
    const wrap = el('span', 'journey-wrap')
    wrap.appendChild(el('span', 'journey-ring'))
    const circle = el('span', 'journey-circle')
    circle.appendChild(journeyIcon(ids[i] as string))
    wrap.appendChild(circle)
    node.appendChild(wrap)
    const label = el('span', 'sr-only')
    const prefix = el('span', 'sr-only')
    const text = document.createTextNode('')
    label.appendChild(prefix)
    label.appendChild(text)
    node.appendChild(label)
    row.appendChild(node)
    items.push({ node: node, label: label, prefix: prefix, text: text })
  }
  return {
    node: root,
    fill: fill,
    items: items,
    update: function (view) {
      for (let i = 0; i < items.length; i++) {
        const item = items[i] as JourneyParts['items'][number]
        const data = view.nodes[i] as WaitingView['nodes'][number]
        item.node.className = 'journey-node journey-' + data.status
        // The label stays in the document for screen readers; only the active one is drawn.
        item.label.className = data.status === 'active' ? 'journey-label' : 'sr-only'
        setText(item.prefix, data.srPrefix)
        if (item.text.nodeValue !== data.label) item.text.nodeValue = data.label
      }
      const percent = (view.activeIndex * 100) / (items.length - 1)
      fill.style.width = round(percent) + '%'
    }
  }
}

// ---------------------------------------------------------------------------------------------------------------

function setText(node: HTMLElement, text: string): void {
  if (node.textContent !== text) node.textContent = text
}

export interface WaitingProps {
  view: WaitingView
  documentTitle: string | undefined
  instructionsExcerpt: string | undefined
  stage: StageName
  motion: Motion
  askingCancel: boolean
  cancelling: boolean
  onAskCancel(): void
  onKeepWaiting(): void
  onConfirmCancel(): void
}

export interface WaitingScreen {
  node: HTMLElement
  /** Patches the screen to this moment; nothing is rebuilt unless what it shows changed shape. */
  update(props: WaitingProps): void
  /** Re-measures the stage after the pane was resized. */
  fit(): void
}

export function createWaitingScreen(): WaitingScreen {
  let props: WaitingProps | undefined
  const root = el('section', 'wait')
  root.setAttribute('aria-labelledby', 'wait-title')

  const header = el('div', 'wait-header')
  const title = el('h2', 'wait-title', 'Analizando tu texto')
  title.id = 'wait-title'
  const doc = el('p', 'wait-doc')
  header.appendChild(title)
  header.appendChild(doc)
  root.appendChild(header)

  const live = el('div', 'sr-only')
  live.setAttribute('role', 'status')
  live.setAttribute('aria-live', 'polite')
  root.appendChild(live)

  const stage = createStage()
  root.appendChild(stage.node)
  const journey = createJourney()
  root.appendChild(journey.node)

  const now = el('div', 'wait-now')
  const headline = el('span', 'wait-headline')
  const detail = el('span', 'wait-detail')
  now.appendChild(headline)
  now.appendChild(detail)
  root.appendChild(now)

  // The optional blocks stay out of the document until they are due, in this order.
  const sections = el('div', 'pills')
  const sectionPills: { node: HTMLElement; prefix: HTMLElement; text: Text }[] = []
  for (let i = 0; i < 3; i++) {
    const node = el('span', 'pill-section pill-section-pending')
    node.appendChild(el('span', 'pill-dot'))
    const prefix = el('span', 'sr-only')
    const text = document.createTextNode('')
    node.appendChild(prefix)
    node.appendChild(text)
    sections.appendChild(node)
    sectionPills.push({ node: node, prefix: prefix, text: text })
  }
  const categories = el('div', 'cat-pills')
  categories.setAttribute('aria-hidden', 'true')
  const categoryPills: HTMLElement[] = []
  const marking = el('div', 'mark-block')
  let cardNode: HTMLElement | undefined
  let cardId = ''
  const tally = el('p', 'mark-tally')
  marking.appendChild(tally)
  const excerpt = el('figure', 'excerpt')
  excerpt.appendChild(el('figcaption', 'excerpt-title', 'Tus instrucciones de corrección'))
  const quote = el('blockquote', 'excerpt-quote')
  excerpt.appendChild(quote)
  const spacer = el('div', 'wait-spacer')
  const actions = el('div', 'cancel-row')
  const optional = [sections, categories, marking, excerpt]
  root.appendChild(spacer)
  root.appendChild(actions)

  function present(node: HTMLElement, wanted: boolean): void {
    const index = optional.indexOf(node)
    if (!wanted) {
      if (node.parentNode) node.parentNode.removeChild(node)
      return
    }
    if (node.parentNode) return
    let before: Node = spacer
    for (let j = index + 1; j < optional.length; j++) {
      const next = optional[j] as HTMLElement
      if (next.parentNode === root) {
        before = next
        break
      }
    }
    root.insertBefore(node, before)
  }

  let actionsKey = ''
  function drawActions(p: WaitingProps): void {
    const isMarking = p.stage === 'marking'
    const key = (p.askingCancel ? 'confirm' : 'ask') + (p.cancelling ? '-busy' : '') + (isMarking ? '-marking' : '')
    if (key === actionsKey) return
    actionsKey = key
    while (actions.firstChild) actions.removeChild(actions.firstChild)
    if (p.askingCancel) {
      actions.appendChild(button({ label: 'Seguir esperando', className: 'btn-primary btn-block btn-large', disabled: p.cancelling, onClick: function () { (props as WaitingProps).onKeepWaiting() } }))
      actions.appendChild(button({ label: 'Sí, cancelar', className: 'btn-block btn-large', disabled: p.cancelling, onClick: function () { (props as WaitingProps).onConfirmCancel() } }))
      actions.appendChild(el('p', 'cancel-hint', isMarking ? 'Se conservan los cambios ya marcados.' : 'Se pierde lo que ya llevamos corregido.'))
    } else {
      actions.appendChild(button({ label: 'Cancelar', className: 'btn-block btn-large', onClick: function () { (props as WaitingProps).onAskCancel() } }))
      if (isMarking) actions.appendChild(el('p', 'cancel-hint', 'Si cancelas ahora, se conservan los cambios ya marcados.'))
    }
  }

  function drawCard(view: WaitingView): void {
    const card = view.card
    if (!card) {
      if (cardNode && cardNode.parentNode) cardNode.parentNode.removeChild(cardNode)
      cardNode = undefined
      cardId = ''
      return
    }
    if (card.id !== cardId || !cardNode) {
      // Each suggestion is a new card, so its entrance plays again.
      if (cardNode && cardNode.parentNode) cardNode.parentNode.removeChild(cardNode)
      cardId = card.id
      cardNode = el('div', 'mark-card')
      const head = el('div', 'mark-head')
      head.appendChild(el('span', 'mark-category', card.category))
      head.appendChild(el('span', 'mark-kind', card.kind))
      const spin = el('span', 'mark-spinner')
      spin.setAttribute('aria-hidden', 'true')
      spin.appendChild(el('span', 'spinner'))
      head.appendChild(spin)
      cardNode.appendChild(head)
      const text = el('p', 'mark-text')
      if (card.isComment) {
        text.appendChild(el('mark', 'mark-highlighted', card.anchor))
      } else {
        text.appendChild(el('del', 'mark-deleted', card.anchor))
        if (card.suggestedText !== '') {
          text.appendChild(document.createTextNode(' '))
          text.appendChild(el('ins', 'mark-inserted', card.suggestedText))
        }
      }
      cardNode.appendChild(text)
      cardNode.appendChild(el('p', 'mark-why', card.justification))
      marking.insertBefore(cardNode, tally)
    }
  }

  return {
    node: root,
    fit: function () {
      stage.fit()
    },
    update: function (next) {
      props = next
      const view = next.view
      setText(doc, next.documentTitle || '')
      if (next.documentTitle) doc.setAttribute('title', next.documentTitle)
      doc.style.display = next.documentTitle ? '' : 'none'

      let activeSection = ''
      if (view.sections) for (let i = 0; i < view.sections.length; i++) if ((view.sections[i] as { status: string }).status === 'active') activeSection = (view.sections[i] as { label: string }).label
      setText(live, view.headline + (activeSection ? '. ' + activeSection : ''))

      stage.update({
        motion: next.motion,
        marking: next.stage === 'marking',
        locating: next.stage === 'locating',
        headline: view.headline,
        marked: view.marked,
        total: view.total,
        toast: view.toast,
        profileNote: view.profileNote
      })
      journey.update(view)
      setText(headline, view.headline)
      setText(detail, view.detail)

      present(sections, !!view.sections)
      if (view.sections) {
        for (let i = 0; i < sectionPills.length; i++) {
          const pill = view.sections[i] as NonNullable<WaitingView['sections']>[number]
          const parts = sectionPills[i] as (typeof sectionPills)[number]
          parts.node.className = 'pill-section pill-section-' + pill.status
          setText(parts.prefix, pill.srPrefix)
          if (parts.text.nodeValue !== pill.label) parts.text.nodeValue = pill.label
        }
      }

      present(categories, !!view.categories)
      if (view.categories) {
        for (let i = 0; i < view.categories.length; i++) {
          const pill = view.categories[i] as NonNullable<WaitingView['categories']>[number]
          if (!categoryPills[i]) {
            categoryPills[i] = el('span', 'cat-pill')
            categories.appendChild(categoryPills[i] as HTMLElement)
          }
          const node = categoryPills[i] as HTMLElement
          node.className = 'cat-pill cat-pill-' + pill.tone
          setText(node, pill.label)
        }
      }

      present(marking, !!view.card)
      drawCard(view)
      if (view.tally) setText(tally, view.tally)

      const showExcerpt = !!next.instructionsExcerpt && view.nodes[2] !== undefined && (view.nodes[2] as { status: string }).status === 'active'
      present(excerpt, showExcerpt)
      if (showExcerpt) setText(quote, '«' + next.instructionsExcerpt + '»')

      drawActions(next)
    }
  }
}

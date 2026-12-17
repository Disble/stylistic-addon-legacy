import { el, setClass, svgEl } from './kit/dom'
import {
  ART_TOP,
  FEATHER_PATH,
  INK_LINES,
  MARK_COLUMNS,
  MARK_ROWS,
  MARKING_SCALE,
  MAX_MARKS,
  QUILL_REST,
  STAGE_HEIGHT,
  STAGE_WIDTH,
  STAR_PATH
} from './waitingStage.constants'
import { px, removeNode } from './waitingDom.helpers'
import type { StageParts, StageProps } from './waitingStage.types'

/** An absolutely placed html box, in stage units. */
function placed(className: string, x: number, y: number, width?: number, height?: number): HTMLElement {
  const node = el('div', className)
  node.style.left = px(x)
  node.style.top = px(y)
  if (width !== undefined) node.style.width = px(width)
  if (height !== undefined) node.style.height = px(height)
  return node
}

/** The four-point star in `fill`, as a small svg. */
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

/** The feather as a small svg. */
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

/** The quill: the swaying feather and the star at its nib. */
function buildQuill(): HTMLElement {
  const quill = placed('quill', 0, 0)
  const sway = el('div', 'quill-sway')
  const feather = placed('quill-feather', -12, -96, 96, 108)
  feather.appendChild(quillSvg())
  sway.appendChild(feather)
  const nib = placed('quill-star', -9, -9, 18, 18)
  nib.appendChild(starSvg('#D9984F', 18))
  sway.appendChild(nib)
  quill.appendChild(sway)
  return quill
}

/** Builds the stage's elements, with nothing drawn on the page yet. */
export function buildStage(): StageParts {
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
  const band = placed('stage-band', 120, 75, 86, 14)
  layer.appendChild(band)
  layer.appendChild(placed('stage-sweep', 114, 46, 102, 3))
  const corner = placed('stage-star', 229, 65, 18, 18)
  corner.appendChild(starSvg('#0F6CBD', 18))
  layer.appendChild(corner)
  const badge = placed('stage-badge', 196, 160, 28, 24)
  layer.appendChild(badge)
  const quill = buildQuill()
  layer.appendChild(quill)
  root.appendChild(scaler)
  return { root: root, scaler: scaler, layer: layer, band: band, quill: quill, badge: badge, marks: [], toastKey: -1, scale: 1, fitted: false }
}

/** Scales the stage to the width it has now. */
export function fitStage(parts: StageParts): void {
  const measured = parts.root.offsetWidth
  const width = measured || STAGE_WIDTH
  const factor = (width / STAGE_WIDTH) * parts.scale
  parts.scaler.style.transform = 'translate(' + px((width - STAGE_WIDTH * factor) / 2) + ',0) scale(' + Math.round(factor * 10000) / 10000 + ')'
  if (!parts.fitted && measured > 0) {
    // The first placement in the document is not an animation: take the transitions away, then give them back.
    parts.fitted = true
    parts.root.style.transition = 'none'
    parts.scaler.style.transition = 'none'
    void parts.root.offsetWidth
    parts.root.style.transition = ''
    parts.scaler.style.transition = ''
  }
}

/** The page lines: the pending ones while Word marks or the hub's answer is placed; amber until marked. */
function syncMarks(parts: StageParts, props: StageProps): number {
  const shown = props.marking ? Math.min(props.total, MAX_MARKS) : props.locating ? MAX_MARKS : 0
  while (parts.marks.length < shown) {
    const index = parts.marks.length
    const mark = placed('stage-mark', 128 + (index % MARK_COLUMNS) * 13, MARK_ROWS[Math.floor(index / MARK_COLUMNS)] as number, 9, 4)
    parts.marks.push(mark)
    parts.layer.insertBefore(mark, parts.band)
  }
  for (let i = 0; i < parts.marks.length; i++) {
    const mark = parts.marks[i] as HTMLElement
    mark.style.display = i < shown ? '' : 'none'
    setClass(mark, 'stage-mark-done', props.marking && i < props.marked)
  }
  return shown
}

/** The quill sits on the line being marked, or at rest. */
function placeQuill(parts: StageParts, props: StageProps, shown: number): void {
  let qx = QUILL_REST.x
  let qy = QUILL_REST.y
  if (props.marking && shown > 0) {
    const line = Math.min(props.marked, shown - 1)
    qx = 128 + (line % MARK_COLUMNS) * 13 + 4.5
    qy = (MARK_ROWS[Math.floor(line / MARK_COLUMNS)] as number) + 2
  }
  parts.quill.style.transform = 'translate(' + px(qx) + ',' + px(qy) + ')'
}

/** The count badge on the page while Word marks. */
function syncBadge(parts: StageParts, props: StageProps): void {
  const wide = props.marked + '/' + props.total
  parts.badge.style.display = props.marking ? 'block' : 'none'
  if (!props.marking) return
  const long = wide.length > 2
  parts.badge.style.left = px(long ? 182 : 196)
  parts.badge.style.width = px(long ? 46 : 28)
  if (parts.badge.textContent !== wide) parts.badge.textContent = wide
}

/** The toast over the page; a new one is a new element, so its entrance plays again. */
function syncToast(parts: StageParts, props: StageProps): void {
  if (!props.toast) {
    removeNode(parts.toastNode)
    parts.toastNode = undefined
    parts.toastKey = -1
    return
  }
  if (props.toast.key === parts.toastKey) return
  removeNode(parts.toastNode)
  parts.toastKey = props.toast.key
  const anchor = el('div', 'stage-toast-anchor')
  anchor.setAttribute('aria-hidden', 'true')
  const chip = el('div', 'stage-toast')
  chip.appendChild(el('span', 'stage-toast-dot'))
  chip.appendChild(document.createTextNode(props.toast.text))
  anchor.appendChild(chip)
  parts.root.appendChild(anchor)
  parts.toastNode = anchor
}

/** The note about the style profile that appears once the answer is being placed. */
function syncProfile(parts: StageParts, props: StageProps): void {
  if (!props.profileNote) {
    removeNode(parts.profileNode)
    parts.profileNode = undefined
    return
  }
  if (parts.profileNode) return
  const note = el('div', 'stage-profile')
  note.appendChild(el('span', 'stage-profile-dot'))
  note.appendChild(document.createTextNode(props.profileNote))
  parts.root.appendChild(note)
  parts.profileNode = note
}

/** Patches the stage to this moment. */
export function updateStage(parts: StageParts, props: StageProps): void {
  parts.root.className = 'stage stage-' + props.motion
  parts.root.setAttribute('aria-label', props.headline)
  parts.scale = props.marking ? MARKING_SCALE : 1
  parts.root.style.height = px(STAGE_HEIGHT * parts.scale)
  fitStage(parts)
  placeQuill(parts, props, syncMarks(parts, props))
  syncBadge(parts, props)
  syncToast(parts, props)
  syncProfile(parts, props)
}

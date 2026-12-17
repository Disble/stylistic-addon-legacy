import type { WaitingView } from '../domain/waiting.types'
import { el } from './kit/dom'
import { createButton } from './kit/button'
import { createSpinner } from './kit/spinner'
import type { ScreenParts, WaitingProps } from './waiting.types'
import { createJourney } from './waitingJourney'
import { createStage } from './waitingStage'
import { removeNode, setText } from './waitingDom.helpers'

/** The three section pills, each with a dot and a prefix for screen readers. */
function buildSectionPills(container: HTMLElement): ScreenParts['sectionPills'] {
  const pills: ScreenParts['sectionPills'] = []
  for (let i = 0; i < 3; i++) {
    const node = el('span', 'pill-section pill-section-pending')
    node.appendChild(el('span', 'pill-dot'))
    const prefix = el('span', 'sr-only')
    const text = document.createTextNode('')
    node.appendChild(prefix)
    node.appendChild(text)
    container.appendChild(node)
    pills.push({ node: node, prefix: prefix, text: text })
  }
  return pills
}

/** The quoted instructions block. */
function buildExcerpt(): { excerpt: HTMLElement; quote: HTMLElement } {
  const excerpt = el('figure', 'excerpt')
  excerpt.appendChild(el('figcaption', 'excerpt-title', 'Tus instrucciones de corrección'))
  const quote = el('blockquote', 'excerpt-quote')
  excerpt.appendChild(quote)
  return { excerpt: excerpt, quote: quote }
}

/** The title and the document's name, at the top of the screen. */
function buildHeader(): { header: HTMLElement; doc: HTMLElement } {
  const header = el('div', 'wait-header')
  const title = el('h2', 'wait-title', 'Analizando tu texto')
  title.id = 'wait-title'
  const doc = el('p', 'wait-doc')
  header.appendChild(title)
  header.appendChild(doc)
  return { header: header, doc: doc }
}

/** Builds the screen's elements; the optional blocks stay out of the document until they are due. */
export function buildScreen(): ScreenParts {
  const root = el('section', 'wait')
  root.setAttribute('aria-labelledby', 'wait-title')
  const head = buildHeader()
  root.appendChild(head.header)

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

  const sections = el('div', 'pills')
  const sectionPills = buildSectionPills(sections)
  const categories = el('div', 'cat-pills')
  categories.setAttribute('aria-hidden', 'true')
  const marking = el('div', 'mark-block')
  const tally = el('p', 'mark-tally')
  marking.appendChild(tally)
  const quoted = buildExcerpt()
  const spacer = el('div', 'wait-spacer')
  const actions = el('div', 'cancel-row')
  root.appendChild(spacer)
  root.appendChild(actions)
  return {
    root: root,
    doc: head.doc,
    live: live,
    stage: stage,
    journey: journey,
    headline: headline,
    detail: detail,
    sections: sections,
    sectionPills: sectionPills,
    categories: categories,
    categoryPills: [],
    marking: marking,
    tally: tally,
    cardId: '',
    excerpt: quoted.excerpt,
    quote: quoted.quote,
    spacer: spacer,
    actions: actions,
    optional: [sections, categories, marking, quoted.excerpt],
    actionsKey: ''
  }
}

/** Puts an optional block in the document, before the next one that is there, or takes it out. */
function present(parts: ScreenParts, node: HTMLElement, wanted: boolean): void {
  if (!wanted) {
    removeNode(node)
    return
  }
  if (node.parentNode) return
  let before: Node = parts.spacer
  for (let j = parts.optional.indexOf(node) + 1; j < parts.optional.length; j++) {
    const next = parts.optional[j] as HTMLElement
    if (next.parentNode === parts.root) {
      before = next
      break
    }
  }
  parts.root.insertBefore(node, before)
}

/** The cancel buttons and their hint, rebuilt only when the situation they depend on changes. */
function drawActions(parts: ScreenParts, p: WaitingProps): void {
  const isMarking = p.stage === 'marking'
  const key = (p.askingCancel ? 'confirm' : 'ask') + (p.cancelling ? '-busy' : '') + (isMarking ? '-marking' : '')
  if (key === parts.actionsKey) return
  parts.actionsKey = key
  const actions = parts.actions
  while (actions.firstChild) actions.removeChild(actions.firstChild)
  const latest = function (): WaitingProps {
    return parts.props as WaitingProps
  }
  if (p.askingCancel) {
    actions.appendChild(createButton({ label: 'Seguir esperando', variant: 'primary', block: true, size: 'large', disabled: p.cancelling, onClick: function () { latest().onKeepWaiting() } }))
    actions.appendChild(createButton({ label: 'Sí, cancelar', block: true, size: 'large', disabled: p.cancelling, onClick: function () { latest().onConfirmCancel() } }))
    actions.appendChild(el('p', 'cancel-hint', isMarking ? 'Se conservan los cambios ya marcados.' : 'Se pierde lo que ya llevamos corregido.'))
    return
  }
  actions.appendChild(createButton({ label: 'Cancelar', block: true, size: 'large', onClick: function () { latest().onAskCancel() } }))
  if (isMarking) actions.appendChild(el('p', 'cancel-hint', 'Si cancelas ahora, se conservan los cambios ya marcados.'))
}

/** The card of the suggestion being marked: its category, what is done to it and why. */
function buildCard(card: NonNullable<WaitingView['card']>): HTMLElement {
  const node = el('div', 'mark-card')
  const head = el('div', 'mark-head')
  head.appendChild(el('span', 'mark-category', card.category))
  head.appendChild(el('span', 'mark-kind', card.kind))
  const spin = el('span', 'mark-spinner')
  spin.setAttribute('aria-hidden', 'true')
  spin.appendChild(createSpinner())
  head.appendChild(spin)
  node.appendChild(head)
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
  node.appendChild(text)
  node.appendChild(el('p', 'mark-why', card.justification))
  return node
}

/** Shows the card being marked; each suggestion is a new card, so its entrance plays again. */
function drawCard(parts: ScreenParts, view: WaitingView): void {
  const card = view.card
  if (!card) {
    removeNode(parts.cardNode)
    parts.cardNode = undefined
    parts.cardId = ''
    return
  }
  if (card.id === parts.cardId && parts.cardNode) return
  removeNode(parts.cardNode)
  parts.cardId = card.id
  parts.cardNode = buildCard(card)
  parts.marking.insertBefore(parts.cardNode, parts.tally)
}

/** The document's name under the title. */
function syncDocument(parts: ScreenParts, title: string | undefined): void {
  setText(parts.doc, title || '')
  if (title) parts.doc.setAttribute('title', title)
  parts.doc.style.display = title ? '' : 'none'
}

/** What the screen reader announces: the headline and the active section. */
function liveText(view: WaitingView): string {
  let active = ''
  if (view.sections) for (let i = 0; i < view.sections.length; i++) if ((view.sections[i] as { status: string }).status === 'active') active = (view.sections[i] as { label: string }).label
  return view.headline + (active ? '. ' + active : '')
}

/** The three section pills, while a pass other than the static check runs. */
function syncSections(parts: ScreenParts, view: WaitingView): void {
  present(parts, parts.sections, !!view.sections)
  if (!view.sections) return
  for (let i = 0; i < parts.sectionPills.length; i++) {
    const pill = view.sections[i] as NonNullable<WaitingView['sections']>[number]
    const pills = parts.sectionPills[i] as ScreenParts['sectionPills'][number]
    pills.node.className = 'pill-section pill-section-' + pill.status
    setText(pills.prefix, pill.srPrefix)
    if (pills.text.nodeValue !== pill.label) pills.text.nodeValue = pill.label
  }
}

/** The category pills, while the correction reads or writes. */
function syncCategories(parts: ScreenParts, view: WaitingView): void {
  present(parts, parts.categories, !!view.categories)
  if (!view.categories) return
  for (let i = 0; i < view.categories.length; i++) {
    const pill = view.categories[i] as NonNullable<WaitingView['categories']>[number]
    if (!parts.categoryPills[i]) {
      parts.categoryPills[i] = el('span', 'cat-pill')
      parts.categories.appendChild(parts.categoryPills[i] as HTMLElement)
    }
    const node = parts.categoryPills[i] as HTMLElement
    node.className = 'cat-pill cat-pill-' + pill.tone
    setText(node, pill.label)
  }
}

/** The quoted instructions, while the instructions step is the active one. */
function syncExcerpt(parts: ScreenParts, next: WaitingProps): void {
  const instructions = next.view.nodes[2]
  const showExcerpt = !!next.instructionsExcerpt && instructions !== undefined && instructions.status === 'active'
  present(parts, parts.excerpt, showExcerpt)
  if (showExcerpt) setText(parts.quote, '«' + next.instructionsExcerpt + '»')
}

/** Patches the screen to what `next` says, touching only what changed. */
export function updateScreen(parts: ScreenParts, next: WaitingProps): void {
  parts.props = next
  const view = next.view
  syncDocument(parts, next.documentTitle)
  setText(parts.live, liveText(view))
  parts.stage.update({
    motion: next.motion,
    marking: next.stage === 'marking',
    locating: next.stage === 'locating',
    headline: view.headline,
    marked: view.marked,
    total: view.total,
    toast: view.toast,
    profileNote: view.profileNote
  })
  parts.journey.update(view)
  setText(parts.headline, view.headline)
  setText(parts.detail, view.detail)
  syncSections(parts, view)
  syncCategories(parts, view)
  present(parts, parts.marking, !!view.card)
  drawCard(parts, view)
  if (view.tally) setText(parts.tally, view.tally)
  syncExcerpt(parts, next)
  drawActions(parts, next)
}

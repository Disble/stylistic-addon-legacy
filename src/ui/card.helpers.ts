import type { Item } from '../domain/item.types'
import { el } from './kit/dom'
import { createButton } from './kit/button'
import { createIcon } from './kit/icon'
import { createSpinner } from './kit/spinner'
import { createTextArea } from './kit/textarea'
import { categoryKey } from '../domain/waiting.helpers'
import { failureHeadline, failureDetail } from '../domain/failure'
import { canResolve } from '../flow'
import { SEVERITY_LABEL } from './card.constants'
import type { CardHandlers, CardView } from './card.types'

/** Whether `text` begins with `prefix`. */
function startsWith(text: string, prefix: string): boolean {
  return text.slice(0, prefix.length) === prefix
}

/** How a card looks, from its status. */
export function visualState(item: Item): string {
  if (item.status === 'failed') return item.reason === 'not-found' ? 'not-found' : 'failed'
  if (item.status === 'accepted') return 'accepted'
  if (item.status === 'rejected') return 'rejected'
  return 'pending'
}

/** The icon of a card that has been resolved or failed. */
function statusIcon(item: Item): HTMLElement | undefined {
  const state = visualState(item)
  const table: { [state: string]: { name: 'checkCircle' | 'dismissCircle' | 'errorCircle' | 'searchInfo'; label: string } } = {
    accepted: { name: 'checkCircle', label: 'Sugerencia aceptada' },
    rejected: { name: 'dismissCircle', label: 'Sugerencia rechazada' },
    failed: { name: 'errorCircle', label: 'Sugerencia fallida' },
    'not-found': { name: 'searchInfo', label: 'Sugerencia no encontrada en el documento' }
  }
  const entry = table[state]
  if (!entry) return undefined
  const holder = el('span', 'card-status card-status-' + state)
  holder.setAttribute('role', 'img')
  holder.setAttribute('aria-label', entry.label)
  holder.setAttribute('title', entry.label)
  holder.appendChild(createIcon({ name: entry.name, size: 20 }))
  return holder
}

/** The pills at the top of a card: category, severity (not for a failed one), comment mark and status icon. */
export function renderBadges(item: Item): HTMLElement {
  const suggestion = item.suggestion
  const badges = el('div', 'badges')
  badges.appendChild(el('span', 'pill pill-' + categoryAccent(suggestion.category), suggestion.category))
  if (item.status !== 'failed') {
    const label = SEVERITY_LABEL[suggestion.severity] || suggestion.severity
    const severity = el('span', 'severity severity-' + suggestion.severity)
    severity.setAttribute('aria-label', 'Severidad ' + label)
    severity.appendChild(el('span', 'severity-dot'))
    severity.appendChild(document.createTextNode(label))
    badges.appendChild(severity)
  }
  if (suggestion.type === 'comment-only') {
    const badge = el('span', 'badge-comment')
    badge.appendChild(createIcon({ name: 'comment', size: 14 }))
    badge.appendChild(document.createTextNode('comentario'))
    badges.appendChild(badge)
  }
  const status = statusIcon(item)
  if (status) badges.appendChild(status)
  return badges
}

/** The click area of a card: a plain element that acts as a button, also from the keyboard (Enter and Space). */
function cardArea(onActivate: () => void): HTMLElement {
  const area = el('div', 'card-area')
  area.setAttribute('role', 'button')
  area.setAttribute('tabindex', '0')
  area.setAttribute('aria-label', 'Ir a la sugerencia en el documento')
  area.addEventListener('click', function (event) {
    event.stopPropagation()
    onActivate()
  })
  area.addEventListener('keydown', function (event) {
    if (event.target !== area || (event.keyCode !== 13 && event.keyCode !== 32)) return
    event.preventDefault()
    onActivate()
  })
  return area
}

/** What a card says: why it failed, or the suggested change with a button that goes to it in the document. */
export function appendContent(node: HTMLElement, item: Item, handlers: CardHandlers): void {
  const suggestion = item.suggestion
  if (item.status === 'failed') {
    node.appendChild(el('div', 'failure-label', failureHeadline(suggestion, item.reason)))
    node.appendChild(el('div', 'card-justification', suggestion.justification))
    const detail = failureDetail(item.reason, item.message)
    if (detail) node.appendChild(el('div', 'failure-detail', detail))
    return
  }
  const area = cardArea(function () { handlers.onNavigate(suggestion.id) })
  if (suggestion.type !== 'comment-only') {
    const diff = el('div', 'card-diff')
    diff.appendChild(el('div', 'diff-original', suggestion.anchor))
    diff.appendChild(el('div', 'diff-suggested', suggestion.suggestedText || ''))
    area.appendChild(diff)
  }
  area.appendChild(el('div', 'card-justification', suggestion.justification))
  node.appendChild(area)
}

/** The notes under a card: why navigating failed, and how the last resolution ended. */
export function appendNotes(node: HTMLElement, view: CardView): void {
  if (view.navigationNote) node.appendChild(el('div', 'card-note', view.navigationNote))
  const note = view.resolutionNote || (view.item.status === 'closed' ? view.item.message : undefined)
  if (note) node.appendChild(el('div', 'card-note', note))
}

/** The footer of a card whose suggestion did not reach the document: it can only be discarded. */
function discardFooter(id: string, handlers: CardHandlers): HTMLElement {
  const footer = el('div', 'card-footer')
  const actions = el('div', 'card-actions')
  actions.appendChild(
    createButton({ label: 'Descartar', ariaLabel: 'Descartar sugerencia no aplicada', variant: 'subtle', icon: createIcon({ name: 'delete', size: 20 }), onClick: function () { handlers.onDiscard(id) } })
  )
  footer.appendChild(actions)
  return footer
}

/** The optional feedback the author can leave with a resolution. */
function feedbackBox(id: string, comment: string, handlers: CardHandlers): HTMLTextAreaElement {
  return createTextArea({
    ariaLabel: 'Comentario de feedback',
    placeholder: 'Comentario opcional...',
    rows: 3,
    value: comment,
    compact: true,
    onInput: function (value) { handlers.onFeedbackInput(id, value) }
  })
}

/** The footer of a marked card: accept, reject and the feedback toggle with its box. */
function resolveFooter(view: CardView, handlers: CardHandlers): HTMLElement {
  const id = view.item.suggestion.id
  const commentOnly = view.item.suggestion.type === 'comment-only'
  const footer = el('div', 'card-footer')
  const actions = el('div', 'card-actions')
  actions.appendChild(
    createButton({
      label: commentOnly ? 'Entendido' : 'Aceptar',
      ariaLabel: commentOnly ? 'Marcar comentario como entendido' : 'Aceptar sugerencia',
      variant: 'primary',
      icon: createIcon({ name: 'check', size: 20 }),
      onClick: function () { handlers.onResolve(id, 'accept') }
    })
  )
  actions.appendChild(
    createButton({
      label: commentOnly ? 'Ignorar' : 'Rechazar',
      ariaLabel: commentOnly ? 'Ignorar comentario' : 'Rechazar sugerencia',
      icon: createIcon({ name: 'dismiss', size: 20 }),
      onClick: function () { handlers.onResolve(id, 'reject') }
    })
  )
  const toggle = createButton({
    ariaLabel: view.feedbackOpen ? 'Cerrar feedback' : 'Dejar feedback',
    variant: 'subtle',
    iconOnly: true,
    icon: createIcon({ name: 'comment', size: 20 }),
    onClick: function () { handlers.onToggleFeedback(id) }
  })
  toggle.setAttribute('aria-expanded', view.feedbackOpen ? 'true' : 'false')
  actions.appendChild(toggle)
  footer.appendChild(actions)
  if (view.feedbackOpen) footer.appendChild(feedbackBox(id, view.feedbackComment, handlers))
  return footer
}

/** The line shown while Word has not confirmed the resolution. */
function confirmingNote(): HTMLElement {
  const confirming = el('div', 'card-confirming')
  confirming.appendChild(createSpinner({ size: 'small' }))
  confirming.appendChild(document.createTextNode('Confirmando en Word…'))
  return confirming
}

/** The footer a card has in its state, if any. */
export function footerOf(view: CardView, handlers: CardHandlers): HTMLElement | undefined {
  if (view.resolving) return confirmingNote()
  if (view.item.status === 'failed') return discardFooter(view.item.suggestion.id, handlers)
  if (canResolve(view.state, view.item)) return resolveFooter(view, handlers)
  return undefined
}
/** The accent of the category pill, from the prefix of its name; anything else is neutral. */
function categoryAccent(category: string): string {
  const key = categoryKey(category)
  if (startsWith(key, 'gramatic') || startsWith(key, 'grammar')) return 'grammar'
  if (startsWith(key, 'ortograf') || startsWith(key, 'spelling')) return 'spelling'
  if (startsWith(key, 'puntuac') || startsWith(key, 'punctuation')) return 'punctuation'
  if (startsWith(key, 'estilo') || startsWith(key, 'style')) return 'style'
  return 'neutral'
}

// One suggestion card, as the main add-in's ResultSuggestionCard draws it.
import { canResolve } from '../flow'
import type { FlowState, Item } from '../flow'
import { failureDetail, failureHeadline } from '../domain/failure'
import { categoryKey } from '../domain/waiting'
import { button, el, spinner } from './dom'
import { icon } from './icons'

export interface CardView {
  state: FlowState
  item: Item
  /** Word has not confirmed the resolution yet. */
  resolving: boolean
  navigationNote?: string
  resolutionNote?: string
  feedbackOpen: boolean
  feedbackComment: string
}

export interface CardHandlers {
  onNavigate(id: string): void
  onResolve(id: string, action: 'accept' | 'reject'): void
  onToggleFeedback(id: string): void
  onFeedbackInput(id: string, text: string): void
  onDiscard(id: string): void
}

const SEVERITY_LABEL: { [severity: string]: string } = { high: 'alta', medium: 'media', low: 'baja' }

function startsWith(text: string, prefix: string): boolean {
  return text.slice(0, prefix.length) === prefix
}

/** The accent of the category pill, from the prefix of its name; anything else is neutral. */
export function categoryAccent(category: string): string {
  const key = categoryKey(category)
  if (startsWith(key, 'gramatic') || startsWith(key, 'grammar')) return 'grammar'
  if (startsWith(key, 'ortograf') || startsWith(key, 'spelling')) return 'spelling'
  if (startsWith(key, 'puntuac') || startsWith(key, 'punctuation')) return 'punctuation'
  if (startsWith(key, 'estilo') || startsWith(key, 'style')) return 'style'
  return 'neutral'
}

function visualState(item: Item): string {
  if (item.status === 'failed') return item.reason === 'not-found' ? 'not-found' : 'failed'
  if (item.status === 'accepted') return 'accepted'
  if (item.status === 'rejected') return 'rejected'
  return 'pending'
}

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
  holder.appendChild(icon(entry.name, 20))
  return holder
}

export function renderCard(view: CardView, handlers: CardHandlers): HTMLElement {
  const item = view.item
  const suggestion = item.suggestion
  const id = suggestion.id
  const commentOnly = suggestion.type === 'comment-only'
  const failed = item.status === 'failed'
  const node = el('li', 'card card-' + visualState(item))
  node.setAttribute('data-suggestion-id', id)
  node.appendChild(el('span', 'card-stripe'))

  const badges = el('div', 'badges')
  badges.appendChild(el('span', 'pill pill-' + categoryAccent(suggestion.category), suggestion.category))
  if (!failed) {
    const label = SEVERITY_LABEL[suggestion.severity] || suggestion.severity
    const severity = el('span', 'severity severity-' + suggestion.severity)
    severity.setAttribute('aria-label', 'Severidad ' + label)
    severity.appendChild(el('span', 'severity-dot'))
    severity.appendChild(document.createTextNode(label))
    badges.appendChild(severity)
  }
  if (commentOnly) {
    const badge = el('span', 'badge-comment')
    badge.appendChild(icon('comment', 14))
    badge.appendChild(document.createTextNode('comentario'))
    badges.appendChild(badge)
  }
  const status = statusIcon(item)
  if (status) badges.appendChild(status)
  node.appendChild(badges)

  if (failed) {
    node.appendChild(el('div', 'failure-label', failureHeadline(suggestion, item.reason)))
    node.appendChild(el('div', 'card-justification', suggestion.justification))
    const detail = failureDetail(item.reason, item.message)
    if (detail) node.appendChild(el('div', 'failure-detail', detail))
  } else {
    const area = button({ onClick: function () { handlers.onNavigate(id) } })
    area.className = 'card-area'
    area.setAttribute('aria-label', 'Ir a la sugerencia en el documento')
    if (!commentOnly) {
      const diff = el('div', 'card-diff')
      diff.appendChild(el('div', 'diff-original', suggestion.anchor))
      diff.appendChild(el('div', 'diff-suggested', suggestion.suggestedText || ''))
      area.appendChild(diff)
    }
    area.appendChild(el('div', 'card-justification', suggestion.justification))
    node.appendChild(area)
  }

  if (view.navigationNote) node.appendChild(el('div', 'card-note', view.navigationNote))
  const note = view.resolutionNote || (item.status === 'closed' ? item.message : undefined)
  if (note) node.appendChild(el('div', 'card-note', note))

  if (view.resolving) {
    const confirming = el('div', 'card-confirming')
    confirming.appendChild(spinner(true))
    confirming.appendChild(document.createTextNode('Confirmando en Word…'))
    node.appendChild(confirming)
  } else if (failed) {
    const footer = el('div', 'card-footer')
    const actions = el('div', 'card-actions')
    actions.appendChild(
      button({ label: 'Descartar', ariaLabel: 'Descartar sugerencia no aplicada', className: 'btn-subtle', icon: icon('delete', 20), onClick: function () { handlers.onDiscard(id) } })
    )
    footer.appendChild(actions)
    node.appendChild(footer)
  } else if (canResolve(view.state, item)) {
    const footer = el('div', 'card-footer')
    const actions = el('div', 'card-actions')
    actions.appendChild(
      button({
        label: commentOnly ? 'Entendido' : 'Aceptar',
        ariaLabel: commentOnly ? 'Marcar comentario como entendido' : 'Aceptar sugerencia',
        className: 'btn-primary',
        icon: icon('check', 20),
        onClick: function () { handlers.onResolve(id, 'accept') }
      })
    )
    actions.appendChild(
      button({
        label: commentOnly ? 'Ignorar' : 'Rechazar',
        ariaLabel: commentOnly ? 'Ignorar comentario' : 'Rechazar sugerencia',
        icon: icon('dismiss', 20),
        onClick: function () { handlers.onResolve(id, 'reject') }
      })
    )
    const toggle = button({
      ariaLabel: view.feedbackOpen ? 'Cerrar feedback' : 'Dejar feedback',
      className: 'btn-subtle btn-icon',
      icon: icon('comment', 20),
      onClick: function () { handlers.onToggleFeedback(id) }
    })
    toggle.setAttribute('aria-expanded', view.feedbackOpen ? 'true' : 'false')
    actions.appendChild(toggle)
    footer.appendChild(actions)
    if (view.feedbackOpen) {
      const box = el('textarea', 'feedback-box') as HTMLTextAreaElement
      box.setAttribute('aria-label', 'Comentario de feedback')
      box.setAttribute('placeholder', 'Comentario opcional...')
      box.setAttribute('rows', '3')
      box.value = view.feedbackComment
      box.addEventListener('input', function () { handlers.onFeedbackInput(id, box.value) })
      footer.appendChild(box)
    }
    node.appendChild(footer)
  }
  return node
}

// One suggestion card, as the main add-in's ResultSuggestionCard draws it.
import { el } from './kit/dom'
import { visualState, renderBadges, appendContent, appendNotes, footerOf } from './card.helpers'
import type { CardView, CardHandlers } from './card.types'


/** One suggestion's card. */
export function renderCard(view: CardView, handlers: CardHandlers): HTMLElement {
  const item = view.item
  const node = el('li', 'card card-' + visualState(item))
  node.setAttribute('data-suggestion-id', item.suggestion.id)
  node.appendChild(el('span', 'card-stripe'))
  node.appendChild(renderBadges(item))
  appendContent(node, item, handlers)
  appendNotes(node, view)
  const footer = footerOf(view, handlers)
  if (footer) node.appendChild(footer)
  return node
}
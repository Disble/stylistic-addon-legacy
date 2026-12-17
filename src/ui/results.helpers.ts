import { el, spinner, button } from './dom'
import type { Item } from '../domain/item.types'
import { renderCard } from './card'
import type { CardView } from './card.types'
import { GROUP_ORDER, GROUP_LABELS } from '../domain/results.constants'
import { buildChips, countBuckets, effectiveFilter, groupOfCard, progressOf, stripCopy, summaryText } from '../domain/results'
import type { Filter } from '../domain/results.types'
import { icon } from './icons'
import type { ResultsModel, ResultsHandlers } from './results.types'

/** The messages above the list: the strip, the tracked notice and the note about a busy Word. */
export function appendBanners(root: HTMLElement, model: ResultsModel): void {
  if (model.strip) root.appendChild(renderStrip(model.strip, model.stripPlayed))
  if (model.state.tracked) root.appendChild(el('div', 'statusbar', model.trackedNotice))
  if (model.wordSlow) {
    const slow = el('div', 'queue-note')
    slow.appendChild(spinner(true))
    slow.appendChild(document.createTextNode('Word sigue trabajando; las siguientes acciones esperan su turno.'))
    root.appendChild(slow)
  }
}

/** What a card needs of the screen's per-suggestion state. */
function cardViewOf(model: ResultsModel, item: Item): CardView {
  const id = item.suggestion.id
  return {
    state: model.state,
    item: item,
    resolving: !!model.resolving[id],
    navigationNote: model.navigationNotes[id],
    resolutionNote: model.resolutionNotes[id],
    feedbackOpen: !!model.feedbackOpen[id],
    feedbackComment: model.feedbackComments[id] || ''
  }
}

/** The section head and the list of cards of one group; nothing when the group has no card in the filter. */
export function appendGroup(root: HTMLElement, group: (typeof GROUP_ORDER)[number], shown: Item[], model: ResultsModel, handlers: ResultsHandlers): void {
  const cards: Item[] = []
  for (let i = 0; i < shown.length; i++) if (groupOfCard(shown[i] as Item, model.resolving) === group) cards.push(shown[i] as Item)
  if (cards.length === 0) return
  const head = el('div', 'section-head')
  const title = el('h3', 'section-title', GROUP_LABELS[group])
  title.appendChild(el('span', 'section-count', String(cards.length)))
  head.appendChild(title)
  if (group === 'failed') head.appendChild(button({ label: 'Descartar todas', className: 'btn-subtle btn-small', onClick: handlers.onDiscardAll }))
  root.appendChild(head)
  const list = el('ul', 'cards')
  for (let i = 0; i < cards.length; i++) list.appendChild(renderCard(cardViewOf(model, cards[i] as Item), handlers))
  root.appendChild(list)
}
/** The strip that says how many changes were marked. */
function renderStrip(strip: NonNullable<ResultsModel['strip']>, played?: boolean): HTMLElement {
  const copy = stripCopy(strip.markedCount, strip.profile)
  const node = el('div', 'strip' + (strip.folding ? ' strip-folding' : played ? ' strip-still' : ''))
  node.appendChild(icon('checkCircle', 20))
  const text = el('div', 'strip-text')
  text.appendChild(el('div', 'strip-title', copy.title))
  text.appendChild(el('div', 'strip-note', copy.note))
  node.appendChild(text)
  return node
}

/** The chips bar, which the main add-in makes sticky; here it sits outside the scrolling list instead. */
export function renderChips(model: ResultsModel, onFilter: (filter: Filter) => void): HTMLElement {
  const items = model.state.items
  const counts = countBuckets(items, model.resolving)
  const active = effectiveFilter(model.filter, counts)
  const summary = summaryText(progressOf(items, model.resolving, model.state.chunkErrors || 0), !!model.state.selection)
  const bar = el('div', 'chips')
  const chips = buildChips(counts, summary)
  for (let i = 0; i < chips.length; i++) {
    const chip = chips[i] as (typeof chips)[number]
    const node = button({ onClick: function () { onFilter(chip.filter) } })
    node.className = 'chip' + (chip.filter === active ? ' chip-active' : '')
    node.setAttribute('aria-label', chip.ariaLabel)
    node.setAttribute('aria-pressed', chip.filter === active ? 'true' : 'false')
    node.appendChild(el('span', 'chip-label', chip.label))
    node.appendChild(el('span', 'chip-count', String(chip.count)))
    bar.appendChild(node)
  }
  return bar
}

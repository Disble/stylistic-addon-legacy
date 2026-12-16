// The results screen: summary strip, filter chips, and the three sections of cards (ResultsPanel in the main add-in).
import type { FlowState, Item } from '../flow'
import {
  GROUP_LABELS,
  GROUP_ORDER,
  NO_RESULTS_IN_FILTER_MESSAGE,
  NO_RESULTS_MESSAGE,
  buildChips,
  countBuckets,
  effectiveFilter,
  filterItems,
  groupOfCard,
  progressOf,
  stripCopy,
  summaryText
} from '../domain/results'
import type { Filter } from '../domain/results'
import { renderCard } from './card'
import type { CardHandlers } from './card'
import { button, el, setClass, spinner } from './dom'
import { icon } from './icons'

export interface ResultsModel {
  state: FlowState
  filter: Filter
  resolving: { [id: string]: boolean }
  navigationNotes: { [id: string]: string }
  resolutionNotes: { [id: string]: string }
  feedbackOpen: { [id: string]: boolean }
  feedbackComments: { [id: string]: string }
  strip?: { id: number; markedCount: number; profile: string | undefined; folding: boolean }
  /** Word has been busy with resolutions for a while. */
  wordSlow: boolean
  trackedNotice: string
}

export interface ResultsHandlers extends CardHandlers {
  onFilter(filter: Filter): void
  onDiscardAll(): void
}

export function renderStrip(strip: NonNullable<ResultsModel['strip']>): HTMLElement {
  const copy = stripCopy(strip.markedCount, strip.profile)
  const node = el('div', 'strip' + (strip.folding ? ' strip-folding' : ''))
  node.appendChild(icon('checkCircle', 20))
  const text = el('div', 'strip-text')
  text.appendChild(el('div', 'strip-title', copy.title))
  text.appendChild(el('div', 'strip-note', copy.note))
  node.appendChild(text)
  return node
}

/** The chips bar; `pin` keeps it at the top of the scrolling body, which `position: sticky` would do in a newer engine. */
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

export function renderResults(model: ResultsModel, handlers: ResultsHandlers): HTMLElement {
  const root = el('div', 'results')
  const items = model.state.items
  if (model.strip) root.appendChild(renderStrip(model.strip))
  if (model.state.tracked) root.appendChild(el('div', 'statusbar', model.trackedNotice))

  if (items.length > 0) {
    const slot = el('div', 'chips-slot')
    slot.appendChild(renderChips(model, handlers.onFilter))
    root.appendChild(slot)
  }
  if (model.wordSlow) {
    const slow = el('div', 'queue-note')
    slow.appendChild(spinner(true))
    slow.appendChild(document.createTextNode('Word sigue trabajando; las siguientes acciones esperan su turno.'))
    root.appendChild(slow)
  }

  const counts = countBuckets(items, model.resolving)
  const filter = effectiveFilter(model.filter, counts)
  const shown = filterItems(items, filter, model.resolving)
  if (shown.length === 0) {
    root.appendChild(el('p', 'empty-text', items.length > 0 ? NO_RESULTS_IN_FILTER_MESSAGE : NO_RESULTS_MESSAGE))
    return root
  }
  for (let g = 0; g < GROUP_ORDER.length; g++) {
    const group = GROUP_ORDER[g] as (typeof GROUP_ORDER)[number]
    const cards: Item[] = []
    for (let i = 0; i < shown.length; i++) if (groupOfCard(shown[i] as Item, model.resolving) === group) cards.push(shown[i] as Item)
    if (cards.length === 0) continue
    const head = el('div', 'section-head')
    const title = el('h3', 'section-title', GROUP_LABELS[group])
    title.appendChild(el('span', 'section-count', String(cards.length)))
    head.appendChild(title)
    if (group === 'failed') head.appendChild(button({ label: 'Descartar todas', className: 'btn-subtle btn-small', onClick: handlers.onDiscardAll }))
    root.appendChild(head)
    const list = el('ul', 'cards')
    for (let i = 0; i < cards.length; i++) {
      const item = cards[i] as Item
      const id = item.suggestion.id
      list.appendChild(
        renderCard(
          {
            state: model.state,
            item: item,
            resolving: !!model.resolving[id],
            navigationNote: model.navigationNotes[id],
            resolutionNote: model.resolutionNotes[id],
            feedbackOpen: !!model.feedbackOpen[id],
            feedbackComment: model.feedbackComments[id] || ''
          },
          handlers
        )
      )
    }
    root.appendChild(list)
  }
  return root
}

/**
 * Holds the chips bar at the top of the scrolling body while its slot has scrolled out of view. Run after every
 * render and on every scroll.
 */
export function pinChips(body: HTMLElement): void {
  const slot = body.querySelector('.chips-slot') as HTMLElement | null
  if (!slot) return
  const bar = slot.firstChild as HTMLElement | null
  if (!bar) return
  const slotTop = slot.offsetTop
  const pinned = body.scrollTop > slotTop
  setClass(bar, 'chips-pinned', pinned)
  bar.style.top = pinned ? body.scrollTop - slotTop + 'px' : ''
  slot.style.height = pinned ? bar.offsetHeight + 'px' : ''
}

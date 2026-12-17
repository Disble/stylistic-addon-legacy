// The results screen: summary strip, filter chips, and the three sections of cards (ResultsPanel in the main add-in).
import { countBuckets, effectiveFilter, filterItems } from '../domain/results'
import { NO_RESULTS_IN_FILTER_MESSAGE, NO_RESULTS_MESSAGE, GROUP_ORDER } from '../domain/results.constants'
import { el } from './kit/dom'
import type { ResultsModel, ResultsHandlers } from './results.types'
import { appendBanners, appendGroup, renderChips } from './results.helpers'


/**
 * The chips bar is pinned by structure (Trident has no position: sticky): it is the first child of `.results`, above
 * `.results-scroll`, the only element that scrolls.
 */
export function renderResults(model: ResultsModel, handlers: ResultsHandlers): HTMLElement {
  const frame = el('div', 'results')
  const items = model.state.items
  if (items.length > 0) frame.appendChild(renderChips(model, handlers.onFilter))
  const root = el('div', 'results-scroll')
  frame.appendChild(root)
  appendBanners(root, model)

  const counts = countBuckets(items, model.resolving)
  const filter = effectiveFilter(model.filter, counts)
  const shown = filterItems(items, filter, model.resolving)
  if (shown.length === 0) {
    root.appendChild(el('p', 'empty-text', items.length > 0 ? NO_RESULTS_IN_FILTER_MESSAGE : NO_RESULTS_MESSAGE))
    return frame
  }
  for (let g = 0; g < GROUP_ORDER.length; g++) appendGroup(root, GROUP_ORDER[g] as (typeof GROUP_ORDER)[number], shown, model, handlers)
  return frame
}
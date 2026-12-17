import type { WaitingView } from '../domain/waiting.types'
import { el } from './kit/dom'
import { JOURNEY_IDS } from './waitingJourney.constants'
import { buildJourneyItem } from './waitingJourney.helpers'
import type { JourneyItem, JourneyParts } from './waitingJourney.types'
import { round, setText } from './waitingDom.helpers'

/** The journey (AnalysisJourney): six 32 px circles over a track that fills; only the active step shows its name. */
export function createJourney(): JourneyParts {
  const root = el('div', 'journey')
  const track = el('div', 'journey-track')
  const fill = el('div', 'journey-track-fill')
  track.appendChild(fill)
  root.appendChild(track)
  const row = el('div', 'journey-nodes')
  root.appendChild(row)
  const items: JourneyItem[] = []
  for (let i = 0; i < JOURNEY_IDS.length; i++) {
    const item = buildJourneyItem(JOURNEY_IDS[i] as string)
    row.appendChild(item.node)
    items.push(item)
  }
  return {
    node: root,
    fill: fill,
    items: items,
    update: function (view: WaitingView) {
      for (let i = 0; i < items.length; i++) {
        const item = items[i] as JourneyItem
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

import type { AppContext } from './app.types'
import { el } from './kit/dom'
import { restoringSkeleton } from './hero'
import { statusBarNode } from './appChrome'
import { settingsView, phaseView } from './appViews.helpers'

/** The body of the pane: the skeleton while restoring, the settings, or the screen of the flow's phase. */
export function body(ctx: AppContext): HTMLElement {
  const s = ctx.s
  const node = el('div', 'view')
  if (s.restoring) {
    node.appendChild(restoringSkeleton())
    return node
  }
  if (s.view === 'settings') {
    settingsView(ctx, node)
    return node
  }
  phaseView(ctx, node)
  // The main add-in puts its status bar after the screen it belongs to.
  const bar = statusBarNode(s)
  if (bar) node.appendChild(bar)
  return node
}
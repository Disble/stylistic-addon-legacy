import type { AppContext } from './app.types'
import { clear, el } from './kit/dom'
import { body } from './appViews'
import { footer, overlays } from './appChrome'
import { fitSettings, fitResults, patchWaiting } from './appDraw.helpers'

/**
 * Trident does not size a scrolling flex child from its parent, so the body gets an explicit height: the pane
 * minus the footer. The settings body (under its fixed header) gets one too.
 */
export function fitBody(ctx: AppContext): void {
  const root = ctx.root
  const content = root.querySelector('.app-body') as HTMLElement | null
  if (!content) return
  const foot = root.querySelector('.footer') as HTMLElement | null
  // The app container's own inner height (the footer is fully visible within it), less the footer's outer height.
  // The body is border-box, so its 20 px top padding is inside the height.
  const app = root.querySelector('.app') as HTMLElement | null
  const total = app ? app.clientHeight : 0
  const height = Math.floor(total) - (foot ? Math.ceil(foot.getBoundingClientRect().height) : 0)
  if (height <= 0) return
  content.style.height = height + 'px'
  content.style.flex = '0 0 auto'
  fitSettings(content, height)
  fitResults(content, height)
}

/** Draws the pane from the state, keeping the scroll positions. */
export function render(ctx: AppContext): void {
  if (patchWaiting(ctx)) return
  const s = ctx.s
  const root = ctx.root
  const old = root.querySelector('.app-body') as HTMLElement | null
  const oldList = root.querySelector('.results-scroll') as HTMLElement | null
  const scroll = old ? old.scrollTop : 0
  const listScroll = oldList ? oldList.scrollTop : 0
  clear(root)
  const app = el('div', 'app')
  const viewNode = body(ctx)
  // Settings and results keep a fixed top part; only their own list scrolls, so the body itself does not.
  const split = s.view === 'settings' ? ' app-body-settings' : viewNode.querySelector('.results-scroll') ? ' app-body-split' : ''
  const content = el('div', 'app-body' + split)
  content.appendChild(viewNode)
  app.appendChild(content)
  const foot = footer(ctx)
  if (foot) app.appendChild(foot)
  const toastShown = overlays(ctx, app)
  root.appendChild(app)
  if (split) {
    // The body is fixed: only the list inside it scrolls. Trident can still scroll an overflow:hidden box to reveal
    // a focused field, which pushes the header out of view, so any such scroll is undone.
    content.addEventListener('scroll', function () { if (content.scrollTop !== 0) content.scrollTop = 0 })
  } else {
    content.scrollTop = scroll
  }
  fitBody(ctx)
  const list = viewNode.querySelector('.results-scroll') as HTMLElement | null
  if (list) list.scrollTop = listScroll
  const statusShown = viewNode.querySelector('.statusbar') as HTMLElement | null
  s.drawn = { app: app, view: viewNode, status: s.status, statusNode: statusShown || undefined, toast: s.toast, toastNode: toastShown }
  // The stage is measured once it is in the document.
  if (s.waitingScreen && root.contains(s.waitingScreen.node)) s.waitingScreen.fit()
}
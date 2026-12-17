import type { AppContext, DrawnNodes } from './app.types'
import { isWaiting } from './flowState.helpers'
import { waitingProps } from './appViews.helpers'
import { statusBarNode, toastNode } from './appChrome'

/** Whether the waiting screen can be patched in place instead of redrawing the frame. */
function canPatch(ctx: AppContext): boolean {
  const s = ctx.s
  return !!s.drawn && !!s.waitingScreen && isWaiting(s.current) && s.view === 'main' && !s.restoring && !s.dialog && ctx.root.contains(s.waitingScreen.node)
}

/** Replaces a node of the last draw with a fresh one made by `make`, in the parent `into`. */
function swapNode(old: HTMLElement | undefined, make: () => HTMLElement | undefined, into: HTMLElement): HTMLElement | undefined {
  if (old && old.parentNode) old.parentNode.removeChild(old)
  const node = make()
  if (node) into.appendChild(node)
  return node
}

/**
 * While the waiting screen stays on screen it is patched in place and the frame is left alone: a css animation
 * restarts when its element is put back in the document, so redrawing the screen would freeze the motion. Only the
 * status bar and the toast, which can change meanwhile, are swapped.
 */
export function patchWaiting(ctx: AppContext): boolean {
  const s = ctx.s
  if (!canPatch(ctx)) return false
  const d = s.drawn as DrawnNodes
  ;(s.waitingScreen as NonNullable<typeof s.waitingScreen>).update(waitingProps(ctx))
  if (d.status !== s.status) {
    d.statusNode = swapNode(d.statusNode, function () { return statusBarNode(s) }, d.view)
    d.status = s.status
  }
  if (d.toast !== s.toast) {
    d.toastNode = swapNode(d.toastNode, function () { return toastNode(s) }, d.app)
    d.toast = s.toast
  }
  return true
}

/** The settings body, under its fixed header, gets the height that is left. */
export function fitSettings(content: HTMLElement, height: number): void {
  const sb = content.querySelector('.settings-body') as HTMLElement | null
  const head = content.querySelector('.settings-head') as HTMLElement | null
  if (sb && head) sb.style.height = Math.max(0, height - 20 - head.offsetHeight) + 'px'
}

/**
 * Results: what sits above the list (button, selection chip, chips) and below it (status bar) stays out of the
 * scroll, so the list gets whatever height is left.
 */
export function fitResults(content: HTMLElement, height: number): void {
  const list = content.querySelector('.results-scroll') as HTMLElement | null
  if (!list) return
  const bodyTop = content.getBoundingClientRect().top
  const listTop = list.getBoundingClientRect().top
  let below = 0
  for (let n = list.parentNode && (list.parentNode as HTMLElement).nextSibling; n; n = n.nextSibling) {
    if (n.nodeType === 1) below += Math.ceil((n as HTMLElement).getBoundingClientRect().height) + 8
  }
  list.style.height = Math.max(0, Math.floor(height - (listTop - bodyTop) - below)) + 'px'
}
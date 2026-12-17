// The task pane: state, wiring and the frame (body, footer, toast, status bar, dialog). Redrawn from the flow's
// state on every change; the pieces it draws are in this folder.
import type { AppEnv, AppContext } from './app.types'
import { createAppState } from './appState'
import { render } from './appDraw'
import { loadPreferences } from './appSettings'
import { watchKeyboard, watchWaiting, watchSelection, restoreReview } from './app.helpers'

/** Mounts the pane in `root`. */
export function mountApp(root: HTMLElement, env: AppEnv): void {
  const ctx: AppContext = {
    root: root,
    env: env,
    s: createAppState(env),
    render: function () {
      render(ctx)
    }
  }
  watchKeyboard(ctx)
  watchWaiting(ctx)
  watchSelection(ctx)
  ctx.render()
  restoreReview(ctx)
  loadPreferences(ctx, false)
}
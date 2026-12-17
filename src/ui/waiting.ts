// The waiting screen, built like the main add-in's AnalysisProgressHero: a header, the quill stage, the six-step
// journey, the headline, the pills, the suggestion being marked, the instructions excerpt, and the cancel actions.
//
// It is built once and then patched in place (`update`), never redrawn: a css animation restarts whenever its element
// is created or put back in the document, so a screen redrawn on every state change would never move. Everything that
// moves is an html element with its own small svg, because Trident (Internet Explorer 11) applies css animations and
// transforms to html elements but not to the children of an svg.
import type { WaitingState } from '../domain/waiting.types'
import { EXCERPT_MAX } from './waiting.constants'
import { buildScreen, updateScreen } from './waiting.helpers'
import type { WaitingScreen } from './waiting.types'
import type { Motion } from './waitingStage.types'

/** The text of the user's instructions as the progress screen quotes it: one line of whitespace, cut at 280. */
export function instructionsExcerpt(text: string | null | undefined): string | undefined {
  const flat = (text || '').replace(/\s+/g, ' ').replace(/^\s+|\s+$/g, '')
  if (!flat) return undefined
  return flat.length > EXCERPT_MAX ? flat.slice(0, EXCERPT_MAX).replace(/\s+$/, '') + '…' : flat
}

/** What the quill does (deriveMotion in the main add-in): it marks in Word, follows the hub's section, or rests. */
export function motionOf(state: WaitingState): Motion {
  if (state.stage === 'marking') return 'marking'
  if (state.stage === 'analyzing' && state.progress) return state.progress.section as Motion
  return 'resting'
}

/** The waiting screen, built once; the pane patches it with `update` and re-measures it with `fit`. */
export function createWaitingScreen(): WaitingScreen {
  const parts = buildScreen()
  return {
    node: parts.root,
    fit: function () {
      parts.stage.fit()
    },
    update: function (next) {
      updateScreen(parts, next)
    }
  }
}

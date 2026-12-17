import { buildStage, fitStage, updateStage } from './waitingStage.helpers'
import type { Stage } from './waitingStage.types'

/** The quill stage (AnalysisQuillStage of the main add-in), built once and patched with `update`. */
export function createStage(): Stage {
  const parts = buildStage()
  return {
    node: parts.root,
    fit: function () {
      fitStage(parts)
    },
    update: function (props) {
      updateStage(parts, props)
    }
  }
}

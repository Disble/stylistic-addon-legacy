import type { HubChunk } from '../hub'
import type { Suggestion } from './suggestion'

export const NO_SUGGESTIONS_MESSAGE = 'No se encontraron sugerencias editoriales.'
export const UNKNOWN_CAUSE = 'el backend no informó la causa'
export const HUB_NOT_READY_MESSAGE = 'El hub no puede analizar en este momento.'

function byIndex(chunks: HubChunk[]): HubChunk[] {
  return chunks.slice().sort(function (a, b) {
    return parseInt(a.id, 10) - parseInt(b.id, 10)
  })
}

/** Every suggestion of an analysis, in chunk order (collectAnalysisSuggestions). */
export function collectSuggestions(chunks: HubChunk[]): Suggestion[] {
  const out: Suggestion[] = []
  const sorted = byIndex(chunks)
  for (let c = 0; c < sorted.length; c++) {
    const suggestions = (sorted[c] as HubChunk).suggestions
    for (let s = 0; s < suggestions.length; s++) out.push(suggestions[s] as Suggestion)
  }
  return out
}

/** The backend's cause for each failed chunk, prefixed with its position when there is more than one chunk (describeAnalysisFailures). */
export function describeFailures(chunks: HubChunk[]): string[] {
  const out: string[] = []
  const sorted = byIndex(chunks)
  for (let c = 0; c < sorted.length; c++) {
    const chunk = sorted[c] as HubChunk
    if (chunk.status !== 'failed') continue
    const cause = chunk.error !== undefined && chunk.error !== null ? chunk.error : UNKNOWN_CAUSE
    out.push(chunks.length > 1 ? 'Fragmento ' + (parseInt(chunk.id, 10) + 1) + ': ' + cause : cause)
  }
  return out
}

/** Explains why an analysis produced no suggestions (describeNoSuggestionsReason). */
export function describeNoSuggestionsReason(failures: string[]): string {
  return failures.length > 0 ? 'El análisis falló: ' + failures.join(' · ') : NO_SUGGESTIONS_MESSAGE
}

/** What the pane shows for an error thrown by Word or the hub client (toTaskpaneUserMessage). */
export function userMessage(error: unknown): string {
  if (!(error instanceof Error)) {
    if (typeof error === 'string') return error
    try {
      return JSON.stringify(error)
    } catch (ignored) {
      return 'Error no serializable'
    }
  }
  switch ((error as Error & { code?: string }).code) {
    case 'AccessDenied':
      return 'El documento está protegido o es de solo lectura.'
    case 'InvalidArgument':
      return 'Argumento inválido al comunicarse con Word.'
    case 'ItemNotFound':
      return 'No se encontró el elemento solicitado en el documento.'
    default:
      return error.message
  }
}

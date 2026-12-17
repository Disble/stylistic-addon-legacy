/** The profile (genre) the hub analyses a text with. */
export type AnalysisProfileId = 'narrativa-literaria' | 'ensayo-academico' | 'periodismo-cultural' | 'general'

/** Where one chunk of an analysis stands. */
type ChunkStatus = 'queued' | 'running' | 'completed' | 'failed' | 'canceled'

/** One suggestion as the hub issues it. */
export interface HubSuggestion {
  id: string
  context: string
  anchor: string
  justification: string
  category: string
  severity: 'high' | 'medium' | 'low'
  type: 'track-change' | 'comment-only'
  suggestedText?: string
}

/** One analysed chunk with the suggestions the hub found in it. */
export interface HubChunk {
  id: string
  status: ChunkStatus
  suggestions: HubSuggestion[]
  dropped: number
  error?: string
}

/** `POST /diagnostics/apply-failures` request body. */
export interface ApplyFailureBody {
  suggestionId: string
  documentId: string
  reason: 'not-found' | 'covered-by-existing-cc' | 'command-error'
  stage: 'context' | 'anchor' | 'unknown'
  message: string
  appliedBefore?: string[]
  addinVersion: string
  host: { platform: string; version: string }
}

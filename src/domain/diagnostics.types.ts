/** One suggestion that did not reach the document, as the flow knows it. */
export interface ApplyFailure {
  suggestionId: string
  reason: string
  stage?: 'context' | 'anchor'
  message: string
  /** Ids of the suggestions this run had already marked when this one failed. */
  appliedBefore?: string[]
}

/** The add-in and the Word that took the report. */
export interface DiagnosticsContext {
  addinVersion: string
  platform: string
  version: string
}
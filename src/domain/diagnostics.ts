import type { ApplyFailureBody } from './hubWire.types'
import type { ApplyFailure, DiagnosticsContext } from './diagnostics.types'
import { label } from './diagnostics.helpers'
import { APPLY_FAILURE_MESSAGE_MAX_LENGTH, APPLY_FAILURE_LABEL_MAX_LENGTH, APPLY_FAILURE_APPLIED_BEFORE_MAX_COUNT } from './diagnostics.constants'

/**
 * What the hub is told for a failure reason, or undefined when it is not reported. A text the paragraph no longer
 * holds or holds more than once counts as not found; a conflict or a cross-paragraph edit is the document's
 * shape, not a locate failure (toReportedReason).
 */
export function toReportedReason(reason: string): ApplyFailureBody['reason'] | undefined {
  switch (reason) {
    case 'not-found':
    case 'ambiguous':
    case 'paragraph-changed':
      return 'not-found'
    case 'covered-by-existing-cc':
    case 'command-error':
      return reason
    default:
      return undefined
  }
}

/** The hub body for one failure, within the contract's limits; undefined when the reason is not reported. */
export function buildApplyFailureBody(failure: ApplyFailure, documentId: string, context: DiagnosticsContext): ApplyFailureBody | undefined {
  const reason = toReportedReason(failure.reason)
  if (reason === undefined || !documentId) return undefined
  const body: ApplyFailureBody = {
    suggestionId: failure.suggestionId,
    documentId: documentId,
    reason: reason,
    stage: failure.stage || 'unknown',
    message: label(failure.message, APPLY_FAILURE_MESSAGE_MAX_LENGTH),
    addinVersion: label(context.addinVersion, APPLY_FAILURE_LABEL_MAX_LENGTH),
    host: { platform: label(context.platform, APPLY_FAILURE_LABEL_MAX_LENGTH), version: label(context.version, APPLY_FAILURE_LABEL_MAX_LENGTH) }
  }
  if (failure.appliedBefore && failure.appliedBefore.length > 0) {
    body.appliedBefore = failure.appliedBefore.slice(-APPLY_FAILURE_APPLIED_BEFORE_MAX_COUNT)
  }
  return body
}
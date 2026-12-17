import { describe, expect, it } from 'vitest'
import { buildApplyFailureBody, toReportedReason } from './diagnostics'

/** The host an apply-failure report names. */
const CONTEXT = { addinVersion: '0.1.0', platform: 'PC', version: '16.0.9126' }

describe('toReportedReason', () => {
  it('reports a text that is gone or repeated as not found', () => {
    expect(toReportedReason('not-found')).toBe('not-found')
    expect(toReportedReason('ambiguous')).toBe('not-found')
    expect(toReportedReason('paragraph-changed')).toBe('not-found')
  })

  it('passes the two Word reasons through and does not report the document shape', () => {
    expect(toReportedReason('covered-by-existing-cc')).toBe('covered-by-existing-cc')
    expect(toReportedReason('command-error')).toBe('command-error')
    expect(toReportedReason('conflict')).toBeUndefined()
    expect(toReportedReason('unsupported-paragraph-edit')).toBeUndefined()
  })
})

describe('buildApplyFailureBody', () => {
  it('builds the hub body with the stage and the host', () => {
    expect(buildApplyFailureBody({ suggestionId: 's1', reason: 'not-found', stage: 'anchor', message: 'Anchor no encontrado en el contexto' }, 'doc', CONTEXT)).toEqual({
      suggestionId: 's1',
      documentId: 'doc',
      reason: 'not-found',
      stage: 'anchor',
      message: 'Anchor no encontrado en el contexto',
      addinVersion: '0.1.0',
      host: { platform: 'PC', version: '16.0.9126' }
    })
  })

  it('says unknown for a missing stage, a blank message and an unreadable host', () => {
    const body = buildApplyFailureBody({ suggestionId: 's1', reason: 'command-error', message: '   ' }, 'doc', { addinVersion: '', platform: '', version: '' })
    expect(body?.stage).toBe('unknown')
    expect(body?.message).toBe('unknown')
    expect(body?.addinVersion).toBe('unknown')
    expect(body?.host).toEqual({ platform: 'unknown', version: 'unknown' })
  })

  it('cuts the message to 500 and the labels to 64, and keeps the last 200 applied ids', () => {
    const applied: string[] = []
    for (let i = 0; i < 250; i++) applied.push('id' + i)
    const body = buildApplyFailureBody(
      { suggestionId: 's1', reason: 'command-error', message: new Array(601).join('x'), appliedBefore: applied },
      'doc',
      { addinVersion: new Array(81).join('v'), platform: new Array(81).join('p'), version: 'q' }
    )
    expect(body?.message.length).toBe(500)
    expect(body?.addinVersion.length).toBe(64)
    expect(body?.host.platform.length).toBe(64)
    expect(body?.appliedBefore?.length).toBe(200)
    expect(body?.appliedBefore?.[0]).toBe('id50')
  })

  it('leaves appliedBefore out when empty, and returns nothing for an unreported reason or no document id', () => {
    expect(buildApplyFailureBody({ suggestionId: 's1', reason: 'not-found', message: 'm', appliedBefore: [] }, 'doc', CONTEXT)?.appliedBefore).toBeUndefined()
    expect(buildApplyFailureBody({ suggestionId: 's1', reason: 'conflict', message: 'm' }, 'doc', CONTEXT)).toBeUndefined()
    expect(buildApplyFailureBody({ suggestionId: 's1', reason: 'not-found', message: 'm' }, '', CONTEXT)).toBeUndefined()
  })
})

import type { FlowState, Ports } from './flow.types'
import type { ApplyFailureBody } from './domain/hubWire.types'

/** The flow under test and what it recorded. */
export interface Setup {
  ports: Ports
  states: FlowState[]
  calls: string[]
  applied: { target: unknown; change: unknown; meta: unknown; tracked: boolean }[]
  waits: number[]
  reports: ApplyFailureBody[]
  ledger: { text: string | undefined; tags: string[]; saved: string[] }
  switches: { insertWordComments: boolean; reportApplyFailures: boolean }
}

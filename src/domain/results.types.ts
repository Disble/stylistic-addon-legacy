/** A section of the results list. */
export type CardGroup = 'active' | 'processed' | 'failed'

/** A filter chip's value. */
export type Filter = 'all' | 'high' | 'medium' | 'low' | 'accepted' | 'rejected' | 'failed'

/** The colour family of a chip. */
type Tone = 'neutral' | 'danger' | 'warning' | 'brand' | 'success'

/** What a filter chip is made of before it is counted. */
export interface ChipSpec {
  filter: Filter
  label: string
  tone: Tone
  ariaPrefix: string
}

/** A filter chip with its count. */
export interface Chip {
  filter: Filter
  label: string
  count: number
  ariaLabel: string
  tone: Tone
}

/** How far the review has gone. */
export interface ReviewProgress {
  applied: number
  resolved: number
  remaining: number
  notFound: number
  failedOther: number
  chunkErrors: number
}
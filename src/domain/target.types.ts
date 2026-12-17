/** Where a change goes: the n-th occurrence (from 0) of `text` in the paragraph at `paragraph`. */
export interface Target {
  paragraph: number
  text: string
  occurrence: number
  /** How many hits of `text` the paragraph had when the analysis counted them; `apply` refuses any other count. */
  occurrences?: number
}

/** What is done to a target. */
export interface Change {
  /** `replace` with an empty `text` deletes the target. */
  kind: 'replace' | 'bold' | 'italic' | 'comment'
  text?: string
  comment?: string
  /** Tag of the hidden content control left around the change, so it can be found again. */
  tag: string
}

/** What the user does with a tracked change. */
export type Action = 'accept' | 'reject'

/** One tracked change found in a package. */
export interface Change {
  kind: 'insert' | 'delete' | 'format'
  author: string
  text: string
}
/** How a suggestion is applied. */
export type Subtype = { kind: 'replace'; text: string } | { kind: 'bold' } | { kind: 'italic' } | { kind: 'comment' }
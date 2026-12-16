/** Visible content of a Stylistic comment: `[category]\njustification`. */
export function buildStylisticCommentContent(category: string, justification: string): string {
  return '[' + category + ']\n' + justification
}

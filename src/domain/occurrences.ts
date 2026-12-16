/**
 * The occurrences guard of the main add-in (ParagraphTargetLocator.bindPiece): the n-th hit of a target is taken
 * only when Word finds as many hits in the paragraph as the analysis counted. Anything else means the text no
 * longer reads as it did, and the target cannot be told apart safely.
 */
export function occurrencesMatch(found: number, expected: number | undefined): boolean {
  return expected === undefined || found === expected
}

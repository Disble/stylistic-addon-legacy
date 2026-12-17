/** The children of a run the library can copy. */
export const RUN_CHILDREN = ['rPr', 't', 'tab', 'br', 'noBreakHyphen']

// Children that must precede the new property inside w:rPr (schema order).
/** Children that must precede the new property inside `w:rPr` (schema order). */
export const BEFORE: { [format: string]: string[] } = { b: ['rStyle', 'rFonts'], i: ['rStyle', 'rFonts', 'b', 'bCs'] }
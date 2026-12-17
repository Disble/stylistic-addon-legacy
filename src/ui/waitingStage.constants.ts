/** The stage is drawn in the main add-in's own units: 320 x 236, the art shifted down by 14. */
export const STAGE_WIDTH = 320
/** Height of the stage in its own units. */
export const STAGE_HEIGHT = 236
/** How far the art sits below the top of the stage. */
export const ART_TOP = 14
/** How much the stage shrinks while Word marks. */
export const MARKING_SCALE = 0.7
/** Where the quill rests when it is not on a line. */
export const QUILL_REST = { x: 238, y: 168 }
/** The four grey lines on the page and how long each one is. */
export const INK_LINES = [
  { y: 82, length: 68 },
  { y: 100, length: 62 },
  { y: 118, length: 68 },
  { y: 136, length: 68 }
]
/** The rows the page marks sit on. */
export const MARK_ROWS = [80, 98, 116, 134]
/** How many marks fit in a row. */
export const MARK_COLUMNS = 5
/** How many marks the page can show. */
export const MAX_MARKS = MARK_ROWS.length * MARK_COLUMNS
/** The four-point star the quill and the page corner carry. */
export const STAR_PATH = 'M0 -9 L2.4 -2.4 L9 0 L2.4 2.4 L0 9 L-2.4 2.4 L-9 0 L-2.4 -2.4 Z'
/** The quill's feather. */
export const FEATHER_PATH =
  'M0 0 C 4 -18, 12 -44, 28 -68 C 42 -88, 62 -102, 88 -110 C 84 -94, 78 -84, 70 -74 C 76 -74, 80 -74, 83 -72 C 72 -58, 62 -48, 50 -40 C 56 -40, 60 -40, 63 -38 C 48 -24, 30 -12, 8 -4 Z'

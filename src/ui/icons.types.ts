/** The icons the pane has. */
export type IconName =
  | 'check'
  | 'dismiss'
  | 'comment'
  | 'delete'
  | 'settings'
  | 'back'
  | 'wand'
  | 'checkCircle'
  | 'dismissCircle'
  | 'errorCircle'
  | 'searchInfo'
  | 'selection'

/** One stroke of an icon. */
export interface Part {
  tag: 'path' | 'circle' | 'rect'
  attrs: { [name: string]: string | number }
  /** Filled shapes use the current colour as fill, the rest are strokes. */
  fill?: boolean
}
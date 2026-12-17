/** Who made a change, when, and the tag of the control that holds it. */
export interface Meta {
  author: string
  date: string
  /** When given, the change is written inside a hidden content control with this tag, to find it again. */
  tag?: string
}

/** One piece of a paragraph: a bookmark to keep or a run to rewrite. */
export interface ParagraphPart {
  bookmark?: string
  run?: Element
}
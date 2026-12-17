/** One document paragraph as read from Word. */
export interface SourceParagraph {
  text: string
  /** Indented and not a Title or Heading: the analysis text marks it with a tab. */
  indented: boolean
}

/** Where one paragraph's own text sits inside the analysis text. */
export interface ParagraphSpan {
  /** Offset of its first own character (after any added tab). */
  start: number
  /** Offset just past its last own character. */
  end: number
}

/** The text sent to the hub and where each paragraph sits in it. */
export interface AnalysisText {
  text: string
  paragraphs: ParagraphSpan[]
}
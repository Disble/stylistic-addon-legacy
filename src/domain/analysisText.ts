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

export interface AnalysisText {
  text: string
  paragraphs: ParagraphSpan[]
}

export const PARAGRAPH_SEPARATOR = '\n\n'
export const INDENT_MARK = '\t'

/**
 * The text sent to analysis: a tab before an indented, non-empty paragraph that does not already
 * start with one, paragraphs joined by a blank line.
 */
export function buildAnalysisText(source: SourceParagraph[]): AnalysisText {
  let text = ''
  const paragraphs: ParagraphSpan[] = []
  for (let i = 0; i < source.length; i++) {
    const paragraph = source[i] as SourceParagraph
    if (i > 0) {
      text += PARAGRAPH_SEPARATOR
    }
    if (paragraph.indented && paragraph.text.length > 0 && paragraph.text.charAt(0) !== INDENT_MARK) {
      text += INDENT_MARK
    }
    const start = text.length
    text += paragraph.text
    paragraphs.push({ start: start, end: text.length })
  }
  return { text: text, paragraphs: paragraphs }
}

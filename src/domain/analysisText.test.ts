import { describe, expect, it } from 'vitest'
import { buildAnalysisText } from './analysisText'

/** The paragraphs the analysis text is built from. */
const source = [
  { text: 'Plain', indented: false },
  { text: 'Indented', indented: true },
  { text: '\tAlready tabbed', indented: true },
  { text: '', indented: true },
  { text: 'Last', indented: false },
]

describe('buildAnalysisText', () => {
  it('joins the paragraphs with a blank line and marks the indentation of a paragraph that has text with one leading tab', () => {
    expect(buildAnalysisText(source).text).toBe('Plain\n\n\tIndented\n\n\tAlready tabbed\n\n\n\nLast')
  })

  it("places every paragraph's own text after any added tab", () => {
    const { text, paragraphs } = buildAnalysisText(source)
    expect(paragraphs.map((p) => text.slice(p.start, p.end))).toEqual(['Plain', 'Indented', '\tAlready tabbed', '', 'Last'])
  })

  it('is empty for no paragraphs', () => {
    expect(buildAnalysisText([])).toEqual({ text: '', paragraphs: [] })
  })
})

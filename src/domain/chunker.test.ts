import { describe, expect, it } from 'vitest'
import { MAX_CHUNK_SIZE } from './chunker.constants'
import { splitText } from './chunker'

/** A text of `n` letters. */
function letters(n: number): string {
  return new Array(n + 1).join('a')
}

describe('splitText', () => {
  it('returns no chunks for empty or whitespace-only input', () => {
    expect(splitText('', 1000)).toEqual([])
    expect(splitText('   \n\n  ', 1000)).toEqual([])
  })

  it('never emits an empty chunk when a trailing empty paragraph lands on the size boundary', () => {
    expect(splitText(letters(9) + '\n\n', 10)).toEqual([{ id: '0', text: letters(9) }])
  })

  it('returns a single chunk when the text is under the limit', () => {
    expect(splitText('Hello world.\n\nSecond paragraph.', 1000)).toEqual([{ id: '0', text: 'Hello world.\n\nSecond paragraph.' }])
  })

  it('splits at paragraph boundaries and numbers the chunks by index', () => {
    const chunks = splitText('Paragraph one.\n\nParagraph two.\n\nParagraph three.', 29)
    expect(chunks).toEqual([
      { id: '0', text: 'Paragraph one.' },
      { id: '1', text: 'Paragraph two.' },
      { id: '2', text: 'Paragraph three.' },
    ])
  })

  it('rejoins paragraphs of one chunk with a blank line, whatever the original line endings', () => {
    expect(splitText('a\r\n\r\nb\n \nc', 1000)).toEqual([{ id: '0', text: 'a\n\nb\n\nc' }])
  })

  it('sends a paragraph longer than the limit as it is', () => {
    expect(splitText('x\n\n' + letters(20), 10)).toEqual([
      { id: '0', text: 'x' },
      { id: '1', text: letters(20) },
    ])
  })

  it('limits a chunk to 100,000 characters by default', () => {
    expect(MAX_CHUNK_SIZE).toBe(100000)
    const chunks = splitText(letters(60000) + '\n\n' + letters(60000))
    expect(chunks.map((c) => c.id)).toEqual(['0', '1'])
  })
})

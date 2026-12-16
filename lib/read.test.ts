import { describe, expect, it } from 'vitest'
import { fixture } from './fixtures/wrap'
import { bodyOf } from './package'
import { paragraphs, shownText } from './read'

describe('read', () => {
  it('paragraphs returns shown text per paragraph in document order', () => {
    expect(paragraphs(fixture('body')).map((p) => p.text)).toEqual([
      'The quick brown fox jumps over the idle dog.',
      'Second sentence stays here and stays there.',
      '',
      ''
    ])
  })

  it('shownText of a paragraph inside a content control shows the insertion only', () => {
    const p = bodyOf(fixture('control-tracked')).getElementsByTagNameNS('http://schemas.openxmlformats.org/wordprocessingml/2006/main', 'p')[0] as Element
    expect(shownText(p)).toBe('idle')
  })
})

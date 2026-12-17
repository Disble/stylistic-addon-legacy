import { describe, expect, it } from 'vitest'
import { fixture, wrapBody } from './fixtures/wrap'
import { bodyOf } from './package'
import { W } from './package.constants'
import { paragraphs } from './read'
import { serialize } from './xml'
import { commentAt, commentOn, formatTracked, replaceTracked } from './revise'
import { UnsupportedContent } from './unsupportedContent'

/** The author and date every change is made with. */
const meta = { author: 'Stylistic', date: '2026-12-16T12:00:00Z' }
/** The attributes every tracked change carries. */
const A = 'w:author="Stylistic" w:date="2026-12-16T12:00:00Z"'

describe('replaceTracked', () => {
  it('wraps all runs in w:del as w:delText and inserts the new text without rPr', () => {
    const out = replaceTracked(fixture('range-bold'), 'swift red wolf', meta)
    expect(out).toContain(
      `<w:del w:id="1" ${A}>` +
        '<w:r><w:delText xml:space="preserve">quick </w:delText></w:r>' +
        '<w:r w:rsidRPr="00F0582A"><w:rPr><w:b/></w:rPr><w:delText>brown</w:delText></w:r>' +
        '<w:r><w:delText xml:space="preserve"> fox</w:delText></w:r></w:del>' +
        `<w:ins w:id="2" ${A}><w:r><w:t xml:space="preserve">swift red wolf</w:t></w:r></w:ins>`
    )
    expect(paragraphs(out)[0]?.text).toBe('swift red wolf')
  })

  it('copies the first run rPr to the inserted run', () => {
    const body = '<w:body><w:p><w:r><w:rPr><w:b/></w:rPr><w:t>old</w:t></w:r></w:p></w:body>'
    const out = replaceTracked(wrapBody(body), 'new', meta)
    expect(out).toContain('<w:ins w:id="2" ' + A + '><w:r><w:rPr><w:b/></w:rPr><w:t xml:space="preserve">new</w:t></w:r></w:ins>')
  })

  it('drops w:rFonts from the copied rPr of the inserted run and keeps it on the deleted run', () => {
    const body =
      '<w:body><w:p><w:r><w:rPr><w:rFonts w:ascii="Symbol"/><w:b/></w:rPr><w:t>old</w:t></w:r></w:p></w:body>'
    const out = replaceTracked(wrapBody(body), 'new', meta)
    expect(out).toContain('<w:ins w:id="2" ' + A + '><w:r><w:rPr><w:b/></w:rPr><w:t xml:space="preserve">new</w:t></w:r></w:ins>')
    expect(out).toContain('<w:rPr><w:rFonts w:ascii="Symbol"/><w:b/></w:rPr><w:delText>old</w:delText>')
  })

  it('emits no w:rPr on the inserted run when the copied one has no children left', () => {
    const body = '<w:body><w:p><w:r><w:rPr><w:rFonts w:ascii="Symbol"/></w:rPr><w:t>old</w:t></w:r></w:p></w:body>'
    const out = replaceTracked(wrapBody(body), 'new', meta)
    expect(out).toContain('<w:ins w:id="2" ' + A + '><w:r><w:t xml:space="preserve">new</w:t></w:r></w:ins>')
  })

  it('an empty new text is a tracked deletion without w:ins', () => {
    const out = replaceTracked(fixture('range-bold'), '', meta)
    expect(out).not.toContain('<w:ins')
    expect(paragraphs(out)[0]?.text).toBe('')
  })

  it('escapes ampersand and less-than in the new text', () => {
    const out = replaceTracked(fixture('range-bold'), 'a & b < c', meta)
    expect(out).toContain('a &amp; b &lt; c')
    expect(paragraphs(out)[0]?.text).toBe('a & b < c')
  })

  it('adds the comment next to the tracked change', () => {
    const out = replaceTracked(fixture('range-bold'), 'x', meta, 'why')
    expect(out).toContain('<w:del ')
    expect(out).toContain('<w:ins ')
    expect(out).toContain('<w:commentRangeStart w:id="0"/>')
    expect(out).toContain('<w:t xml:space="preserve">why</w:t>')
  })
})

describe('formatTracked', () => {
  it('adds italic to every run and records the previous properties in rPrChange', () => {
    const out = formatTracked(fixture('range-bold'), 'italic', meta)
    const runs = bodyOf(out).getElementsByTagNameNS('http://schemas.openxmlformats.org/wordprocessingml/2006/main', 'r')
    expect(runs.length).toBe(3)
    expect(out).toContain(
      `<w:r><w:rPr><w:i/><w:rPrChange w:id="1" ${A}><w:rPr/></w:rPrChange></w:rPr><w:t xml:space="preserve">quick </w:t></w:r>`
    )
    expect(out).toContain(
      `<w:r w:rsidRPr="00F0582A"><w:rPr><w:b/><w:i/><w:rPrChange w:id="2" ${A}><w:rPr><w:b/></w:rPr></w:rPrChange></w:rPr><w:t>brown</w:t></w:r>`
    )
    expect(out).toContain(
      `<w:r><w:rPr><w:i/><w:rPrChange w:id="3" ${A}><w:rPr/></w:rPrChange></w:rPr><w:t xml:space="preserve"> fox</w:t></w:r>`
    )
  })
})

describe('commentOn', () => {
  it('wraps the unchanged content with range markers and writes one paragraph per line', () => {
    const out = commentOn(fixture('range-bold'), 'line one\nline two', meta)
    expect(out).toContain('<w:commentRangeStart w:id="0"/><w:r><w:t xml:space="preserve">quick </w:t></w:r>')
    expect(out).toContain('<w:commentRangeEnd w:id="0"/><w:r><w:commentReference w:id="0"/></w:r>')
    expect(out).toContain(`<w:comment w:id="0" ${A} w:initials="S">`)
    expect(out).toContain(
      '<w:p><w:r><w:t xml:space="preserve">line one</w:t></w:r></w:p><w:p><w:r><w:t xml:space="preserve">line two</w:t></w:r></w:p></w:comment>'
    )
    expect(out).toContain('Target="comments.xml"')
    expect(out).toContain('pkg:name="/word/comments.xml"')
  })
})

describe('commentOn without a comment', () => {
  it('writes the control alone: no comment marks, no comments part', () => {
    const out = commentOn(fixture('range-bold'), undefined, { ...meta, tag: 'stylistic:comment-only:c1' })
    expect(out).toContain('stylistic:comment-only:c1')
    expect(out).toContain('quick ')
    expect(out).not.toContain('commentRange')
    expect(out).not.toContain('commentReference')
    expect(out).not.toContain('comments.xml')
  })
})

describe('UnsupportedContent', () => {
  it('rejects a content control and names the element', () => {
    let error: unknown
    try {
      replaceTracked(fixture('control-tracked'), 'x', meta)
    } catch (e) {
      error = e
    }
    expect(error instanceof UnsupportedContent).toBe(true)
    expect((error as Error).name).toBe('UnsupportedContent')
    expect((error as Error).message).toContain('w:sdt')
  })

  it('rejects a range with two paragraphs', () => {
    const body = '<w:body><w:p><w:r><w:t>a</w:t></w:r></w:p><w:p><w:r><w:t>b</w:t></w:r></w:p></w:body>'
    expect(() => commentOn(wrapBody(body), 'c', meta)).toThrow(UnsupportedContent)
  })
})

describe('a tag in the meta', () => {
  it('wraps the whole change, comment marks included, in a hidden content control with that tag', () => {
    const meta = { author: 'Stylistic', date: '2026-12-16T12:00:00Z', tag: 'stylistic:track-change:a&b' }
    const result = replaceTracked(wrapBody(fixture('range-bold')), 'x', meta, 'note')
    const paragraph = bodyOf(result).getElementsByTagNameNS(W, 'p')[0] as Element
    expect(paragraph.childNodes.length).toBe(1)
    const control = paragraph.firstChild as Element
    expect(control.localName).toBe('sdt')
    expect(serialize(control.firstChild as Element)).toBe(
      '<w:sdtPr><w:tag w:val="stylistic:track-change:a&amp;b"/><w15:appearance w15:val="hidden"/></w:sdtPr>'
    )
    const content = control.lastChild as Element
    expect(content.localName).toBe('sdtContent')
    expect((content.firstChild as Element).localName).toBe('commentRangeStart')
    expect(content.getElementsByTagNameNS(W, 'del').length).toBe(1)
  })

  it('leaves the change unwrapped without a tag', () => {
    const result = replaceTracked(wrapBody(fixture('range-bold')), 'x', { author: 'S', date: 'd' })
    expect(bodyOf(result).getElementsByTagNameNS(W, 'sdt').length).toBe(0)
  })
})

describe('commentAt', () => {
  it('is a comment anchored to a point: marks with nothing between them, and the comments part', () => {
    const result = commentAt('[style]\nWhy.', { author: 'Stylistic', date: '2026-12-16T12:00:00Z', tag: 'ignored' })
    const paragraph = bodyOf(result).getElementsByTagNameNS(W, 'p')[0] as Element
    expect(serialize(paragraph)).toBe(
      '<w:p><w:commentRangeStart w:id="0"/><w:commentRangeEnd w:id="0"/><w:r><w:commentReference w:id="0"/></w:r></w:p>'
    )
    expect(result).toContain('/word/comments.xml')
    expect(result).toContain('<w:t xml:space="preserve">Why.</w:t>')
  })
})

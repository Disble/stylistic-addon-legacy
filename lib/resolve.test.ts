import { describe, expect, it } from 'vitest'
import { fixture, wrapBody } from './fixtures/wrap'
import { buildPackage } from './package'
import { changesIn, resolve } from './resolve'
import { commentOn, formatTracked, replaceTracked } from './revise'
import { UnsupportedContent } from './unsupportedContent'

/** The author and date every change is made with. */
const meta = { author: 'Stylistic', date: '2026-12-16T12:00:00Z' }
/** A content control package as Word returns it. */
const ORIGINAL =
  '<w:r><w:t xml:space="preserve">quick </w:t></w:r>' +
  '<w:r w:rsidRPr="00F0582A"><w:rPr><w:b/></w:rPr><w:t>brown</w:t></w:r>' +
  '<w:r><w:t xml:space="preserve"> fox</w:t></w:r>'

describe('resolve on a content control', () => {
  it('accept keeps the insertion and drops the deletion, without the w:sdt', () => {
    expect(resolve(fixture('control-tracked'), 'accept')).toBe(buildPackage('<w:r><w:t>idle</w:t></w:r>'))
  })

  it('reject restores the deleted text as w:t and drops the insertion', () => {
    expect(resolve(fixture('control-tracked'), 'reject')).toBe(buildPackage('<w:r><w:t>lazy</w:t></w:r>'))
  })
})

describe('resolve on a plain range', () => {
  const replaced = replaceTracked(fixture('range-bold'), 'swift red wolf', meta)

  it('accept of a replacement leaves the inserted run', () => {
    expect(resolve(replaced, 'accept')).toBe(buildPackage('<w:r><w:t xml:space="preserve">swift red wolf</w:t></w:r>'))
  })

  it('reject of a replacement gives back the original runs, bold and xml:space kept', () => {
    expect(resolve(replaced, 'reject')).toBe(buildPackage(ORIGINAL))
  })

  it('accept of a tracked deletion leaves an empty paragraph content', () => {
    expect(resolve(replaceTracked(fixture('range-bold'), '', meta), 'accept')).toBe(buildPackage(''))
  })

  it('reject of a tracked deletion restores the text', () => {
    expect(resolve(replaceTracked(fixture('range-bold'), '', meta), 'reject')).toBe(buildPackage(ORIGINAL))
  })

  it('accept of a format change keeps the new property and removes rPrChange', () => {
    expect(resolve(formatTracked(fixture('range-bold'), 'italic', meta), 'accept')).toBe(
      buildPackage(
        '<w:r><w:rPr><w:i/></w:rPr><w:t xml:space="preserve">quick </w:t></w:r>' +
          '<w:r w:rsidRPr="00F0582A"><w:rPr><w:b/><w:i/></w:rPr><w:t>brown</w:t></w:r>' +
          '<w:r><w:rPr><w:i/></w:rPr><w:t xml:space="preserve"> fox</w:t></w:r>'
      )
    )
  })

  it('reject of a format change restores the previous properties', () => {
    expect(resolve(formatTracked(fixture('range-bold'), 'italic', meta), 'reject')).toBe(buildPackage(ORIGINAL))
  })

  it('removes the comment marks and the reference run, and sends no comments part', () => {
    const inputs = [
      replaceTracked(fixture('range-bold'), 'x', meta, 'why'),
      commentOn(fixture('range-bold'), 'why', meta)
    ]
    for (let i = 0; i < inputs.length; i++) {
      const actions: ('accept' | 'reject')[] = ['accept', 'reject']
      for (let j = 0; j < actions.length; j++) {
        const action = actions[j] as 'accept' | 'reject'
        const out = resolve(inputs[i] as string, action)
        expect(out).not.toContain('comment')
        expect(out).not.toContain('commentReference')
      }
    }
    expect(resolve(inputs[1] as string, 'accept')).toBe(buildPackage(ORIGINAL))
  })

  it('throws UnsupportedContent for two paragraphs', () => {
    const two = wrapBody('<w:body><w:p><w:r><w:t>a</w:t></w:r></w:p><w:p><w:r><w:t>b</w:t></w:r></w:p></w:body>')
    expect(() => resolve(two, 'accept')).toThrow(UnsupportedContent)
  })
})

describe('changesIn', () => {
  it('lists a deletion and an insertion with author and text', () => {
    expect(changesIn(fixture('body'))).toEqual([
      { kind: 'delete', author: 'Stylistic', text: 'lazy' },
      { kind: 'insert', author: 'Stylistic', text: 'idle' }
    ])
  })

  it('lists one format change per run with the text of that run', () => {
    expect(changesIn(formatTracked(fixture('range-bold'), 'italic', meta))).toEqual([
      { kind: 'format', author: 'Stylistic', text: 'quick ' },
      { kind: 'format', author: 'Stylistic', text: 'brown' },
      { kind: 'format', author: 'Stylistic', text: ' fox' }
    ])
  })
})

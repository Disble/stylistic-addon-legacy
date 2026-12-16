import { describe, expect, it } from 'vitest'
import { fixture } from './fixtures/wrap'
import { bodyOf, buildPackage } from './package'

describe('package', () => {
  it('bodyOf finds the w:body of /word/document.xml in a multi-part package', () => {
    const body = bodyOf(fixture('range-bold'))
    expect(body.localName).toBe('body')
    expect(body.getElementsByTagNameNS('http://schemas.openxmlformats.org/wordprocessingml/2006/main', 'r').length).toBe(3)
  })

  it('buildPackage without comments has no comments relationship or part', () => {
    const pkg = buildPackage('<w:r><w:t>x</w:t></w:r>')
    expect(pkg).toContain('<w:body><w:p><w:r><w:t>x</w:t></w:r></w:p></w:body>')
    expect(pkg).toContain('xmlns:w15="http://schemas.microsoft.com/office/word/2012/wordml"')
    expect(pkg).toContain('xmlns:w14="http://schemas.microsoft.com/office/word/2010/wordml"')
    expect(pkg).not.toContain('comments')
    expect(pkg.indexOf('/_rels/.rels')).toBeGreaterThan(-1)
  })

  it('buildPackage with comments adds the relationship and the comments part', () => {
    const pkg = buildPackage('', ['<w:comment w:id="0"/>'])
    expect(pkg).toContain('pkg:name="/word/_rels/document.xml.rels"')
    expect(pkg).toContain('Id="rId9"')
    expect(pkg).toContain('<w:comments xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:comment w:id="0"/></w:comments>')
  })
})

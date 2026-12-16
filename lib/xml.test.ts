import { describe, expect, it } from 'vitest'
import { escapeText, parseXml, serialize } from './xml'

describe('xml', () => {
  it('parseXml throws on malformed XML', () => {
    expect(() => parseXml('<a><b></a>')).toThrow()
  })

  it('serialize round-trips prefixes, escaped attributes and xml:space', () => {
    const x = '<w:p xmlns:w="urn:w" w:a="x &amp; &lt; &quot;"><w:t xml:space="preserve"> a &amp; b &lt; c &gt; d </w:t><w:br/></w:p>'
    expect(serialize(parseXml(x).documentElement)).toBe(x)
  })

  it('escapeText escapes ampersand, less-than and greater-than', () => {
    expect(escapeText('a&b<c>d')).toBe('a&amp;b&lt;c&gt;d')
  })
})

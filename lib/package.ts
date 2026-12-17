import { parseXml } from './xml'
import { PKG, W, RELS_TYPE } from './package.constants'
import { part } from './package.helpers'

/** The `w:body` of the main document part of a flat OPC package. */
export function bodyOf(ooxml: string): Element {
  const parts = parseXml(ooxml).getElementsByTagNameNS(PKG, 'part')
  for (let i = 0; i < parts.length; i++) {
    const part = parts[i] as Element
    if (part.getAttributeNS(PKG, 'name') === '/word/document.xml') {
      const body = part.getElementsByTagNameNS(W, 'body')[0]
      if (body) {
        return body
      }
    }
  }
  throw new Error('No w:body in /word/document.xml')
}

/** A flat OPC package holding one paragraph, with the comments part when comments are given. */
export function buildPackage(paragraphInner: string, comments?: string[]): string {
  const hasComments = !!comments && comments.length > 0
  let out = '<pkg:package xmlns:pkg="' + PKG + '">'
  out += part(
    '/_rels/.rels',
    RELS_TYPE,
    '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
      '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>'
  )
  if (hasComments) {
    out += part(
      '/word/_rels/document.xml.rels',
      RELS_TYPE,
      '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
        '<Relationship Id="rId9" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/comments" Target="comments.xml"/></Relationships>'
    )
  }
  out += part(
    '/word/document.xml',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml',
    '<w:document xmlns:w="' + W + '" xmlns:w15="http://schemas.microsoft.com/office/word/2012/wordml"' +
      ' xmlns:w14="http://schemas.microsoft.com/office/word/2010/wordml"><w:body><w:p>' +
      paragraphInner +
      '</w:p></w:body></w:document>'
  )
  if (hasComments) {
    out += part(
      '/word/comments.xml',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.comments+xml',
      '<w:comments xmlns:w="' + W + '">' + (comments as string[]).join('') + '</w:comments>'
    )
  }
  return out + '</pkg:package>'
}
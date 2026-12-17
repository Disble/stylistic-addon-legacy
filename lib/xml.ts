import { escapeAttribute } from './xml.helpers'

/** Escapes text for XML content. */
export function escapeText(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

/** Parses XML text, refusing a malformed one. */
export function parseXml(text: string): Document {
  const doc = new DOMParser().parseFromString(text, 'application/xml')
  if (doc.getElementsByTagName('parsererror').length > 0) {
    throw new Error('Malformed XML')
  }
  return doc
}

// Own serializer: IE11's XMLSerializer rewrites namespace prefixes.
/** Writes a node as XML with the prefixes it already has. */
export function serialize(node: Node): string {
  if (node.nodeType === 3) {
    return escapeText(node.nodeValue || '')
  }
  if (node.nodeType !== 1) {
    return ''
  }
  const el = node as Element
  let out = '<' + el.nodeName
  for (let i = 0; i < el.attributes.length; i++) {
    const attr = el.attributes[i] as Attr
    out += ' ' + attr.name + '="' + escapeAttribute(attr.value) + '"'
  }
  if (!el.firstChild) {
    return out + '/>'
  }
  out += '>'
  for (let c: ChildNode | null = el.firstChild; c; c = c.nextSibling) {
    out += serialize(c)
  }
  return out + '</' + el.nodeName + '>'
}
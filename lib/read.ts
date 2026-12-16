import { bodyOf, W } from './package'

function isW(node: Node, name: string): boolean {
  return node.nodeType === 1 && (node as Element).localName === name && (node as Element).namespaceURI === W
}

const CONTAINERS = ['p', 'r', 'ins', 'sdt', 'sdtContent', 'hyperlink', 'smartTag']

export function shownText(node: Element): string {
  let out = ''
  for (let c = node.firstChild; c; c = c.nextSibling) {
    if (isW(c, 't')) {
      out += c.textContent || ''
    } else if (isW(c, 'tab')) {
      out += '\t'
    } else if (isW(c, 'br') || isW(c, 'cr')) {
      out += '\n'
    } else if (isW(c, 'noBreakHyphen')) {
      out += '‑'
    } else {
      for (let i = 0; i < CONTAINERS.length; i++) {
        if (isW(c, CONTAINERS[i] as string)) {
          out += shownText(c as Element)
          break
        }
      }
    }
  }
  return out
}

export function paragraphs(ooxml: string): { text: string }[] {
  const ps = bodyOf(ooxml).getElementsByTagNameNS(W, 'p')
  const result: { text: string }[] = []
  for (let i = 0; i < ps.length; i++) {
    result.push({ text: shownText(ps[i] as Element) })
  }
  return result
}

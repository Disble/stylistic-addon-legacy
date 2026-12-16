import { bodyOf, buildPackage, W } from './package'
import { UnsupportedContent } from './revise'
import { serialize } from './xml'

export type Action = 'accept' | 'reject'

export interface Change {
  kind: 'insert' | 'delete' | 'format'
  author: string
  text: string
}

function isElement(node: Node): node is Element {
  return node.nodeType === 1
}

function isW(el: Element, name: string): boolean {
  return el.localName === name && el.namespaceURI === W
}

function childrenW(el: Element, name: string): Element[] {
  const out: Element[] = []
  for (let c = el.firstChild; c; c = c.nextSibling) {
    if (isElement(c) && isW(c, name)) {
      out.push(c)
    }
  }
  return out
}

function elementChildren(el: Element): Element[] {
  const out: Element[] = []
  for (let c = el.firstChild; c; c = c.nextSibling) {
    if (isElement(c)) {
      out.push(c)
    }
  }
  return out
}

function isCommentReferenceRun(el: Element): boolean {
  if (!isW(el, 'r')) {
    return false
  }
  let found = false
  const kids = elementChildren(el)
  for (let i = 0; i < kids.length; i++) {
    const c = kids[i] as Element
    if (isW(c, 'rPr')) {
      continue
    }
    if (!isW(c, 'commentReference')) {
      return false
    }
    found = true
  }
  return found
}

function replaceWithChildren(el: Element): void {
  const parent = el.parentNode as Node
  while (el.firstChild) {
    parent.insertBefore(el.firstChild, el)
  }
  parent.removeChild(el)
}

function renameToT(el: Element): void {
  const t = el.ownerDocument.createElementNS(W, el.prefix ? el.prefix + ':t' : 't')
  for (let i = 0; i < el.attributes.length; i++) {
    const a = el.attributes[i] as Attr
    t.setAttributeNS(a.namespaceURI, a.name, a.value)
  }
  while (el.firstChild) {
    t.appendChild(el.firstChild)
  }
  ;(el.parentNode as Node).replaceChild(t, el)
}

function settleProperties(rPr: Element, action: Action): void {
  const changes = childrenW(rPr, 'rPrChange')
  if (changes.length === 0) {
    return
  }
  if (action === 'accept') {
    for (let i = 0; i < changes.length; i++) {
      rPr.removeChild(changes[i] as Element)
    }
    return
  }
  const previous = childrenW(changes[0] as Element, 'rPr')[0]
  const parent = rPr.parentNode as Node
  if (previous && elementChildren(previous).length > 0) {
    parent.replaceChild(previous, rPr)
  } else {
    parent.removeChild(rPr)
  }
}

function settle(parent: Node, action: Action): void {
  const kids: Element[] = []
  for (let c = parent.firstChild; c; c = c.nextSibling) {
    if (isElement(c)) {
      kids.push(c)
    }
  }
  for (let i = 0; i < kids.length; i++) {
    const el = kids[i] as Element
    if (isW(el, 'commentRangeStart') || isW(el, 'commentRangeEnd') || isCommentReferenceRun(el)) {
      parent.removeChild(el)
    } else if (isW(el, 'ins') || isW(el, 'moveTo')) {
      if (action === 'accept') {
        settle(el, action)
        replaceWithChildren(el)
      } else {
        parent.removeChild(el)
      }
    } else if (isW(el, 'del') || isW(el, 'moveFrom')) {
      if (action === 'accept') {
        parent.removeChild(el)
      } else {
        settle(el, action)
        replaceWithChildren(el)
      }
    } else if (isW(el, 'delText')) {
      renameToT(el)
    } else if (isW(el, 'rPr')) {
      settleProperties(el, action)
    } else {
      settle(el, action)
    }
  }
}

function hasSdt(node: Node): boolean {
  for (let c = node.firstChild; c; c = c.nextSibling) {
    if (isElement(c) && (isW(c, 'sdt') || hasSdt(c))) {
      return true
    }
  }
  return false
}

export function resolve(controlOoxml: string, action: Action): string {
  const body = bodyOf(controlOoxml)
  const ps = childrenW(body, 'p')
  if (ps.length !== 1) {
    throw new UnsupportedContent('Expected exactly one w:p in the content, found ' + ps.length)
  }
  const p = ps[0] as Element
  let container: Element = p
  const others: Element[] = []
  const pKids = elementChildren(p)
  for (let i = 0; i < pKids.length; i++) {
    if (!isW(pKids[i] as Element, 'pPr')) {
      others.push(pKids[i] as Element)
    }
  }
  if (others.length === 1 && isW(others[0] as Element, 'sdt')) {
    const contents = childrenW(others[0] as Element, 'sdtContent')
    if (contents.length === 1) {
      container = contents[0] as Element
    }
  }
  if (hasSdt(container)) {
    throw new UnsupportedContent('Unsupported nested w:sdt in the content')
  }
  settle(container, action)
  let inner = ''
  for (let c = container.firstChild; c; c = c.nextSibling) {
    if (container === p && isElement(c) && isW(c, 'pPr')) {
      continue
    }
    inner += serialize(c)
  }
  return buildPackage(inner)
}

function textOf(el: Element): string {
  let out = ''
  const nodes = el.getElementsByTagNameNS(W, '*')
  for (let i = 0; i < nodes.length; i++) {
    const n = nodes[i] as Element
    if (n.localName === 't' || n.localName === 'delText') {
      out += n.textContent || ''
    }
  }
  return out
}

export function changesIn(ooxml: string): Change[] {
  const all = bodyOf(ooxml).getElementsByTagNameNS(W, '*')
  const out: Change[] = []
  for (let i = 0; i < all.length; i++) {
    const el = all[i] as Element
    const author = el.getAttributeNS(W, 'author') || ''
    if (isW(el, 'ins')) {
      out.push({ kind: 'insert', author, text: textOf(el) })
    } else if (isW(el, 'del')) {
      out.push({ kind: 'delete', author, text: textOf(el) })
    } else if (isW(el, 'rPrChange')) {
      const rPr = el.parentNode as Element
      const run = rPr.parentNode as Element
      out.push({ kind: 'format', author, text: textOf(run) })
    }
  }
  return out
}

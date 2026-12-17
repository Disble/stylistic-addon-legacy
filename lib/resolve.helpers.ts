import { isW, elementChildren, childrenW, isElement } from './dom.helpers'
import { W } from './package.constants'
import type { Action } from './resolve.types'

/** Whether the run only carries a comment reference. */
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

/** Replaces an element with its children. */
function replaceWithChildren(el: Element): void {
  const parent = el.parentNode as Node
  while (el.firstChild) {
    parent.insertBefore(el.firstChild, el)
  }
  parent.removeChild(el)
}

/** Turns a deleted-text element back into plain text. */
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

/** Accepts or rejects the property changes recorded in a run's properties. */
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

/** Accepts an insertion by keeping its content, or rejects it by removing it. */
function settleInserted(parent: Node, el: Element, action: Action): void {
  if (action === 'accept') {
    settle(el, action)
    replaceWithChildren(el)
  } else {
    parent.removeChild(el)
  }
}

/** Accepts a deletion by removing its content, or rejects it by keeping it. */
function settleDeleted(parent: Node, el: Element, action: Action): void {
  if (action === 'accept') {
    parent.removeChild(el)
  } else {
    settle(el, action)
    replaceWithChildren(el)
  }
}

/** Whether the element only marks a comment's range or reference. */
function isCommentMarker(el: Element): boolean {
  return isW(el, 'commentRangeStart') || isW(el, 'commentRangeEnd') || isCommentReferenceRun(el)
}

/** Settles an element that is neither a comment marker nor an insertion or deletion. */
function settleOther(el: Element, action: Action): void {
  if (isW(el, 'delText')) renameToT(el)
  else if (isW(el, 'rPr')) settleProperties(el, action)
  else settle(el, action)
}

/** Settles one child of `parent` as the action asks. */
function settleChild(parent: Node, el: Element, action: Action): void {
  if (isCommentMarker(el)) parent.removeChild(el)
  else if (isW(el, 'ins') || isW(el, 'moveTo')) settleInserted(parent, el, action)
  else if (isW(el, 'del') || isW(el, 'moveFrom')) settleDeleted(parent, el, action)
  else settleOther(el, action)
}

/** Settles every tracked change under `parent`. */
export function settle(parent: Node, action: Action): void {
  const kids = elementChildren(parent)
  for (let i = 0; i < kids.length; i++) settleChild(parent, kids[i] as Element, action)
}

/** Whether a content control sits anywhere under the node. */
export function hasSdt(node: Node): boolean {
  for (let c = node.firstChild; c; c = c.nextSibling) {
    if (isElement(c) && (isW(c, 'sdt') || hasSdt(c))) {
      return true
    }
  }
  return false
}

/** The text of an element, deleted text included. */
export function textOf(el: Element): string {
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
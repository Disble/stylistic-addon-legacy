import { W } from './package.constants'

/** Whether `node` is an element. */
export function isElement(node: Node): node is Element {
  return node.nodeType === 1
}

/** Whether `node` is the WordprocessingML element `name`. */
export function isW(node: Node, name: string): boolean {
  return isElement(node) && node.localName === name && node.namespaceURI === W
}

/** The element children of `parent`, in order. */
export function elementChildren(parent: Node): Element[] {
  const out: Element[] = []
  for (let c = parent.firstChild; c; c = c.nextSibling) {
    if (isElement(c)) out.push(c)
  }
  return out
}

/** The children of `parent` that are the WordprocessingML element `name`. */
export function childrenW(parent: Node, name: string): Element[] {
  const out: Element[] = []
  for (let c = parent.firstChild; c; c = c.nextSibling) {
    if (isW(c, name)) out.push(c as Element)
  }
  return out
}

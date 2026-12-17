import { bodyOf, buildPackage } from './package'
import { W } from './package.constants'
import { childrenW, elementChildren, isW, isElement } from './dom.helpers'
import { UnsupportedContent } from './unsupportedContent'
import { serialize } from './xml'
import type { Action, Change } from './resolve.types'
import { hasSdt, settle, textOf } from './resolve.helpers'

/** Accepts or rejects the tracked change inside a content control's package; the result is the package to put back. */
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

/** Lists the tracked changes of a package. */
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